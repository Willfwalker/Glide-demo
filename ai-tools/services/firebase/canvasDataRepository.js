const { db } = require('../../config/firebase');

/**
 * Repository for Canvas LMS data operations
 * Handles Canvas credentials, courses, assignments, announcements, grades, and submissions
 *
 * NOTE: This repository implements core Canvas operations.
 * For remaining methods not yet migrated, the facade delegates to original firebaseService.
 */
const canvasDataRepository = {
  // ===== CANVAS CREDENTIALS =====

  /**
   * Store Canvas credentials for a user
   * @param {string} uid - User ID
   * @param {Object} credentials - Canvas credentials
   * @returns {Promise<Object>} Result of operation
   */
  storeCanvasCredentials: async (uid, credentials) => {
    try {
      const { canvasUrl, canvasApiKey, institutionName } = credentials;
      if (!canvasUrl || !canvasApiKey) {
        throw new Error('Canvas URL and API key are required');
      }

      const credentialsData = {
        canvas_url: canvasUrl,
        api_key: canvasApiKey,
        created_at: new Date()
      };
      if (institutionName) {
        credentialsData.institution_name = institutionName;
      }

      await db.collection('users').doc(uid).set({
        canvas_credentials: credentialsData
      }, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing Canvas credentials:', error);
      throw error;
    }
  },

  /**
   * Get Canvas credentials for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Canvas credentials
   */
  getCanvasCredentials: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      const userData = userDoc.data();
      let credentials = null;

      // Check AI backend format first
      if (userData.canvas_credentials) {
        credentials = {
          canvasUrl: userData.canvas_credentials.canvas_url,
          canvasApiKey: userData.canvas_credentials.api_key,
          institutionName: userData.canvas_credentials.institution_name || null
        };
      }
      // Fallback to Express backend format
      else if (userData.canvasCredentials) {
        credentials = {
          canvasUrl: userData.canvasCredentials.url,
          canvasApiKey: userData.canvasCredentials.apiKey,
          institutionName: userData.canvasCredentials.institutionName || null
        };
      }

      if (!credentials) {
        throw new Error('Canvas credentials not found');
      }

      return credentials;
    } catch (error) {
      console.error('Error getting Canvas credentials:', error);
      throw error;
    }
  },

  // ===== COURSES =====

  /**
   * Store user's courses
   * @param {string} uid - User ID
   * @param {Array} courses - List of courses
   * @returns {Promise<Object>} Result of operation
   */
  storeCourses: async (uid, courses) => {
    try {
      const now = new Date();
      const processedCourses = courses.map(course => {
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;

        return {
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',
          updatedAt: new Date()
        };
      });

      const batch = db.batch();
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');

      for (const course of processedCourses) {
        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, course);
      }

      await batch.commit();
      return { success: true, courseCount: processedCourses.length };
    } catch (error) {
      console.error('Error storing courses:', error);
      throw error;
    }
  },

  /**
   * Get user's courses
   * @param {string} uid - User ID
   * @param {Object} options - Options for filtering
   * @returns {Promise<Array>} List of courses
   */
  getCourses: async (uid, options = {}) => {
    try {
      const { status } = options;
      let query = db.collection('users').doc(uid).collection('courses');

      if (status) {
        query = query.where('status', '==', status);
      }

      const snapshot = await query.get();
      if (snapshot.empty) return [];

      return snapshot.docs.map(doc => doc.data());
    } catch (error) {
      console.error('Error getting courses:', error);
      throw error;
    }
  },

  /**
   * Get user courses (alias for consistency)
   * @param {string} uid - User ID
   * @returns {Promise<Array>} List of courses
   */
  getUserCourses: async (uid) => {
    return canvasDataRepository.getCourses(uid);
  },

  /**
   * Get all courses from DB
   * @param {string} uid - User ID
   * @returns {Promise<Array>} All courses
   */
  getAllCoursesFromDB: async (uid) => {
    return canvasDataRepository.getCourses(uid);
  },

  /**
   * Get current courses from DB
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Current courses
   */
  getCurrentCoursesFromDB: async (uid) => {
    return canvasDataRepository.getCourses(uid, { status: 'current' });
  },

  /**
   * Get course by ID
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Object|null>} Course data or null
   */
  getCourseById: async (uid, courseId) => {
    try {
      const courseDoc = await db.collection('users').doc(uid).collection('courses').doc(courseId.toString()).get();
      return courseDoc.exists ? courseDoc.data() : null;
    } catch (error) {
      console.error('Error getting course by ID:', error);
      return null;
    }
  },

  // ===== ASSIGNMENTS =====

  /**
   * Store assignments for a course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} assignments - List of assignments
   * @returns {Promise<Object>} Result of operation
   */
  storeAssignments: async (uid, courseId, assignments) => {
    try {
      const batch = db.batch();
      const assignmentsRef = db.collection('users').doc(uid).collection('assignments');

      for (const assignment of assignments) {
        const assignmentRef = assignmentsRef.doc(assignment.id.toString());
        batch.set(assignmentRef, {
          ...assignment,
          course_id: parseInt(courseId),
          updatedAt: new Date()
        });
      }

      await batch.commit();
      return { success: true, count: assignments.length };
    } catch (error) {
      console.error('Error storing assignments:', error);
      throw error;
    }
  },

  /**
   * Get course assignments
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} List of assignments
   */
  getCourseAssignments: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('assignments')
        .where('course_id', '==', parseInt(courseId))
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting course assignments:', error);
      return [];
    }
  },

  /**
   * Get all user assignments
   * @param {string} uid - User ID
   * @returns {Promise<Array>} All assignments
   */
  getAllUserAssignments: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('assignments').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting all user assignments:', error);
      return [];
    }
  },

  /**
   * Get assignment by ID
   * @param {string} uid - User ID
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object|null>} Assignment or null
   */
  getAssignmentById: async (uid, assignmentId) => {
    try {
      const assignmentDoc = await db.collection('users').doc(uid).collection('assignments').doc(assignmentId.toString()).get();
      return assignmentDoc.exists ? assignmentDoc.data() : null;
    } catch (error) {
      console.error('Error getting assignment by ID:', error);
      return null;
    }
  },

  /**
   * Get assignments by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} assignmentIds - Array of assignment IDs
   * @returns {Promise<Array>} Array of assignments
   */
  getAssignmentsByIds: async (uid, assignmentIds) => {
    try {
      if (!assignmentIds || assignmentIds.length === 0) return [];

      const assignmentsPromises = assignmentIds.map(assignmentId =>
        canvasDataRepository.getAssignmentById(uid, assignmentId)
      );
      const assignments = await Promise.all(assignmentsPromises);
      return assignments.filter(a => a !== null).map((a, index) => ({
        id: assignmentIds[index],
        ...a
      }));
    } catch (error) {
      console.error('Error getting assignments by IDs:', error);
      return [];
    }
  },

  /**
   * Get upcoming assignments from DB
   * @param {string} uid - User ID
   * @param {number} limit - Number of assignments to retrieve
   * @returns {Promise<Array>} Upcoming assignments
   */
  getUpcomingAssignmentsFromDB: async (uid, limit = 20) => {
    try {
      const now = new Date();
      const snapshot = await db.collection('users').doc(uid).collection('assignments')
        .where('due_at', '>', now.toISOString())
        .orderBy('due_at', 'asc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting upcoming assignments:', error);
      return [];
    }
  },

  /**
   * Get course assignments from DB
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course assignments
   */
  getCourseAssignmentsFromDB: async (uid, courseId) => {
    return canvasDataRepository.getCourseAssignments(uid, courseId);
  },

  // ===== ANNOUNCEMENTS =====

  /**
   * Store announcements
   * @param {string} uid - User ID
   * @param {Array} announcements - List of announcements
   * @returns {Promise<Object>} Result of operation
   */
  storeAnnouncements: async (uid, announcements) => {
    try {
      const batch = db.batch();
      const announcementsRef = db.collection('users').doc(uid).collection('announcements');

      for (const announcement of announcements) {
        const announcementRef = announcementsRef.doc(announcement.id.toString());
        batch.set(announcementRef, {
          ...announcement,
          updatedAt: new Date()
        });
      }

      await batch.commit();
      return { success: true, count: announcements.length };
    } catch (error) {
      console.error('Error storing announcements:', error);
      throw error;
    }
  },

  /**
   * Get recent announcements from DB
   * @param {string} uid - User ID
   * @param {number} limit - Number of announcements to retrieve
   * @param {number} daysBack - Number of days to look back
   * @returns {Promise<Array>} Recent announcements
   */
  getRecentAnnouncementsFromDB: async (uid, limit = 10, daysBack = 14) => {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysBack);

      const snapshot = await db.collection('users').doc(uid).collection('announcements')
        .where('posted_at', '>', cutoffDate.toISOString())
        .orderBy('posted_at', 'desc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting recent announcements:', error);
      return [];
    }
  },

  /**
   * Get course announcements from DB
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course announcements
   */
  getCourseAnnouncementsFromDB: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('announcements')
        .where('context_code', '==', `course_${courseId}`)
        .orderBy('posted_at', 'desc')
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting course announcements:', error);
      return [];
    }
  },

  // ===== GRADES & SUBMISSIONS =====

  /**
   * Store grades for a course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Object} gradeData - Grade data
   * @returns {Promise<Object>} Result of operation
   */
  storeGrades: async (uid, courseId, gradeData) => {
    try {
      await db.collection('users').doc(uid).collection('grades').doc(courseId.toString()).set({
        ...gradeData,
        course_id: parseInt(courseId),
        updatedAt: new Date()
      });
      return { success: true };
    } catch (error) {
      console.error('Error storing grades:', error);
      throw error;
    }
  },

  /**
   * Get course grades
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Object|null>} Grade data or null
   */
  getCourseGrades: async (uid, courseId) => {
    try {
      const gradeDoc = await db.collection('users').doc(uid).collection('grades').doc(courseId.toString()).get();
      return gradeDoc.exists ? gradeDoc.data() : null;
    } catch (error) {
      console.error('Error getting course grades:', error);
      return null;
    }
  },

  /**
   * Store submissions for a course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} submissions - List of submissions
   * @returns {Promise<Object>} Result of operation
   */
  storeSubmissions: async (uid, courseId, submissions) => {
    try {
      const batch = db.batch();
      const submissionsRef = db.collection('users').doc(uid).collection('submissions');

      for (const submission of submissions) {
        const submissionRef = submissionsRef.doc(submission.id.toString());
        batch.set(submissionRef, {
          ...submission,
          course_id: parseInt(courseId),
          updatedAt: new Date()
        });
      }

      await batch.commit();
      return { success: true, count: submissions.length };
    } catch (error) {
      console.error('Error storing submissions:', error);
      throw error;
    }
  },

  /**
   * Get course submissions
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course submissions
   */
  getCourseSubmissions: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('submissions')
        .where('course_id', '==', parseInt(courseId))
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting course submissions:', error);
      return [];
    }
  },

  /**
   * Get course quizzes
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course quizzes
   */
  getCourseQuizzes: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('quizzes')
        .where('course_id', '==', parseInt(courseId))
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting course quizzes:', error);
      return [];
    }
  },

  /**
   * Get course quiz submissions
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Quiz submissions
   */
  getCourseQuizSubmissions: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('quiz_submissions')
        .where('course_id', '==', parseInt(courseId))
        .get();

      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting course quiz submissions:', error);
      return [];
    }
  },

  // ===== SYNC METADATA =====

  /**
   * Update sync metadata
   * @param {string} uid - User ID
   * @param {Object} syncData - Sync metadata
   * @returns {Promise<Object>} Result of operation
   */
  updateSyncMetadata: async (uid, syncData) => {
    try {
      await db.collection('users').doc(uid).set({
        syncMetadata: {
          ...syncData,
          lastUpdated: new Date()
        }
      }, { merge: true });
      return { success: true };
    } catch (error) {
      console.error('Error updating sync metadata:', error);
      throw error;
    }
  },

  /**
   * Get sync metadata
   * @param {string} uid - User ID
   * @returns {Promise<Object|null>} Sync metadata or null
   */
  getSyncMetadata: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) return null;

      const userData = userDoc.data();
      return userData.syncMetadata || null;
    } catch (error) {
      console.error('Error getting sync metadata:', error);
      return null;
    }
  },

  /**
   * Check if courses data is fresh
   * @param {string} uid - User ID
   * @returns {Promise<boolean>} True if fresh
   */
  isCoursesDataFresh: async (uid) => {
    try {
      const syncMetadata = await canvasDataRepository.getSyncMetadata(uid);
      if (!syncMetadata || !syncMetadata.lastCoursesSync) return false;

      const lastSync = new Date(syncMetadata.lastCoursesSync);
      const now = new Date();
      const hoursSinceSync = (now - lastSync) / (1000 * 60 * 60);

      return hoursSinceSync < 24; // Fresh if synced within 24 hours
    } catch (error) {
      console.error('Error checking courses data freshness:', error);
      return false;
    }
  },

  /**
   * Check if announcements data is fresh
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<boolean>} True if fresh
   */
  isAnnouncementsDataFresh: async (uid, courseId) => {
    try {
      const syncMetadata = await canvasDataRepository.getSyncMetadata(uid);
      if (!syncMetadata || !syncMetadata.lastAnnouncementsSync) return false;

      const lastSync = new Date(syncMetadata.lastAnnouncementsSync);
      const now = new Date();
      const hoursSinceSync = (now - lastSync) / (1000 * 60 * 60);

      return hoursSinceSync < 12; // Fresh if synced within 12 hours
    } catch (error) {
      console.error('Error checking announcements data freshness:', error);
      return false;
    }
  },

  /**
   * Check if assignments data is fresh
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<boolean>} True if fresh
   */
  isAssignmentsDataFresh: async (uid, courseId) => {
    try {
      const syncMetadata = await canvasDataRepository.getSyncMetadata(uid);
      if (!syncMetadata || !syncMetadata.lastAssignmentsSync) return false;

      const lastSync = new Date(syncMetadata.lastAssignmentsSync);
      const now = new Date();
      const hoursSinceSync = (now - lastSync) / (1000 * 60 * 60);

      return hoursSinceSync < 24; // Fresh if synced within 24 hours
    } catch (error) {
      console.error('Error checking assignments data freshness:', error);
      return false;
    }
  },

  // ===== MIGRATED METHODS FROM ORIGINAL firebaseService.js =====

  /**
   * Update course status based on end dates
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Result with count of updated courses
   */
  updateCourseStatus: async (uid) => {
    try {
      const now = new Date();
      const coursesSnapshot = await db.collection('users').doc(uid).collection('courses').get();

      if (coursesSnapshot.empty) {
        return { success: true, updated: 0 };
      }

      const batch = db.batch();
      let updatedCount = 0;

      coursesSnapshot.docs.forEach(doc => {
        const course = doc.data();
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;
        const newStatus = isCurrent ? 'current' : 'past';

        if (course.status !== newStatus) {
          batch.update(doc.ref, {
            status: newStatus,
            updatedAt: new Date()
          });
          updatedCount++;
        }
      });

      if (updatedCount > 0) {
        await batch.commit();
      }

      return { success: true, updated: updatedCount };
    } catch (error) {
      console.error('Error updating course status:', error);
      throw error;
    }
  },

  /**
   * Store enhanced course data with full Canvas information
   * @param {string} uid - User ID
   * @param {Array} courses - List of courses with full Canvas data
   * @returns {Promise<Object>} Result of operation
   */
  storeEnhancedCourses: async (uid, courses) => {
    try {
      if (!uid || !courses || !Array.isArray(courses)) {
        console.warn('Invalid parameters for storeEnhancedCourses');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const batch = db.batch();
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');

      for (const course of courses) {
        if (!course.id) continue;

        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;

        const enhancedCourse = {
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',
          account_id: course.account_id || null,
          uuid: course.uuid || null,
          enrollment_term_id: course.enrollment_term_id || null,
          grading_standard_id: course.grading_standard_id || null,
          grade_passback_setting: course.grade_passback_setting || null,
          created_at: course.created_at || null,
          default_view: course.default_view || null,
          root_account_id: course.root_account_id || null,
          enrollment_term: course.enrollment_term || null,
          enrollments: course.enrollments || [],
          calendar: course.calendar || null,
          time_zone: course.time_zone || null,
          blueprint: course.blueprint || false,
          template: course.template || false,
          teachers: course.teachers || [],
          term_info: course.term || null,
          total_scores: course.total_scores || null,
          updatedAt: now,
          lastSyncedAt: now,
          dataSource: 'canvas_api'
        };

        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, enhancedCourse, { merge: true });
      }

      await batch.commit();
      return { success: true, courseCount: courses.length };
    } catch (error) {
      console.error('Error storing enhanced courses:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store assignments with freshness metadata
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} assignments - Assignments to store
   * @returns {Promise<Object>} Result of storage operation
   */
  storeAssignmentsWithFreshness: async (uid, courseId, assignments) => {
    try {
      if (!uid || !courseId || !Array.isArray(assignments)) {
        return { success: false, error: 'Invalid parameters' };
      }

      if (assignments.length === 0) {
        return { success: false, error: 'No assignments to store' };
      }

      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        return { success: false, error: 'Invalid courseId format' };
      }

      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const batch = db.batch();

      assignments.forEach(assignment => {
        if (!assignment.id) return;

        const assignmentRef = userAssignmentsRef.doc(assignment.id.toString());
        const assignmentWithCourseId = {
          ...assignment,
          stored_at: new Date(),
          course_id: courseIdNum
        };

        batch.set(assignmentRef, assignmentWithCourseId);
      });

      const metadataRef = userAssignmentsRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      batch.set(metadataRef, {
        last_updated: new Date(),
        fresh_until: freshUntil,
        total_assignments: assignments.length,
        course_id: courseIdNum
      }, { merge: true });

      await batch.commit();

      return { success: true, assignmentCount: assignments.length, freshUntil, courseId: courseIdNum };
    } catch (error) {
      console.error('Error storing assignments with freshness:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store courses with freshness metadata
   * @param {string} uid - User ID
   * @param {Array} courses - Courses to store
   * @returns {Promise<Object>} Result of storage operation
   */
  storeCoursesWithFreshness: async (uid, courses) => {
    try {
      if (!uid || !Array.isArray(courses)) {
        return { success: false, error: 'Invalid parameters' };
      }

      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const batch = db.batch();
      const now = new Date();

      for (const course of courses) {
        if (!course.id) continue;

        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;

        const enhancedCourse = {
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',
          account_id: course.account_id || null,
          uuid: course.uuid || null,
          course_color: course.course_color || null,
          image_download_url: course.image_download_url || null,
          is_public: course.is_public || false,
          is_public_to_auth_users: course.is_public_to_auth_users || false,
          public_syllabus: course.public_syllabus || false,
          public_syllabus_to_auth: course.public_syllabus_to_auth || false,
          public_description: course.public_description || null,
          storage_quota_mb: course.storage_quota_mb || null,
          storage_quota_used_mb: course.storage_quota_used_mb || null,
          hide_final_grades: course.hide_final_grades || false,
          license: course.license || null,
          allow_student_assignment_edits: course.allow_student_assignment_edits || false,
          allow_wiki_comments: course.allow_wiki_comments || false,
          allow_student_forum_attachments: course.allow_student_forum_attachments || false,
          open_enrollment: course.open_enrollment || false,
          self_enrollment: course.self_enrollment || false,
          restrict_enrollments_to_course_dates: course.restrict_enrollments_to_course_dates || false,
          workflow_state: course.workflow_state || null,
          enrollments: course.enrollments || [],
          teachers: course.teachers || [],
          total_scores: course.total_scores || null,
          stored_at: now,
          updated_at: now
        };

        Object.keys(enhancedCourse).forEach(key => {
          if (enhancedCourse[key] === undefined) {
            enhancedCourse[key] = null;
          }
        });

        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, enhancedCourse);
      }

      const metadataRef = userCoursesRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 20 * 60 * 1000); // 20 minutes

      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_courses: courses.length
      }, { merge: true });

      await batch.commit();

      return { success: true, courseCount: courses.length, freshUntil };
    } catch (error) {
      console.error('Error storing courses with freshness:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store announcements with freshness metadata
   * @param {string} uid - User ID
   * @param {Array} announcements - Announcements to store
   * @returns {Promise<Object>} Result of storage operation
   */
  storeAnnouncementsWithFreshness: async (uid, announcements) => {
    try {
      if (!uid || !Array.isArray(announcements)) {
        return { success: false, error: 'Invalid parameters' };
      }

      if (announcements.length === 0) {
        return { success: false, error: 'No announcements to store' };
      }

      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const batch = db.batch();
      const now = new Date();

      announcements.forEach(announcement => {
        if (!announcement.id) return;

        let announcementWithCourseId = { ...announcement, stored_at: now };

        if (!announcementWithCourseId.course_id && announcementWithCourseId.context_code && announcementWithCourseId.context_code.startsWith('course_')) {
          const courseIdFromContext = parseInt(announcementWithCourseId.context_code.replace('course_', ''));
          if (!isNaN(courseIdFromContext)) {
            announcementWithCourseId.course_id = courseIdFromContext;
          }
        }

        if (announcementWithCourseId.course_id) {
          announcementWithCourseId.course_id = parseInt(announcementWithCourseId.course_id);
        }

        const announcementRef = userAnnouncementsRef.doc(announcement.id.toString());
        batch.set(announcementRef, announcementWithCourseId);
      });

      const metadataRef = userAnnouncementsRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_announcements: announcements.length
      }, { merge: true });

      await batch.commit();

      return { success: true, announcementCount: announcements.length, freshUntil };
    } catch (error) {
      console.error('Error storing announcements with freshness:', error);
      return { success: false, error: error.message };
    }
  }
};

module.exports = canvasDataRepository;
