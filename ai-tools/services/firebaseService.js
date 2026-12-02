const { db, auth, admin } = require('../config/firebase');
const pdfExtractionService = require('./pdfExtractionService');

/**
 * Service for Firebase operations
 */
const firebaseService = {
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

      // Store credentials in Firestore using AI backend format for consistency
      const credentialsData = {
        canvas_url: canvasUrl,
        api_key: canvasApiKey,
        created_at: new Date()
      };

      // Add institution name if provided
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

      // Check for credentials in both formats (AI backend and Express backend)
      let credentials = null;

      // First check for AI backend format (canvas_credentials)
      if (userData.canvas_credentials) {
        credentials = {
          canvasUrl: userData.canvas_credentials.canvas_url,
          canvasApiKey: userData.canvas_credentials.api_key,
          institutionName: userData.canvas_credentials.institution_name || null
        };
      }
      // Fallback to Express backend format (canvasCredentials)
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
  
  /**
   * Store user's courses in Firestore
   * @param {string} uid - User ID
   * @param {Array} courses - List of courses
   * @returns {Promise<Object>} Result of operation
   */
  storeCourses: async (uid, courses) => {
    try {
      // Get current date for labeling current/past courses
      const now = new Date();
      
      // Process courses to add status (current/past)
      const processedCourses = courses.map(course => {
        // Determine if course is current based on end_at date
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
      
      // Store courses in Firestore
      const batch = db.batch();
      
      // Create courses collection for user
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      
      // Add each course to batch
      for (const course of processedCourses) {
        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, course);
      }
      
      // Commit batch
      await batch.commit();
      
      return { success: true, courseCount: processedCourses.length };
    } catch (error) {
      console.error('Error storing courses:', error);
      throw error;
    }
  },
  
  /**
   * Get user's courses from Firestore
   * @param {string} uid - User ID
   * @param {Object} options - Options for filtering courses
   * @returns {Promise<Array>} List of courses
   */
  getCourses: async (uid, options = {}) => {
    try {
      const { status } = options;
      
      let query = db.collection('users').doc(uid).collection('courses');
      
      // Filter by status if provided
      if (status) {
        query = query.where('status', '==', status);
      }
      
      const snapshot = await query.get();
      
      if (snapshot.empty) {
        return [];
      }
      
      // Convert snapshot to array of courses
      return snapshot.docs.map(doc => doc.data());
    } catch (error) {
      console.error('Error getting courses:', error);
      throw error;
    }
  },
  
  /**
   * Update course status (current/past) for all user's courses
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Result of operation
   */
  updateCourseStatus: async (uid) => {
    try {
      // Get current date
      const now = new Date();

      // Get all user's courses
      const coursesSnapshot = await db.collection('users').doc(uid).collection('courses').get();

      if (coursesSnapshot.empty) {
        return { success: true, updated: 0 };
      }

      // Create batch for updates
      const batch = db.batch();
      let updatedCount = 0;

      // Update each course status
      coursesSnapshot.docs.forEach(doc => {
        const course = doc.data();
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;
        const newStatus = isCurrent ? 'current' : 'past';

        // Only update if status has changed
        if (course.status !== newStatus) {
          batch.update(doc.ref, {
            status: newStatus,
            updatedAt: new Date()
          });
          updatedCount++;
        }
      });

      // Commit batch if there are updates
      if (updatedCount > 0) {
        await batch.commit();
      }

      return { success: true, updated: updatedCount };
    } catch (error) {
      console.error('Error updating course status:', error);
      throw error;
    }
  },

  // ===== NEW ENHANCED STORAGE METHODS FOR ALL CANVAS DATA =====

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

      // Process and store each course with full Canvas data
      for (const course of courses) {
        if (!course.id) continue;

        // Determine if course is current based on end_at date
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;

        const enhancedCourse = {
          // Basic course info (existing fields)
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',

          // Enhanced Canvas data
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

          // Teachers information
          teachers: course.teachers || [],

          // Term information
          term_info: course.term || null,

          // Total scores and grades
          total_scores: course.total_scores || null,

          // Metadata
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
      // Don't throw error to avoid breaking Canvas API calls
      return { success: false, error: error.message };
    }
  },

  /**
   * Store assignments for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} assignments - List of assignments
   * @returns {Promise<Object>} Result of operation
   */
  storeAssignments: async (uid, courseId, assignments) => {
    try {
      if (!uid || !courseId || !assignments || !Array.isArray(assignments)) {
        console.warn('Invalid parameters for storeAssignments');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const batch = db.batch();
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');

      for (const assignment of assignments) {
        if (!assignment.id) continue;

        const assignmentData = {
          // Basic assignment info
          id: assignment.id,
          course_id: parseInt(courseId),
          name: assignment.name,
          description: assignment.description,
          created_at: assignment.created_at,
          updated_at: assignment.updated_at,
          due_at: assignment.due_at,
          lock_at: assignment.lock_at,
          unlock_at: assignment.unlock_at,

          // Assignment details
          points_possible: assignment.points_possible,
          grading_type: assignment.grading_type,
          assignment_group_id: assignment.assignment_group_id,
          grading_standard_id: assignment.grading_standard_id,
          position: assignment.position,
          submission_types: assignment.submission_types,
          has_submitted_submissions: assignment.has_submitted_submissions,
          due_date_required: assignment.due_date_required,
          max_name_length: assignment.max_name_length,
          in_closed_grading_period: assignment.in_closed_grading_period,
          is_quiz_assignment: assignment.is_quiz_assignment,
          can_duplicate: assignment.can_duplicate,
          original_course_id: assignment.original_course_id,
          original_assignment_id: assignment.original_assignment_id,
          original_assignment_name: assignment.original_assignment_name,
          original_quiz_id: assignment.original_quiz_id || null,
          workflow_state: assignment.workflow_state || null,
          muted: assignment.muted || false,
          html_url: assignment.html_url || null,
          quiz_id: assignment.quiz_id || null,
          anonymous_submissions: assignment.anonymous_submissions || false,
          published: assignment.published,
          only_visible_to_overrides: assignment.only_visible_to_overrides,
          locked_for_user: assignment.locked_for_user,
          submissions_download_url: assignment.submissions_download_url,
          post_manually: assignment.post_manually,
          anonymize_students: assignment.anonymize_students,
          require_lockdown_browser: assignment.require_lockdown_browser,

          // Submission data if included
          submission: assignment.submission || null,

          // Metadata
          updatedAt: now,
          lastSyncedAt: now,
          dataSource: 'canvas_api'
        };

        const assignmentRef = userAssignmentsRef.doc(assignment.id.toString());
        batch.set(assignmentRef, assignmentData, { merge: true });
      }

      await batch.commit();

      return { success: true, assignmentCount: assignments.length };
    } catch (error) {
      console.error('Error storing assignments:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store announcements for a user
   * @param {string} uid - User ID
   * @param {Array} announcements - List of announcements
   * @returns {Promise<Object>} Result of operation
   */
  storeAnnouncements: async (uid, announcements) => {
    try {
      if (!uid || !announcements || !Array.isArray(announcements)) {
        console.warn('Invalid parameters for storeAnnouncements');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const batch = db.batch();
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');

      for (const announcement of announcements) {
        if (!announcement.id) continue;

        const announcementData = {
          // Basic announcement info
          id: announcement.id,
          title: announcement.title || '',
          message: announcement.message || '',
          posted_at: announcement.posted_at || null,
          delayed_post_at: announcement.delayed_post_at || null,

          // Context information
          context_code: announcement.context_code || '',
          course_id: announcement.course_id || null,

          // Course name information (fix for course name display issue)
          course_name: announcement.course_name || null,
          course_code: announcement.course_code || null,
          context_name: announcement.context_name || null,

          // Author information
          author: announcement.author || null,

          // URL and HTML information
          url: announcement.url || '',
          html_url: announcement.html_url || '',

          // Metadata
          read_state: announcement.read_state || 'unread',
          subscription_hold: announcement.subscription_hold || false,

          // Metadata
          updatedAt: now,
          lastSyncedAt: now,
          dataSource: 'canvas_api'
        };

        const announcementRef = userAnnouncementsRef.doc(announcement.id.toString());
        batch.set(announcementRef, announcementData, { merge: true });
      }

      await batch.commit();

      return { success: true, announcementCount: announcements.length };
    } catch (error) {
      console.error('Error storing announcements:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store grades for a user's course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Object} gradeData - Grade data for the course
   * @returns {Promise<Object>} Result of operation
   */
  storeGrades: async (uid, courseId, gradeData) => {
    try {
      if (!uid || !courseId || !gradeData) {
        console.warn('Invalid parameters for storeGrades');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const userGradesRef = db.collection('users').doc(uid).collection('grades');

      const gradeDocument = {
        course_id: parseInt(courseId),

        // Overall course grade information
        current_score: gradeData.current_score || null,
        final_score: gradeData.final_score || null,
        current_grade: gradeData.current_grade || null,
        final_grade: gradeData.final_grade || null,

        // Detailed grade breakdown
        assignment_grades: gradeData.assignment_grades || [],
        total_points_possible: gradeData.total_points_possible || null,
        total_points_earned: gradeData.total_points_earned || null,

        // Grade calculation details
        grading_period_scores: gradeData.grading_period_scores || [],
        multiple_grading_periods_enabled: gradeData.multiple_grading_periods_enabled || false,

        // Metadata
        updatedAt: now,
        lastSyncedAt: now,
        dataSource: 'canvas_api'
      };

      const gradeRef = userGradesRef.doc(courseId.toString());
      await gradeRef.set(gradeDocument, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing grades:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store submissions for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} submissions - List of submissions
   * @returns {Promise<Object>} Result of operation
   */
  storeSubmissions: async (uid, courseId, submissions) => {
    try {
      if (!uid || !courseId || !submissions || !Array.isArray(submissions)) {
        console.warn('Invalid parameters for storeSubmissions');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const batch = db.batch();
      const userSubmissionsRef = db.collection('users').doc(uid).collection('submissions');

      for (const submission of submissions) {
        if (!submission.assignment_id) continue;

        const submissionData = {
          // Basic submission info
          assignment_id: submission.assignment_id,
          course_id: parseInt(courseId),
          user_id: submission.user_id,

          // Submission details
          body: submission.body,
          url: submission.url,
          grade: submission.grade,
          score: submission.score,
          submitted_at: submission.submitted_at,
          graded_at: submission.graded_at,
          grade_matches_current_submission: submission.grade_matches_current_submission,
          grader_id: submission.grader_id,
          workflow_state: submission.workflow_state,
          submission_type: submission.submission_type,
          preview_url: submission.preview_url,

          // Status flags
          late: submission.late || false,
          missing: submission.missing || false,
          excused: submission.excused || false,

          // Attempt information
          attempt: submission.attempt,
          cached_due_date: submission.cached_due_date,

          // Attachments and comments
          attachments: submission.attachments || [],
          submission_comments: submission.submission_comments || [],

          // Rubric assessment
          rubric_assessment: submission.rubric_assessment || null,

          // Submission history
          submission_history: submission.submission_history || [],

          // Metadata
          updatedAt: now,
          lastSyncedAt: now,
          dataSource: 'canvas_api'
        };

        const submissionRef = userSubmissionsRef.doc(submission.assignment_id.toString());
        batch.set(submissionRef, submissionData, { merge: true });
      }

      await batch.commit();

      return { success: true, submissionCount: submissions.length };
    } catch (error) {
      console.error('Error storing submissions:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Update sync metadata for a user
   * @param {string} uid - User ID
   * @param {Object} syncData - Sync metadata
   * @returns {Promise<Object>} Result of operation
   */
  updateSyncMetadata: async (uid, syncData) => {
    try {
      if (!uid || !syncData) {
        console.warn('Invalid parameters for updateSyncMetadata');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const userSyncRef = db.collection('users').doc(uid).collection('sync_metadata').doc('current');

      // Get existing metadata to preserve values that aren't being updated
      const existingDoc = await userSyncRef.get();
      const existingData = existingDoc.exists ? existingDoc.data() : {};

      const syncMetadata = {
        // Last sync timestamps - only update if provided
        last_full_sync: syncData.last_full_sync || now,
        last_courses_sync: syncData.last_courses_sync !== undefined ? syncData.last_courses_sync : existingData.last_courses_sync || null,
        last_assignments_sync: syncData.last_assignments_sync !== undefined ? syncData.last_assignments_sync : existingData.last_assignments_sync || null,
        last_announcements_sync: syncData.last_announcements_sync !== undefined ? syncData.last_announcements_sync : existingData.last_announcements_sync || null,
        last_grades_sync: syncData.last_grades_sync !== undefined ? syncData.last_grades_sync : existingData.last_grades_sync || null,
        last_submissions_sync: syncData.last_submissions_sync !== undefined ? syncData.last_submissions_sync : existingData.last_submissions_sync || null,

        // Sync status
        sync_status: syncData.sync_status || 'completed',
        sync_errors: syncData.sync_errors || [],

        // Data freshness indicators - preserve existing values if not provided
        courses_fresh_until: syncData.courses_fresh_until !== undefined ? syncData.courses_fresh_until : existingData.courses_fresh_until || null,
        assignments_fresh_until: syncData.assignments_fresh_until !== undefined ? syncData.assignments_fresh_until : existingData.assignments_fresh_until || null,
        announcements_fresh_until: syncData.announcements_fresh_until !== undefined ? syncData.announcements_fresh_until : existingData.announcements_fresh_until || null,
        grades_fresh_until: syncData.grades_fresh_until !== undefined ? syncData.grades_fresh_until : existingData.grades_fresh_until || null,
        submissions_fresh_until: syncData.submissions_fresh_until !== undefined ? syncData.submissions_fresh_until : existingData.submissions_fresh_until || null,

        // Statistics - preserve existing values if not provided
        total_courses: syncData.total_courses !== undefined ? syncData.total_courses : existingData.total_courses || 0,
        total_assignments: syncData.total_assignments !== undefined ? syncData.total_assignments : existingData.total_assignments || 0,
        total_announcements: syncData.total_announcements !== undefined ? syncData.total_announcements : existingData.total_announcements || 0,
        total_submissions: syncData.total_submissions !== undefined ? syncData.total_submissions : existingData.total_submissions || 0,

        // Metadata
        updatedAt: now
      };

      await userSyncRef.set(syncMetadata, { merge: true });
      return { success: true };
    } catch (error) {
      console.error('Error updating sync metadata:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Get user's name from settings
   * @param {string} uid - User ID
   * @returns {Promise<string|null>} User's name or null
   */
  getUserName: async (uid) => {
    try {
      const settingsRef = db.collection('users').doc(uid).collection('settings').doc('config');
      const settingsDoc = await settingsRef.get();

      if (settingsDoc.exists) {
        const settings = settingsDoc.data();
        return settings.profile?.displayName || null;
      }

      return null;
    } catch (error) {
      console.error('Error getting user name:', error);
      return null;
    }
  },

  /**
   * Get user's name from settings with email validation
   * Returns null if the stored name is an email address
   * @param {string} uid - User ID
   * @returns {Promise<string|null>} User's name or null if name is an email or not found
   */
  getValidUserName: async (uid) => {
    try {
      const userName = await module.exports.getUserName(uid);

      // Check if the name is valid (not empty and not an email address)
      if (!userName || userName.trim() === '') {
        return null;
      }

      // Check if the name contains @ symbol (indicating it's an email)
      if (userName.includes('@')) {
        console.log(`User ${uid} has email address as name: ${userName}. Returning null.`);
        return null;
      }

      return userName;
    } catch (error) {
      console.error('Error getting valid user name:', error);
      return null;
    }
  },

  /**
   * Store user's name and email in settings
   * Also updates Firebase Auth displayName to keep them in sync
   * @param {string} uid - User ID
   * @param {string} name - User's name
   * @param {string} email - User's email (optional)
   * @returns {Promise<void>}
   */
  storeUserName: async (uid, name, email = null) => {
    try {
      // Update Firebase Auth displayName to keep it in sync with Firestore
      try {
        await admin.auth().updateUser(uid, {
          displayName: name
        });
        console.log(`Updated Firebase Auth displayName for user ${uid} to: ${name}`);
      } catch (authError) {
        console.error(`Failed to update Firebase Auth displayName for user ${uid}:`, authError);
        // Don't fail the whole operation if Auth update fails
      }

      // Update Firestore settings
      const settingsRef = db.collection('users').doc(uid).collection('settings').doc('config');
      const settingsDoc = await settingsRef.get();

      if (settingsDoc.exists) {
        const updateData = {
          'profile.displayName': name,
          updatedAt: new Date()
        };

        // Only update email if provided
        if (email) {
          updateData['profile.email'] = email;
        }

        await settingsRef.update(updateData);
        console.log(`Updated user ${uid} name to: ${name}${email ? ` and email to: ${email}` : ''}`);
      } else {
        await settingsRef.set({
          profile: {
            displayName: name,
            email: email || '',
            canvasApiKey: '',
            googleParentFolder: '',
            emailAddress: '',
            institutionName: ''
          },
          emailPreferences: {
            assignmentReminders: true,
            gradeNotifications: true
          },
          display: {
            language: 'en-US',
            timezone: 'ET',
            theme: 'light'
          },
          privacy: {
            allowAnalytics: false,
            shareUsageData: false
          },
          academic: {
            gpaCalculation: '4.0-standard',
            gradeDisplayFormat: 'letter',
            assignmentPreferences: {
              showCompleted: true,
              groupByCourse: true,
              highlightOverdue: true
            }
          },
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    } catch (error) {
      console.error('Error storing user name:', error);
      throw error;
    }
  },

  /**
   * Store Google OAuth tokens for a user
   * @param {string} uid - User ID
   * @param {Object} tokens - Google OAuth tokens
   * @returns {Promise<Object>} Result of operation
   */
  storeGoogleTokens: async (uid, tokens) => {
    try {
      if (!uid || !tokens) {
        throw new Error('User ID and tokens are required');
      }

      await db.collection('users').doc(uid).set({
        google_tokens: {
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          scope: tokens.scope,
          token_type: tokens.token_type,
          expiry_date: tokens.expiry_date,
          created_at: new Date(),
          updated_at: new Date()
        }
      }, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing Google tokens:', error);
      throw error;
    }
  },

  /**
   * Get Google OAuth tokens for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Google OAuth tokens
   */
  getGoogleTokens: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      const userData = userDoc.data();
      if (!userData.google_tokens) {
        throw new Error('Google tokens not found');
      }

      return userData.google_tokens;
    } catch (error) {
      console.error('Error getting Google tokens:', error);
      throw error;
    }
  },

  /**
   * Store Google Drive folder information for a user
   * @param {string} uid - User ID
   * @param {string} semester - Semester name
   * @param {string} folderId - Google Drive folder ID
   * @param {string} classId - Class ID (optional)
   * @param {string} notesFolderId - Notes folder ID (optional)
   * @returns {Promise<Object>} Result of operation
   */
  storeGoogleDriveFolder: async (uid, semester, folderId, classId = null, notesFolderId = null) => {
    try {
      const folderData = {
        semester,
        folder_id: folderId,
        created_at: new Date(),
        updated_at: new Date()
      };

      if (classId) {
        folderData.class_id = classId;
      }

      if (notesFolderId) {
        folderData.notes_folder_id = notesFolderId;
      }

      const folderRef = db.collection('users').doc(uid).collection('drive_folders').doc(semester);
      await folderRef.set(folderData, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing Google Drive folder:', error);
      throw error;
    }
  },

  /**
   * Get Google Drive folder for a semester
   * @param {string} uid - User ID
   * @param {string} semester - Semester name
   * @returns {Promise<Object|null>} Folder information or null if not found
   */
  getGoogleDriveFolder: async (uid, semester) => {
    try {
      const folderDoc = await db.collection('users').doc(uid).collection('drive_folders').doc(semester).get();

      if (!folderDoc.exists) {
        return null;
      }

      return folderDoc.data();
    } catch (error) {
      console.error('Error getting Google Drive folder:', error);
      throw error;
    }
  },

  /**
   * Store class folder information
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} classFolderId - Class folder ID
   * @param {string} semester - Semester name
   * @returns {Promise<Object>} Result of operation
   */
  storeClassFolder: async (uid, classId, classFolderId, semester) => {
    try {
      const classFolderData = {
        class_id: classId,
        class_folder_id: classFolderId,
        semester,
        created_at: new Date(),
        updated_at: new Date()
      };

      const classFolderRef = db.collection('users').doc(uid).collection('class_folders').doc(classId);
      await classFolderRef.set(classFolderData, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing class folder:', error);
      throw error;
    }
  },

  /**
   * Get class folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object|null>} Class folder information or null if not found
   */
  getClassFolder: async (uid, classId) => {
    try {
      const classFolderDoc = await db.collection('users').doc(uid).collection('class_folders').doc(classId).get();

      if (!classFolderDoc.exists) {
        return null;
      }

      return classFolderDoc.data();
    } catch (error) {
      console.error('Error getting class folder:', error);
      throw error;
    }
  },

  /**
   * Store class notes folder information
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} notesFolderId - Notes folder ID
   * @param {string} semester - Semester name
   * @returns {Promise<Object>} Result of operation
   */
  storeClassNotesFolder: async (uid, classId, notesFolderId, semester) => {
    try {
      const notesFolderData = {
        class_id: classId,
        notes_folder_id: notesFolderId,
        semester,
        created_at: new Date(),
        updated_at: new Date()
      };

      const notesFolderRef = db.collection('users').doc(uid).collection('class_notes_folders').doc(classId);
      await notesFolderRef.set(notesFolderData, { merge: true });

      return { success: true };
    } catch (error) {
      console.error('Error storing class notes folder:', error);
      throw error;
    }
  },

  /**
   * Get class notes folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object|null>} Notes folder information or null if not found
   */
  getClassNotesFolder: async (uid, classId) => {
    try {
      const notesFolderDoc = await db.collection('users').doc(uid).collection('class_notes_folders').doc(classId).get();

      if (!notesFolderDoc.exists) {
        return null;
      }

      return notesFolderDoc.data();
    } catch (error) {
      console.error('Error getting class notes folder:', error);
      throw error;
    }
  },

  // ===== DATABASE READ METHODS FOR PHASE 2 =====

  
  /**
   * Get all courses from database
   * @param {string} uid - User ID
   * @returns {Promise<Array>} List of current courses from database
   */
  getAllCoursesFromDB: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getCurrentCoursesFromDB');
        return [];
      }

      const userCoursesRef = db.collection('users').doc(uid).collection('courses');

      // Simplified query to avoid composite index requirement
      // Get all courses and filter in memory
      const snapshot = await userCoursesRef.get();

      if (snapshot.empty) {
        console.log('No current courses found in database');
        return [];
      }

      const courses = snapshot.docs
        .filter(doc => doc.id !== '_metadata') // Exclude metadata document
        .map(doc => doc.data())
        .sort((a, b) => {
          // Sort by stored_at descending (newest first)
          const aTime = a.stored_at ? (a.stored_at.toDate ? a.stored_at.toDate() : new Date(a.stored_at)) : new Date(0);
          const bTime = b.stored_at ? (b.stored_at.toDate ? b.stored_at.toDate() : new Date(b.stored_at)) : new Date(0);
          return bTime - aTime;
        });
      console.log(`Retrieved ${courses.length} complete courses from database`);
      return courses;
    } catch (error) {
      console.error('Error getting all courses from database:', error);
      return [];
    }
  },
  
  /**
   * Get current courses from database
   * @param {string} uid - User ID
   * @returns {Promise<Array>} List of current courses from database
   */
  getCurrentCoursesFromDB: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getCurrentCoursesFromDB');
        return [];
      }

      const userCoursesRef = db.collection('users').doc(uid).collection('courses');

      // Simplified query to avoid composite index requirement
      // Get all courses and filter in memory
      const snapshot = await userCoursesRef.get();

      if (snapshot.empty) {
        console.log('No current courses found in database');
        return [];
      }

      const courses = snapshot.docs
        .filter(doc => doc.id !== '_metadata') // Exclude metadata document
        .map(doc => doc.data())
        .filter(course => course.status === 'current') // Filter for current courses in memory
        .sort((a, b) => {
          // Sort by stored_at descending (newest first)
          const aTime = a.stored_at ? (a.stored_at.toDate ? a.stored_at.toDate() : new Date(a.stored_at)) : new Date(0);
          const bTime = b.stored_at ? (b.stored_at.toDate ? b.stored_at.toDate() : new Date(b.stored_at)) : new Date(0);
          return bTime - aTime;
        });
      console.log(`Retrieved ${courses.length} current courses from database`);
      return courses;
    } catch (error) {
      console.error('Error getting current courses from database:', error);
      return [];
    }
  },

  /**
   * Get sync metadata for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object|null>} Sync metadata or null if not found
   */
  getSyncMetadata: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getSyncMetadata');
        return null;
      }

      const userSyncRef = db.collection('users').doc(uid).collection('sync_metadata').doc('current');
      const doc = await userSyncRef.get();

      if (!doc.exists) {
        console.log('No sync metadata found for user');
        return null;
      }

      return doc.data();
    } catch (error) {
      console.error('Error getting sync metadata:', error);
      return null;
    }
  },

  /**
   * Check if courses data is fresh (NEW APPROACH)
   * @param {string} uid - User ID
   * @returns {Promise<boolean>} True if data is fresh, false otherwise
   */
  isCoursesDataFresh: async (uid) => {
    try {
      // New approach: Check freshness timestamp stored directly with courses data
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const metaDoc = await userCoursesRef.doc('_metadata').get();

      if (!metaDoc.exists) {
        console.log('[New Approach] No courses metadata found - data is STALE');
        return false;
      }

      const metadata = metaDoc.data();
      if (!metadata.fresh_until) {
        console.log('[New Approach] No fresh_until timestamp in courses metadata - data is STALE');
        return false;
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      console.log(`[New Approach] Courses data freshness check: ${isFresh ? 'FRESH' : 'STALE'} (now: ${now.toISOString()}, fresh until: ${freshUntil.toISOString()})`);
      return isFresh;
    } catch (error) {
      console.error('[New Approach] Error checking courses data freshness:', error);
      return false;
    }
  },

  /**
   * Get recent announcements from database
   * @param {string} uid - User ID
   * @param {number} limit - Maximum number of announcements to return
   * @param {number} daysBack - Number of days back to consider "recent" (default: 14)
   * @returns {Promise<Array>} List of recent announcements from database
   */
  getRecentAnnouncementsFromDB: async (uid, limit = 10, daysBack = 14) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getRecentAnnouncementsFromDB');
        return [];
      }

      // Calculate the cutoff date for "recent" announcements
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysBack);

      console.log(`[DEBUG] Attempting to read announcements from database for user: ${uid}, daysBack: ${daysBack}, cutoffDate: ${cutoffDate.toISOString()}`);

      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const snapshot = await userAnnouncementsRef
        .where('posted_at', '>=', cutoffDate.toISOString())
        .orderBy('posted_at', 'desc')
        .limit(limit)
        .get();

      console.log(`[DEBUG] Database query completed. Empty: ${snapshot.empty}, Size: ${snapshot.size}`);

      if (snapshot.empty) {
        console.log(`No recent announcements found in database (within ${daysBack} days)`);
        return [];
      }

      const announcements = snapshot.docs.map(doc => {
        const data = doc.data();
        console.log(`[DEBUG] Recent announcement doc ${doc.id}:`, data.title, data.posted_at);
        return data;
      });
      console.log(`Retrieved ${announcements.length} recent announcements from database (within ${daysBack} days)`);
      return announcements;
    } catch (error) {
      console.error('Error getting recent announcements from database:', error);
      // Fallback to original query without date filter if there's an index issue
      try {
        console.log('[DEBUG] Falling back to original query without date filter');
        const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
        const snapshot = await userAnnouncementsRef
          .orderBy('posted_at', 'desc')
          .limit(limit)
          .get();

        if (snapshot.empty) {
          return [];
        }

        // Filter in memory for recent announcements
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysBack);

        const announcements = snapshot.docs
          .map(doc => doc.data())
          .filter(announcement => {
            if (!announcement.posted_at) return false;
            const postedDate = new Date(announcement.posted_at);
            return postedDate >= cutoffDate;
          });

        console.log(`Retrieved ${announcements.length} recent announcements using fallback method`);
        return announcements;
      } catch (fallbackError) {
        console.error('Error in fallback query:', fallbackError);
        return [];
      }
    }
  },

  /**
   * Check if announcements data is fresh (NEW APPROACH)
   * @param {string} uid - User ID
   * @param {string} [courseId] - Optional course ID to check for specific course
   * @returns {Promise<boolean>} True if data is fresh, false otherwise
   */
  isAnnouncementsDataFresh: async (uid, courseId) => {
    try {
      console.log(`[DEBUG] isAnnouncementsDataFresh called with uid=${uid}, courseId=${courseId}`);
      
      // Check freshness timestamp stored directly with announcements data
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const metaDoc = await userAnnouncementsRef.doc('_metadata').get();

      console.log(`[DEBUG] Metadata document exists: ${metaDoc.exists}`);
      
      if (!metaDoc.exists) {
        console.log('[New Approach] No announcements metadata found - data is STALE');
        return false;
      }

      const metadata = metaDoc.data();
      console.log(`[DEBUG] Metadata: ${JSON.stringify(metadata)}`);
      
      if (!metadata.fresh_until) {
        console.log('[New Approach] No fresh_until timestamp in announcements metadata - data is STALE');
        return false;
      }

      // If a specific courseId was provided, check if we have data for this course
      if (courseId) {
        console.log(`[DEBUG] Checking for course-specific announcements for courseId=${courseId}`);
        
        const courseIdNum = parseInt(courseId);
        if (isNaN(courseIdNum)) {
          console.error(`[DEBUG] Invalid courseId: ${courseId} is not a valid number`);
          return false;
        }
        
        // Check if we have any announcements for this course
        const courseAnnouncementsSnapshot = await userAnnouncementsRef
          .where('course_id', '==', courseIdNum)
          .limit(1)
          .get();
        
        console.log(`[DEBUG] Course announcements query empty: ${courseAnnouncementsSnapshot.empty}, size: ${courseAnnouncementsSnapshot.size}`);
        
        if (courseAnnouncementsSnapshot.empty) {
          console.log(`[New Approach] No announcements found for course ${courseIdNum} - data is STALE for this course`);
          return false;
        } else {
          console.log(`[DEBUG] Found at least one announcement for course ${courseIdNum}`);
          // Log the document data to verify correct course_id storage
          courseAnnouncementsSnapshot.forEach(doc => {
            console.log(`[DEBUG] Found announcement: id=${doc.id}, course_id=${doc.data().course_id}, type=${typeof doc.data().course_id}`);
          });
        }
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      console.log(`[DEBUG] now=${now.toISOString()}, freshUntil=${freshUntil.toISOString()}, isFresh=${isFresh}`);
      console.log(`[New Approach] Announcements data freshness check: ${isFresh ? 'FRESH' : 'STALE'} (now: ${now.toISOString()}, fresh until: ${freshUntil.toISOString()})`);
      return isFresh;
    } catch (error) {
      console.error('[New Approach] Error checking announcements data freshness:', error, error.stack);
      return false;
    }
  },

  /**
   * Get upcoming assignments from database
   * @param {string} uid - User ID
   * @param {number} limit - Maximum number of assignments to return
   * @returns {Promise<Array>} List of upcoming assignments from database
   */
  getUpcomingAssignmentsFromDB: async (uid, limit = 20) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getUpcomingAssignmentsFromDB');
        return [];
      }

      console.log(`[DEBUG] Attempting to read upcoming assignments from database for user: ${uid}`);
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');

      // Get assignments that are due in the future
      const now = new Date();
      const snapshot = await userAssignmentsRef
        .where('due_at', '>', now.toISOString())
        .orderBy('due_at', 'asc')
        .limit(limit)
        .get();

      console.log(`[DEBUG] Database query completed. Empty: ${snapshot.empty}, Size: ${snapshot.size}`);

      if (snapshot.empty) {
        console.log('No upcoming assignments found in database');
        return [];
      }

      const assignments = snapshot.docs
        .filter(doc => doc.id !== '_metadata') // Exclude metadata document
        .map(doc => {
          const data = doc.data();
          console.log(`[DEBUG] Assignment doc ${doc.id}:`, data.name, data.due_at);
          return data;
        });
      console.log(`Retrieved ${assignments.length} upcoming assignments from database`);
      return assignments;
    } catch (error) {
      console.error('Error getting upcoming assignments from database:', error);
      return [];
    }
  },

  /**
   * Get course announcements from database (NEW APPROACH)
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array|null>} Array of announcements or null if not found
   */
  getCourseAnnouncementsFromDB: async (uid, courseId) => {
    try {
      console.log(`[DEBUG] getCourseAnnouncementsFromDB called with uid=${uid}, courseId=${courseId}`);
      
      console.log(`[New Approach] Getting announcements for course ${courseId} from database...`);
      
      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        console.error(`[DEBUG] Invalid courseId: ${courseId} is not a valid number`);
        return null;
      }
      
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      
      console.log(`[DEBUG] Running query for course_id==${courseIdNum}`);
      const snapshot = await userAnnouncementsRef.where('course_id', '==', courseIdNum).get();
      
      console.log(`[DEBUG] Query returned ${snapshot.size} documents, empty=${snapshot.empty}`);
      
      if (snapshot.empty) {
        console.log(`[New Approach] No announcements found in database for course ${courseIdNum}`);
        return null;
      }

      const announcements = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          console.log(`[DEBUG] Processing announcement document with ID: ${doc.id}`);
          announcements.push({
            id: doc.id,
            ...doc.data()
          });
        } else {
          console.log(`[DEBUG] Skipping metadata document`);
        }
      });

      console.log(`[New Approach] Retrieved ${announcements.length} announcements for course ${courseIdNum} from database`);
      
      if (announcements.length > 0) {
        console.log(`[DEBUG] Sample announcement: id=${announcements[0].id}, title=${announcements[0].title?.substring(0, 30)}..., course_id=${announcements[0].course_id}, type=${typeof announcements[0].course_id}`);
      } else {
        console.log(`[DEBUG] WARNING: Query not empty but no announcements found (likely only metadata)`);
      }
      
      return announcements;
    } catch (error) {
      console.error(`[New Approach] Error getting course ${courseId} announcements from database:`, error, error.stack);
      return null;
    }
  },

  /**
   * Check if assignments data is fresh (NEW APPROACH)
   * @param {string} uid - User ID
   * @param {string} [courseId] - Optional course ID to check for specific course
   * @returns {Promise<boolean>} True if data is fresh, false otherwise
   */
  isAssignmentsDataFresh: async (uid, courseId) => {
    try {
      console.log(`[DEBUG] isAssignmentsDataFresh called with uid=${uid}, courseId=${courseId}`);
      
      // New approach: Check freshness timestamp stored directly with assignments data
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const metaDoc = await userAssignmentsRef.doc('_metadata').get();

      console.log(`[DEBUG] Metadata document exists: ${metaDoc.exists}`);
      
      if (!metaDoc.exists) {
        console.log('[New Approach] No assignments metadata found - data is STALE');
        return false;
      }

      const metadata = metaDoc.data();
      console.log(`[DEBUG] Metadata: ${JSON.stringify(metadata)}`);
      
      if (!metadata.fresh_until) {
        console.log('[New Approach] No fresh_until timestamp in assignments metadata - data is STALE');
        return false;
      }

      // If a specific courseId was provided, check if we have data for this course
      if (courseId) {
        console.log(`[DEBUG] Checking for course-specific data for courseId=${courseId}`);
        
        const courseIdNum = parseInt(courseId);
        if (isNaN(courseIdNum)) {
          console.error(`[DEBUG] Invalid courseId: ${courseId} is not a valid number`);
          return false;
        }
        
        // First check if the metadata specifically mentions this course
        if (metadata.course_id !== undefined) {
          const metadataCourseId = typeof metadata.course_id === 'number' ? metadata.course_id : parseInt(metadata.course_id);
          console.log(`[DEBUG] Comparing metadata course_id=${metadataCourseId} with requested courseId=${courseIdNum}`);
          
          if (metadataCourseId === courseIdNum) {
            console.log(`[DEBUG] Metadata is specifically for course ${courseIdNum}`);
            // This metadata is specifically for the requested course
          } else {
            console.log(`[DEBUG] Metadata is for course ${metadataCourseId}, not requested course ${courseIdNum}`);
          }
        }
        
        // Always check if we have any assignments for this course
        // regardless of what's in the metadata
        console.log(`[DEBUG] Querying for assignments with course_id=${courseIdNum}`);
        const courseSnapshot = await userAssignmentsRef
          .where('course_id', '==', courseIdNum)
          .limit(1)
          .get();
        
        console.log(`[DEBUG] Course assignments query empty: ${courseSnapshot.empty}, size: ${courseSnapshot.size}`);
        
        if (courseSnapshot.empty) {
          console.log(`[New Approach] No assignments found for course ${courseIdNum} - data is STALE for this course`);
          return false;
        } else {
          console.log(`[DEBUG] Found at least one assignment for course ${courseIdNum}`);
          // Log the document data to verify correct course_id storage
          courseSnapshot.forEach(doc => {
            console.log(`[DEBUG] Found assignment: id=${doc.id}, course_id=${doc.data().course_id}, type=${typeof doc.data().course_id}`);
          });
        }
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      console.log(`[DEBUG] now=${now.toISOString()}, freshUntil=${freshUntil.toISOString()}, isFresh=${isFresh}`);
      console.log(`[New Approach] Assignments data freshness check: ${isFresh ? 'FRESH' : 'STALE'} (now: ${now.toISOString()}, fresh until: ${freshUntil.toISOString()})`);
      return isFresh;
    } catch (error) {
      console.error('[New Approach] Error checking assignments data freshness:', error, error.stack);
      return false;
    }
  },

  /**
   * Get course assignments from database (NEW APPROACH)
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array|null>} Array of assignments or null if not found
   */
  getCourseAssignmentsFromDB: async (uid, courseId) => {
    try {
      console.log(`[DEBUG] getCourseAssignmentsFromDB called with uid=${uid}, courseId=${courseId}`);
      
      console.log(`[New Approach] Getting assignments for course ${courseId} from database...`);
      
      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        console.error(`[DEBUG] Invalid courseId: ${courseId} is not a valid number`);
        return null;
      }
      
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      
      console.log(`[DEBUG] Running query for course_id==${courseIdNum}`);
      const snapshot = await userAssignmentsRef.where('course_id', '==', courseIdNum).get();
      
      console.log(`[DEBUG] Query returned ${snapshot.size} documents, empty=${snapshot.empty}`);
      
      if (snapshot.empty) {
        console.log(`[New Approach] No assignments found in database for course ${courseIdNum}`);
        return null;
      }

      const assignments = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          console.log(`[DEBUG] Processing assignment document with ID: ${doc.id}`);
          assignments.push({
            id: doc.id,
            ...doc.data()
          });
        } else {
          console.log(`[DEBUG] Skipping metadata document`);
        }
      });

      console.log(`[New Approach] Retrieved ${assignments.length} assignments for course ${courseIdNum} from database`);
      
      if (assignments.length > 0) {
        console.log(`[DEBUG] Sample assignment: id=${assignments[0].id}, name=${assignments[0].name}, course_id=${assignments[0].course_id}, type=${typeof assignments[0].course_id}`);
      } else {
        console.log(`[DEBUG] WARNING: Query not empty but no assignments found (likely only metadata)`);
      }
      
      return assignments;
    } catch (error) {
      console.error(`[New Approach] Error getting course ${courseId} assignments from database:`, error, error.stack);
      return null;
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
      console.log(`[DEBUG] storeAssignmentsWithFreshness called with uid=${uid}, courseId=${courseId}, assignments.length=${assignments?.length}`);
      
      if (!uid || !courseId || !Array.isArray(assignments)) {
        console.warn(`[DEBUG] Invalid parameters for storeAssignmentsWithFreshness: uid=${uid}, courseId=${courseId}, assignments=${assignments ? 'exists' : 'null'}`);
        return { success: false, error: 'Invalid parameters' };
      }

      if (assignments.length === 0) {
        console.warn(`[DEBUG] No assignments to store for course ${courseId}`);
        return { success: false, error: 'No assignments to store' };
      }

      console.log(`[DEBUG] First assignment ID: ${assignments[0].id}, name: ${assignments[0].name}`);
      
      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        console.error(`[DEBUG] Invalid courseId: ${courseId} is not a valid number`);
        return { success: false, error: 'Invalid courseId format' };
      }
      
      console.log(`[DEBUG] Using courseId as number: ${courseIdNum}`);
      
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const batch = db.batch();

      // Store each assignment
      assignments.forEach(assignment => {
        if (!assignment.id) {
          console.warn(`[DEBUG] Assignment missing ID: ${JSON.stringify(assignment).substring(0, 100)}...`);
          return; // Skip this assignment
        }
        
        const assignmentRef = userAssignmentsRef.doc(assignment.id.toString());
        console.log(`[DEBUG] Adding assignment ${assignment.id} to batch`);
        
        // Ensure course_id is included in each assignment
        const assignmentWithCourseId = {
          ...assignment,
          stored_at: new Date(),
          course_id: courseIdNum // Ensure courseId is stored as a number
        };
        
        batch.set(assignmentRef, assignmentWithCourseId);
      });

      // Store/update metadata with freshness timestamp
      const metadataRef = userAssignmentsRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

      console.log(`[DEBUG] Setting metadata for course ${courseIdNum} with freshness until ${freshUntil.toISOString()}`);
      
      batch.set(metadataRef, {
        last_updated: new Date(),
        fresh_until: freshUntil,
        total_assignments: assignments.length,
        course_id: courseIdNum // Ensure courseId is stored as a number
      }, { merge: true });

      console.log(`[DEBUG] Committing batch with ${assignments.length} assignments and metadata`);
      await batch.commit();
      console.log(`[DEBUG] Batch commit successful`);

      // Verify the data was stored properly
      try {
        const verifyQuery = await userAssignmentsRef.where('course_id', '==', courseIdNum).limit(1).get();
        console.log(`[DEBUG] Verification query after storage: found=${!verifyQuery.empty}, size=${verifyQuery.size}`);
        
        const metaDocAfter = await metadataRef.get();
        if (metaDocAfter.exists) {
          const metaData = metaDocAfter.data();
          console.log(`[DEBUG] Metadata after storage: course_id=${metaData.course_id}, type=${typeof metaData.course_id}`);
        }
      } catch (verifyError) {
        console.error(`[DEBUG] Verification error:`, verifyError);
      }

      console.log(`[New Approach] Stored ${assignments.length} assignments for course ${courseIdNum} with freshness until ${freshUntil.toISOString()}`);
      return { success: true, assignmentCount: assignments.length, freshUntil, courseId: courseIdNum };
    } catch (error) {
      console.error(`[DEBUG] Error storing assignments with freshness for course ${courseId}:`, error);
      console.error(error.stack);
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
        console.warn('Invalid parameters for storeCoursesWithFreshness');
        return { success: false, error: 'Invalid parameters' };
      }

      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const batch = db.batch();
      const now = new Date();

      // Process and store each course
      for (const course of courses) {
        if (!course.id) continue;

        // Determine if course is current based on end_at date
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;

        const enhancedCourse = {
          // Basic course info
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',

          // Enhanced Canvas data (filter out undefined values)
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

          // Enrollment and teacher data
          enrollments: course.enrollments || [],
          teachers: course.teachers || [],

          // Grade data
          total_scores: course.total_scores || null,

          // Metadata
          stored_at: now,
          updated_at: now
        };

        // Remove any remaining undefined values
        Object.keys(enhancedCourse).forEach(key => {
          if (enhancedCourse[key] === undefined) {
            enhancedCourse[key] = null;
          }
        });

        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, enhancedCourse);
      }

      // Store/update metadata with freshness timestamp
      const metadataRef = userCoursesRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 20 * 60 * 1000); // 20 minutes from now

      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_courses: courses.length
      }, { merge: true });

      await batch.commit();

      console.log(`[New Approach] Stored ${courses.length} courses with freshness until ${freshUntil.toISOString()}`);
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
      console.log(`[DEBUG] storeAnnouncementsWithFreshness called with uid=${uid}, announcements.length=${announcements?.length}`);
      
      if (!uid || !Array.isArray(announcements)) {
        console.warn(`[DEBUG] Invalid parameters for storeAnnouncementsWithFreshness: uid=${uid}, announcements=${announcements ? 'exists' : 'null'}`);
        return { success: false, error: 'Invalid parameters' };
      }

      if (announcements.length === 0) {
        console.warn(`[DEBUG] No announcements to store`);
        return { success: false, error: 'No announcements to store' };
      }

      // Log some diagnostic info about the first announcement
      if (announcements.length > 0) {
        const first = announcements[0];
        console.log(`[DEBUG] First announcement: id=${first.id}, course_id=${first.course_id}, context_code=${first.context_code}`);
      }

      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const batch = db.batch();
      const now = new Date();

      // Store each announcement
      announcements.forEach(announcement => {
        if (!announcement.id) {
          console.warn(`[DEBUG] Announcement missing ID: ${JSON.stringify(announcement).substring(0, 100)}...`);
          return; // Skip this announcement
        }

        // Ensure course_id is included in each announcement
        let announcementWithCourseId = { ...announcement, stored_at: now };
        
        // Extract course_id from context_code if needed
        if (!announcementWithCourseId.course_id && announcementWithCourseId.context_code && announcementWithCourseId.context_code.startsWith('course_')) {
          const courseIdFromContext = parseInt(announcementWithCourseId.context_code.replace('course_', ''));
          if (!isNaN(courseIdFromContext)) {
            console.log(`[DEBUG] Extracted course_id ${courseIdFromContext} from context_code ${announcementWithCourseId.context_code}`);
            announcementWithCourseId.course_id = courseIdFromContext;
          }
        }

        if (announcementWithCourseId.course_id) {
          // Ensure course_id is stored as a number
          announcementWithCourseId.course_id = parseInt(announcementWithCourseId.course_id);
        }

        const announcementRef = userAnnouncementsRef.doc(announcement.id.toString());
        console.log(`[DEBUG] Adding announcement ${announcement.id} to batch with course_id=${announcementWithCourseId.course_id}`);
        
        batch.set(announcementRef, announcementWithCourseId);
      });

      // Store/update metadata with freshness timestamp
      const metadataRef = userAnnouncementsRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

      console.log(`[DEBUG] Setting metadata with freshness until ${freshUntil.toISOString()}`);
      
      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_announcements: announcements.length
      }, { merge: true });

      console.log(`[DEBUG] Committing batch with ${announcements.length} announcements and metadata`);
      await batch.commit();
      console.log(`[DEBUG] Batch commit successful`);

      // Verify storage
      try {
        // Sample a few course IDs to verify we can retrieve by course_id
        const courseIds = new Set();
        announcements.forEach(a => {
          if (a.course_id) courseIds.add(parseInt(a.course_id));
          else if (a.context_code && a.context_code.startsWith('course_')) {
            const courseId = parseInt(a.context_code.replace('course_', ''));
            if (!isNaN(courseId)) courseIds.add(courseId);
          }
        });
        
        if (courseIds.size > 0) {
          const sampleCourseId = Array.from(courseIds)[0];
          const verifyQuery = await userAnnouncementsRef.where('course_id', '==', sampleCourseId).limit(1).get();
          console.log(`[DEBUG] Verification query for course_id=${sampleCourseId}: found=${!verifyQuery.empty}, size=${verifyQuery.size}`);
        }
      } catch (verifyError) {
        console.error(`[DEBUG] Verification error:`, verifyError);
      }

      console.log(`[New Approach] Stored ${announcements.length} announcements with freshness until ${freshUntil.toISOString()}`);
      return { success: true, announcementCount: announcements.length, freshUntil };
    } catch (error) {
      console.error(`[DEBUG] Error storing announcements with freshness:`, error);
      console.error(error.stack);
      return { success: false, error: error.message };
    }
  },


  /**
   * Get user's courses
   * @param {string} uid - User ID
   * @returns {Promise<Array>} User courses
   */
  getUserCourses: async (uid) => {
    try {
      const coursesRef = db.collection('users').doc(uid).collection('courses');
      const snapshot = await coursesRef.get();

      const courses = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          courses.push({
            id: doc.id,
            ...doc.data()
          });
        }
      });

      return courses;
    } catch (error) {
      console.error('Error getting user courses:', error);
      throw error;
    }
  },

  /**
   * Get Google Docs for a specific course and type
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {string} docType - Document type ('assignment' or 'note')
   * @returns {Promise<Array>} Course Google Docs
   */
  getCourseGoogleDocs: async (uid, courseId, docType) => {
    try {
      // Get all Google Docs created for this user
      const docsRef = db.collection('users').doc(uid).collection('googleDocs');
      const snapshot = await docsRef.get();

      const docs = [];
      snapshot.forEach(doc => {
        const data = doc.data();

        // For assignment docs, we need to match by assignment's course_id
        if (docType === 'assignment' && data.type === 'assignment' && data.assignmentId) {
          // We'll need to check the assignment's course_id
          docs.push({
            id: doc.id,
            ...data,
            needsCourseCheck: true // Flag to check course later
          });
        }
        // For note docs, match by direct courseId
        else if (docType === 'note' && data.type === 'note') {
          if (data.courseId === courseId || data.course_id === courseId ||
              data.courseId === parseInt(courseId) || data.course_id === parseInt(courseId)) {
            docs.push({
              id: doc.id,
              ...data
            });
          }
        }
        // For lecture notes docs, match by direct courseId
        else if (docType === 'lecture_notes' && data.type === 'lecture_notes') {
          if (data.courseId === courseId || data.course_id === courseId ||
              data.courseId === parseInt(courseId) || data.course_id === parseInt(courseId)) {
            docs.push({
              id: doc.id,
              ...data
            });
          }
        }
        // For guided notes docs, match by direct courseId
        else if (docType === 'guided_notes' && data.type === 'guided_notes') {
          if (data.courseId === courseId || data.course_id === courseId ||
              data.courseId === parseInt(courseId) || data.course_id === parseInt(courseId)) {
            docs.push({
              id: doc.id,
              ...data
            });
          }
        }
        // For math notes docs, match by direct courseId
        else if (docType === 'math_notes' && data.type === 'math_notes') {
          if (data.courseId === courseId || data.course_id === courseId ||
              data.courseId === parseInt(courseId) || data.course_id === parseInt(courseId)) {
            docs.push({
              id: doc.id,
              ...data
            });
          }
        }
      });

      // For assignment docs, check which assignments belong to this course using batch operation
      if (docType === 'assignment') {
        const docsNeedingCourseCheck = docs.filter(doc => doc.needsCourseCheck && doc.assignmentId);
        const docsNotNeedingCheck = docs.filter(doc => !doc.needsCourseCheck);

        if (docsNeedingCourseCheck.length > 0) {
          try {
            // Batch fetch all assignments at once
            const assignmentIds = docsNeedingCourseCheck.map(doc => doc.assignmentId);
            const assignments = await firebaseService.getAssignmentsByIds(uid, assignmentIds);

            // Create a map for quick lookup
            const assignmentMap = new Map();
            assignments.forEach((assignment, index) => {
              if (assignment) {
                assignmentMap.set(assignmentIds[index], assignment);
              }
            });

            // Filter docs based on course_id
            const filteredDocsFromBatch = docsNeedingCourseCheck.filter(doc => {
              const assignment = assignmentMap.get(doc.assignmentId);
              if (assignment && assignment.course_id === parseInt(courseId)) {
                delete doc.needsCourseCheck;
                return true;
              }
              return false;
            });

            return [...docsNotNeedingCheck, ...filteredDocsFromBatch];
          } catch (err) {
            console.error('Error in batch assignment lookup:', err);
            // Fallback to individual lookups if batch fails
            const filteredDocs = [...docsNotNeedingCheck];
            for (const doc of docsNeedingCourseCheck) {
              try {
                const assignment = await firebaseService.getAssignmentById(uid, doc.assignmentId);
                if (assignment && assignment.course_id === parseInt(courseId)) {
                  delete doc.needsCourseCheck;
                  filteredDocs.push(doc);
                }
              } catch (individualErr) {
                console.warn(`Could not find assignment ${doc.assignmentId} for doc ${doc.id}`);
              }
            }
            return filteredDocs;
          }
        } else {
          return docsNotNeedingCheck;
        }
      }

      return docs;
    } catch (error) {
      console.error('Error getting course Google Docs:', error);
      // Return empty array instead of throwing to prevent breaking the flow
      return [];
    }
  },

  /**
   * Get materials by IDs from Firestore
   * @param {string} uid - User ID
   * @param {Array<string>} materialIds - Array of material IDs
   * @returns {Promise<Array>} Materials
   */
  getMaterialsByIds: async (uid, materialIds) => {
    try {
      if (!uid || !Array.isArray(materialIds) || materialIds.length === 0) {
        console.warn('Invalid parameters for getMaterialsByIds');
        return [];
      }

      console.log(`Batch fetching ${materialIds.length} materials for user: ${uid}`);

      const materialsRef = db.collection('users').doc(uid).collection('materials');
      const materials = [];

      // Batch fetch materials (Firestore 'in' queries are limited to 10 items)
      const batchSize = 10;
      for (let i = 0; i < materialIds.length; i += batchSize) {
        const batch = materialIds.slice(i, i + batchSize);
        const snapshot = await materialsRef.where('id', 'in', batch.map(id => parseInt(id))).get();

        snapshot.forEach(doc => {
          const data = doc.data();
          materials.push({
            id: data.id || doc.id,
            name: data.name || 'Untitled Material',
            type: data.type || 'file',
            size: data.size,
            content_type: data.content_type,
            mime_class: data.mime_class,
            filename: data.filename,
            url: data.url,
            created_at: data.created_at,
            updated_at: data.updated_at,
            course_id: data.course_id,
            folder_id: data.folder_id,
            locked: data.locked || false,
            hidden: data.hidden || false,
            thumbnail_url: data.thumbnail_url,
            // Will be populated with extracted content if it's a PDF
            content: null,
            extractionStatus: 'pending'
          });
        });
      }

      console.log(`Batch operation completed: ${materials.length}/${materialIds.length} materials found`);

      // Extract PDF content for PDF materials
      if (materials.length > 0) {
        console.log(`[PDFExtraction] Processing ${materials.length} materials for content extraction`);

        try {
          const materialsWithContent = await pdfExtractionService.extractTextFromMaterials(materials);

          // Update materials with extracted content
          for (let i = 0; i < materials.length; i++) {
            const materialWithContent = materialsWithContent[i];
            if (materialWithContent.extractionStatus === 'success' && materialWithContent.content) {
              materials[i].content = materialWithContent.content;
              materials[i].extractionStatus = 'success';
              materials[i].extractedContent = materialWithContent.extractedContent;
              console.log(`[PDFExtraction] Successfully extracted ${materialWithContent.extractedContent.wordCount} words from ${materials[i].name}`);
            } else if (materialWithContent.extractionStatus === 'failed') {
              materials[i].content = `Material: ${materials[i].name}\nType: ${materials[i].content_type || 'Unknown'}\nExtraction failed: ${materialWithContent.extractionError}`;
              materials[i].extractionStatus = 'failed';
              materials[i].extractionError = materialWithContent.extractionError;
            } else {
              // Non-PDF or skipped materials get metadata as content
              materials[i].content = `Material: ${materials[i].name}\nType: ${materials[i].content_type || 'Unknown'}\nURL: ${materials[i].url || 'No URL available'}`;
              materials[i].extractionStatus = materialWithContent.extractionStatus || 'skipped';
            }
          }

        } catch (error) {
          console.error('[PDFExtraction] Error during batch PDF extraction:', error);
          // Fallback to metadata content for all materials
          materials.forEach(material => {
            if (!material.content) {
              material.content = `Material: ${material.name}\nType: ${material.content_type || 'Unknown'}\nURL: ${material.url || 'No URL available'}`;
              material.extractionStatus = 'failed';
              material.extractionError = error.message;
            }
          });
        }
      }

      return materials;
    } catch (error) {
      console.error('Error getting materials by IDs:', error);
      return [];
    }
  },

  /**
   * Get class materials from Firestore
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course materials
   */
  getClassMaterials: async (uid, courseId) => {
    try {
      console.log(`Getting materials for course ${courseId}, user: ${uid}`);

      // Get materials from the user's materials collection
      const materialsRef = db.collection('users').doc(uid).collection('materials');
      const snapshot = await materialsRef.where('course_id', '==', parseInt(courseId)).get();

      const materials = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        materials.push({
          id: data.id || doc.id,
          name: data.name || 'Untitled Material',
          type: data.type || 'file',
          size: data.size,
          content_type: data.content_type,
          mime_class: data.mime_class,
          filename: data.filename,
          url: data.url,
          created_at: data.created_at,
          updated_at: data.updated_at,
          course_id: data.course_id,
          folder_id: data.folder_id,
          locked: data.locked || false,
          hidden: data.hidden || false,
          thumbnail_url: data.thumbnail_url
        });
      });

      console.log(`Retrieved ${materials.length} materials for course ${courseId} from Firestore`);
      if (materials.length > 0) {
        console.log(`Materials found: ${materials.map(m => m.name).join(', ')}`);
      } else {
        console.log(`No materials found in Firestore for course ${courseId}. User may need to visit the materials page to sync from Canvas.`);
      }
      return materials;
    } catch (error) {
      console.error('Error getting class materials:', error);
      // Return empty array instead of throwing to prevent breaking the flow
      return [];
    }
  },

  /**
   * Get assignments for a specific course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Course assignments
   */
  getCourseAssignments: async (uid, courseId) => {
    try {
      const assignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const snapshot = await assignmentsRef.where('course_id', '==', parseInt(courseId)).get();

      const assignments = [];
      snapshot.forEach(doc => {
        assignments.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return assignments;
    } catch (error) {
      console.error('Error getting course assignments:', error);
      throw error;
    }
  },

  /**
   * Get all user assignments for flashcard generation
   * @param {string} uid - User ID
   * @returns {Promise<Array>} User assignments
   */
  getAllUserAssignments: async (uid) => {
    try {
      const assignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const snapshot = await assignmentsRef.get();

      const assignments = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          assignments.push({
            id: doc.id,
            ...doc.data()
          });
        }
      });

      return assignments;
    } catch (error) {
      console.error('Error getting all user assignments:', error);
      throw error;
    }
  },

  /**
   * Get user notes (placeholder - implement based on your notes structure)
   * @param {string} uid - User ID
   * @returns {Promise<Array>} User notes
   */
  getUserNotes: async (uid) => {
    try {
      // TODO: Implement based on your notes storage structure
      // For now, returning empty array
      return [];
    } catch (error) {
      console.error('Error getting user notes:', error);
      throw error;
    }
  },

  /**
   * Get assignment by ID
   * @param {string} uid - User ID
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object>} Assignment data
   */
  getAssignmentById: async (uid, assignmentId) => {
    try {
      // Ensure assignmentId is a string and not empty
      const assignmentIdStr = String(assignmentId);
      if (!assignmentIdStr || assignmentIdStr.trim() === '') {
        console.warn('Invalid assignment ID provided:', assignmentId);
        return null;
      }

      const assignmentDoc = await db.collection('users').doc(uid).collection('assignments').doc(assignmentIdStr).get();
      if (!assignmentDoc.exists) {
        return null;
      }
      return {
        id: assignmentDoc.id,
        ...assignmentDoc.data()
      };
    } catch (error) {
      console.error('Error getting assignment by ID:', error);
      throw error;
    }
  },

  /**
   * Get multiple assignments by IDs using batch operation
   * @param {string} uid - User ID
   * @param {Array<string>} assignmentIds - Array of assignment IDs
   * @returns {Promise<Array<Object>>} Array of assignment data (null for non-existent assignments)
   */
  getAssignmentsByIds: async (uid, assignmentIds) => {
    try {
      if (!uid || !Array.isArray(assignmentIds) || assignmentIds.length === 0) {
        console.warn('Invalid parameters for getAssignmentsByIds');
        return [];
      }

      // Filter out invalid assignment IDs
      const validAssignmentIds = assignmentIds
        .map(id => String(id))
        .filter(id => id && id.trim() !== '');

      if (validAssignmentIds.length === 0) {
        console.warn('No valid assignment IDs provided');
        return [];
      }

      console.log(`Batch fetching ${validAssignmentIds.length} assignments for user: ${uid}`);

      // Create document references for batch read
      const assignmentRefs = validAssignmentIds.map(assignmentId =>
        db.collection('users').doc(uid).collection('assignments').doc(assignmentId)
      );

      // Use Firestore batch read operation
      const assignmentSnaps = await db.getAll(...assignmentRefs);

      // Process results maintaining order
      const results = assignmentSnaps.map((assignmentSnap, index) => {
        if (assignmentSnap.exists) {
          return {
            id: assignmentSnap.id,
            ...assignmentSnap.data()
          };
        } else {
          console.warn(`Assignment not found: ${validAssignmentIds[index]}`);
          return null;
        }
      });

      const foundCount = results.filter(assignment => assignment !== null).length;
      console.log(`Batch operation completed: ${foundCount}/${validAssignmentIds.length} assignments found`);

      return results;
    } catch (error) {
      console.error('Error in batch getting assignments:', error);
      throw error;
    }
  },

  /**
   * Get note by ID (placeholder)
   * @param {string} uid - User ID
   * @param {string} noteId - Note ID
   * @returns {Promise<Object>} Note data
   */
  getNoteById: async (uid, noteId) => {
    try {
      // TODO: Implement based on your notes storage structure
      return null;
    } catch (error) {
      console.error('Error getting note by ID:', error);
      throw error;
    }
  },

  /**
   * Save flashcards to Firebase
   * @param {string} uid - User ID
   * @param {Array} flashcards - Flashcards to save
   * @returns {Promise<Object>} Save result
   */
  saveFlashcards: async (uid, flashcards) => {
    try {
      const batch = db.batch();
      const flashcardsRef = db.collection('users').doc(uid).collection('flashcards');

      flashcards.forEach(flashcard => {
        const flashcardData = {
          ...flashcard,
          savedAt: new Date(),
          updatedAt: new Date()
        };

        const docRef = flashcardsRef.doc(flashcard.id);
        batch.set(docRef, flashcardData);
      });

      await batch.commit();

      return { success: true, savedCount: flashcards.length };
    } catch (error) {
      console.error('Error saving flashcards:', error);
      throw error;
    }
  },

  /**
   * Get saved flashcards
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Saved flashcards
   */
  getSavedFlashcards: async (uid) => {
    try {
      const flashcardsRef = db.collection('users').doc(uid).collection('flashcards');
      const snapshot = await flashcardsRef.orderBy('savedAt', 'desc').get();

      const flashcards = [];
      snapshot.forEach(doc => {
        flashcards.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return flashcards;
    } catch (error) {
      console.error('Error getting saved flashcards:', error);
      throw error;
    }
  },

  /**
   * Get flashcards by class
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Array>} Class flashcards
   */
  getFlashcardsByClass: async (uid, classId) => {
    try {
      const flashcardsRef = db.collection('users').doc(uid).collection('flashcards');
      const snapshot = await flashcardsRef.where('courseId', '==', classId).orderBy('savedAt', 'desc').get();

      const flashcards = [];
      snapshot.forEach(doc => {
        flashcards.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return flashcards;
    } catch (error) {
      console.error('Error getting flashcards by class:', error);
      throw error;
    }
  },

  /**
   * Update flashcard
   * @param {string} uid - User ID
   * @param {string} flashcardId - Flashcard ID
   * @param {Object} updates - Updates to apply
   * @returns {Promise<Object>} Update result
   */
  updateFlashcard: async (uid, flashcardId, updates) => {
    try {
      const flashcardRef = db.collection('users').doc(uid).collection('flashcards').doc(flashcardId);

      const updateData = {
        ...updates,
        updatedAt: new Date()
      };

      await flashcardRef.update(updateData);

      return { success: true };
    } catch (error) {
      console.error('Error updating flashcard:', error);
      throw error;
    }
  },

  /**
   * Delete flashcard
   * @param {string} uid - User ID
   * @param {string} flashcardId - Flashcard ID
   * @returns {Promise<Object>} Delete result
   */
  deleteFlashcard: async (uid, flashcardId) => {
    try {
      const flashcardRef = db.collection('users').doc(uid).collection('flashcards').doc(flashcardId);
      await flashcardRef.delete();

      return { success: true };
    } catch (error) {
      console.error('Error deleting flashcard:', error);
      throw error;
    }
  },

  /**
   * Save Google Doc metadata to Firebase
   * @param {string} uid - User ID
   * @param {Object} docMetadata - Document metadata
   * @returns {Promise<Object>} Save result
   */
  saveGoogleDocMetadata: async (uid, docMetadata) => {
    try {
      const docRef = db.collection('users').doc(uid).collection('googleDocs').doc(docMetadata.documentId);

      const docData = {
        ...docMetadata,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await docRef.set(docData);

      console.log('Google Doc metadata saved:', docMetadata.documentId);
      return { success: true };
    } catch (error) {
      console.error('Error saving Google Doc metadata:', error);
      throw error;
    }
  },

  /**
   * Get Google Doc metadata from Firebase
   * @param {string} uid - User ID
   * @param {string} documentId - Document ID
   * @returns {Promise<Object|null>} Document metadata or null if not found
   */
  getGoogleDocMetadata: async (uid, documentId) => {
    try {
      const docRef = db.collection('users').doc(uid).collection('googleDocs').doc(documentId);
      const docSnap = await docRef.get();

      if (docSnap.exists) {
        return docSnap.data();
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting Google Doc metadata:', error);
      throw error;
    }
  },

  /**
   * Get multiple Google Doc metadata using batch operation
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs
   * @returns {Promise<Array<Object>>} Array of document metadata (null for non-existent docs)
   */
  getGoogleDocsMetadata: async (uid, documentIds) => {
    try {
      if (!uid || !Array.isArray(documentIds) || documentIds.length === 0) {
        console.warn('Invalid parameters for getGoogleDocsMetadata');
        return [];
      }

      // Filter out invalid document IDs
      const validDocIds = documentIds
        .map(id => String(id))
        .filter(id => id && id.trim() !== '');

      if (validDocIds.length === 0) {
        console.warn('No valid document IDs provided');
        return [];
      }

      console.log(`Batch fetching metadata for ${validDocIds.length} Google Docs for user: ${uid}`);

      // Create document references for batch read
      const docRefs = validDocIds.map(docId =>
        db.collection('users').doc(uid).collection('googleDocs').doc(docId)
      );

      // Use Firestore batch read operation
      const docSnaps = await db.getAll(...docRefs);

      // Process results maintaining order
      const results = docSnaps.map((docSnap, index) => {
        if (docSnap.exists) {
          return {
            id: docSnap.id,
            ...docSnap.data()
          };
        } else {
          console.warn(`Document metadata not found: ${validDocIds[index]}`);
          return null;
        }
      });

      const foundCount = results.filter(doc => doc !== null).length;
      console.log(`Batch metadata operation completed: ${foundCount}/${validDocIds.length} documents found`);

      return results;
    } catch (error) {
      console.error('Error in batch getting Google Docs metadata:', error);
      throw error;
    }
  },

  /**
   * Get Google Doc by ID
   * @param {string} uid - User ID
   * @param {string} documentId - Document ID
   * @returns {Promise<Object|null>} Document data or null if not found
   */
  getGoogleDocById: async (uid, documentId) => {
    try {
      // Ensure documentId is a string and not empty
      const docIdStr = String(documentId);
      if (!docIdStr || docIdStr.trim() === '') {
        console.warn('Invalid document ID provided:', documentId);
        return null;
      }

      const docRef = db.collection('users').doc(uid).collection('googleDocs').doc(docIdStr);
      const docSnap = await docRef.get();

      if (docSnap.exists) {
        return {
          id: docSnap.id,
          ...docSnap.data()
        };
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting Google Doc by ID:', error);
      throw error;
    }
  },

  /**
   * Get multiple Google Docs by IDs using batch operation
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs
   * @returns {Promise<Array<Object>>} Array of document data (null for non-existent docs)
   */
  getGoogleDocsByIds: async (uid, documentIds) => {
    try {
      if (!uid || !Array.isArray(documentIds) || documentIds.length === 0) {
        console.warn('Invalid parameters for getGoogleDocsByIds');
        return [];
      }

      // Filter out invalid document IDs
      const validDocIds = documentIds
        .map(id => String(id))
        .filter(id => id && id.trim() !== '');

      if (validDocIds.length === 0) {
        console.warn('No valid document IDs provided');
        return [];
      }

      console.log(`Batch fetching ${validDocIds.length} Google Docs for user: ${uid}`);

      // Create document references for batch read
      const docRefs = validDocIds.map(docId =>
        db.collection('users').doc(uid).collection('googleDocs').doc(docId)
      );

      // Use Firestore batch read operation
      const docSnaps = await db.getAll(...docRefs);

      // Process results maintaining order
      const results = docSnaps.map((docSnap, index) => {
        if (docSnap.exists) {
          return {
            id: docSnap.id,
            ...docSnap.data()
          };
        } else {
          console.warn(`Document not found: ${validDocIds[index]}`);
          return null;
        }
      });

      const foundCount = results.filter(doc => doc !== null).length;
      console.log(`Batch operation completed: ${foundCount}/${validDocIds.length} documents found`);

      return results;
    } catch (error) {
      console.error('Error in batch getting Google Docs:', error);
      throw error;
    }
  },

  /**
   * Save study guide to Firebase
   * @param {string} uid - User ID
   * @param {Object} studyGuide - Study guide object
   * @returns {Promise<Object>} Save result
   */
  saveStudyGuide: async (uid, studyGuide) => {
    try {
      const studyGuideRef = db.collection('users').doc(uid).collection('studyGuides').doc(studyGuide.id);

      const studyGuideData = {
        ...studyGuide,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await studyGuideRef.set(studyGuideData);

      console.log('Study guide saved:', studyGuide.id);
      return { success: true, id: studyGuide.id };
    } catch (error) {
      console.error('Error saving study guide:', error);
      throw error;
    }
  },

  /**
   * Get saved study guides from Firebase
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of saved study guides
   */
  getSavedStudyGuides: async (uid) => {
    try {
      const studyGuidesRef = db.collection('users').doc(uid).collection('studyGuides');
      const snapshot = await studyGuidesRef.orderBy('createdAt', 'desc').get();

      const studyGuides = [];
      snapshot.forEach(doc => {
        studyGuides.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return studyGuides;
    } catch (error) {
      console.error('Error getting saved study guides:', error);
      throw error;
    }
  },

  /**
   * Get study guide by ID
   * @param {string} uid - User ID
   * @param {string} studyGuideId - Study guide ID
   * @returns {Promise<Object|null>} Study guide or null if not found
   */
  getStudyGuideById: async (uid, studyGuideId) => {
    try {
      const studyGuideRef = db.collection('users').doc(uid).collection('studyGuides').doc(studyGuideId);
      const studyGuideSnap = await studyGuideRef.get();

      if (studyGuideSnap.exists) {
        return {
          id: studyGuideSnap.id,
          ...studyGuideSnap.data()
        };
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting study guide by ID:', error);
      throw error;
    }
  },

  /**
   * Delete study guide
   * @param {string} uid - User ID
   * @param {string} studyGuideId - Study guide ID
   * @returns {Promise<Object>} Delete result
   */
  deleteStudyGuide: async (uid, studyGuideId) => {
    try {
      const studyGuideRef = db.collection('users').doc(uid).collection('studyGuides').doc(studyGuideId);
      await studyGuideRef.delete();

      console.log('Study guide deleted:', studyGuideId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting study guide:', error);
      throw error;
    }
  },

  /**
   * Save practice quiz to Firebase
   * @param {string} uid - User ID
   * @param {Object} practiceQuiz - Practice quiz data
   * @returns {Promise<Object>} Result of operation
   */
  savePracticeQuiz: async (uid, practiceQuiz) => {
    try {
      const practiceQuizRef = db.collection('users').doc(uid).collection('practiceQuizzes').doc();

      const practiceQuizData = {
        ...practiceQuiz,
        id: practiceQuizRef.id,
        savedAt: new Date().toISOString()
      };

      await practiceQuizRef.set(practiceQuizData);

      console.log('Practice quiz saved:', practiceQuizRef.id);
      return {
        success: true,
        id: practiceQuizRef.id,
        practiceQuiz: practiceQuizData
      };
    } catch (error) {
      console.error('Error saving practice quiz:', error);
      throw error;
    }
  },

  /**
   * Save lesson to Firebase
   * @param {string} uid - User ID
   * @param {Object} lesson - Lesson data
   * @returns {Promise<Object>} Result of operation
   */
  saveLesson: async (uid, lesson) => {
    try {
      const lessonRef = db.collection('users').doc(uid).collection('lessons').doc(lesson.id);

      const lessonData = {
        ...lesson,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await lessonRef.set(lessonData);

      console.log('Lesson saved:', lesson.id);
      return { success: true, id: lesson.id };
    } catch (error) {
      console.error('Error saving lesson:', error);
      throw error;
    }
  },

  /**
   * Get saved lessons from Firebase
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of saved lessons
   */
  getSavedLessons: async (uid) => {
    try {
      const lessonsRef = db.collection('users').doc(uid).collection('lessons');
      const snapshot = await lessonsRef.orderBy('createdAt', 'desc').get();

      const lessons = [];
      snapshot.forEach(doc => {
        lessons.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return lessons;
    } catch (error) {
      console.error('Error getting saved lessons:', error);
      throw error;
    }
  },

  /**
   * Save bibliography to Firebase
   * @param {string} uid - User ID
   * @param {Object} bibliography - Bibliography data
   * @returns {Promise<Object>} Result of operation
   */
  saveBibliography: async (uid, bibliography) => {
    try {
      const bibliographyRef = db.collection('users').doc(uid).collection('bibliographies').doc();

      const bibliographyData = {
        ...bibliography,
        id: bibliographyRef.id,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await bibliographyRef.set(bibliographyData);

      console.log('Bibliography saved:', bibliographyRef.id);
      return { success: true, id: bibliographyRef.id };
    } catch (error) {
      console.error('Error saving bibliography:', error);
      throw error;
    }
  },

  /**
   * Get saved bibliographies from Firebase
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of saved bibliographies
   */
  getSavedBibliographies: async (uid) => {
    try {
      const bibliographiesRef = db.collection('users').doc(uid).collection('bibliographies');
      const snapshot = await bibliographiesRef.orderBy('savedAt', 'desc').get();

      const bibliographies = [];
      snapshot.forEach(doc => {
        bibliographies.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return bibliographies;
    } catch (error) {
      console.error('Error getting saved bibliographies:', error);
      throw error;
    }
  },

  /**
   * Save learning path to Firebase
   * @param {string} uid - User ID
   * @param {Object} learningPath - Learning path data
   * @returns {Promise<Object>} Result of operation
   */
  saveLearningPath: async (uid, learningPath) => {
    try {
      const learningPathRef = db.collection('users').doc(uid).collection('learningPaths').doc(learningPath.id);

      const learningPathData = {
        ...learningPath,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await learningPathRef.set(learningPathData);

      console.log('Learning path saved:', learningPath.id);
      return { success: true, id: learningPath.id };
    } catch (error) {
      console.error('Error saving learning path:', error);
      throw error;
    }
  },

  /**
   * Get saved learning paths from Firebase
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of saved learning paths
   */
  getSavedLearningPaths: async (uid) => {
    try {
      const learningPathsRef = db.collection('users').doc(uid).collection('learningPaths');
      const snapshot = await learningPathsRef.orderBy('createdAt', 'desc').get();

      const learningPaths = [];
      snapshot.forEach(doc => {
        learningPaths.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return learningPaths;
    } catch (error) {
      console.error('Error getting saved learning paths:', error);
      throw error;
    }
  },

  /**
   * Update lesson progress
   * @param {string} uid - User ID
   * @param {string} lessonId - Lesson ID
   * @param {Object} progress - Progress data
   * @returns {Promise<Object>} Result of operation
   */
  updateLessonProgress: async (uid, lessonId, progress) => {
    try {
      const lessonRef = db.collection('users').doc(uid).collection('lessons').doc(lessonId);

      await lessonRef.update({
        progress,
        updatedAt: new Date()
      });

      console.log('Lesson progress updated:', lessonId);
      return { success: true };
    } catch (error) {
      console.error('Error updating lesson progress:', error);
      throw error;
    }
  },

  /**
   * Get saved practice quizzes for a user
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of practice quizzes
   */
  getSavedPracticeQuizzes: async (uid) => {
    try {
      const practiceQuizzesRef = db.collection('users').doc(uid).collection('practiceQuizzes');
      const snapshot = await practiceQuizzesRef.orderBy('createdAt', 'desc').get();

      const practiceQuizzes = [];
      snapshot.forEach(doc => {
        practiceQuizzes.push({
          id: doc.id,
          ...doc.data()
        });
      });

      console.log(`Found ${practiceQuizzes.length} saved practice quizzes for user ${uid}`);
      return practiceQuizzes;
    } catch (error) {
      console.error('Error getting saved practice quizzes:', error);
      throw error;
    }
  },

  /**
   * Delete practice quiz
   * @param {string} uid - User ID
   * @param {string} practiceQuizId - Practice quiz ID
   * @returns {Promise<Object>} Result of operation
   */
  deletePracticeQuiz: async (uid, practiceQuizId) => {
    try {
      const practiceQuizRef = db.collection('users').doc(uid).collection('practiceQuizzes').doc(practiceQuizId);
      await practiceQuizRef.delete();

      console.log('Practice quiz deleted:', practiceQuizId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting practice quiz:', error);
      throw error;
    }
  },

  /**
   * Store analytics results for a user
   * @param {string} uid - User ID
   * @param {Object} analytics - Analytics data
   * @returns {Promise<Object>} Result of operation
   */
  storeAnalytics: async (uid, analytics) => {
    try {
      if (!uid || !analytics) {
        console.warn('Invalid parameters for storeAnalytics');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const analyticsRef = db.collection('users').doc(uid).collection('analytics');

      const analyticsDocument = {
        ...analytics,
        userId: uid,
        createdAt: now,
        updatedAt: now
      };

      // Add the analytics document
      const docRef = await analyticsRef.add(analyticsDocument);

      console.log('Analytics stored successfully with ID:', docRef.id);

      return {
        success: true,
        analyticsId: docRef.id
      };
    } catch (error) {
      console.error('Error storing analytics:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Get the latest analytics for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object|null>} Latest analytics or null
   */
  getLatestAnalytics: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getLatestAnalytics');
        return null;
      }

      const analyticsRef = db.collection('users').doc(uid).collection('analytics');
      const snapshot = await analyticsRef
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get();

      if (snapshot.empty) {
        console.log('No analytics found for user:', uid);
        return null;
      }

      const doc = snapshot.docs[0];
      const analytics = {
        id: doc.id,
        ...doc.data()
      };

      console.log('Latest analytics retrieved for user:', uid);
      return analytics;
    } catch (error) {
      console.error('Error getting latest analytics:', error);
      return null;
    }
  },

  /**
   * Get analytics history for a user
   * @param {string} uid - User ID
   * @param {number} limit - Number of analytics to retrieve
   * @returns {Promise<Array>} Array of analytics
   */
  getAnalyticsHistory: async (uid, limit = 10) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getAnalyticsHistory');
        return [];
      }

      const analyticsRef = db.collection('users').doc(uid).collection('analytics');
      const snapshot = await analyticsRef
        .orderBy('createdAt', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        console.log('No analytics history found for user:', uid);
        return [];
      }

      const history = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${history.length} analytics records for user:`, uid);
      return history;
    } catch (error) {
      console.error('Error getting analytics history:', error);
      return [];
    }
  },

  /**
   * Get course quiz submissions for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Array of quiz submissions
   */
  getCourseQuizSubmissions: async (uid, courseId) => {
    try {
      if (!uid || !courseId) {
        console.warn('Invalid parameters for getCourseQuizSubmissions');
        return [];
      }

      const quizSubmissionsRef = db.collection('users').doc(uid).collection('quiz_submissions');
      const snapshot = await quizSubmissionsRef
        .where('course_id', '==', parseInt(courseId))
        .get();

      if (snapshot.empty) {
        console.log(`No quiz submissions found for course ${courseId}, user: ${uid}`);
        return [];
      }

      const quizSubmissions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${quizSubmissions.length} quiz submissions for course ${courseId}, user: ${uid}`);
      return quizSubmissions;
    } catch (error) {
      console.error('Error getting course quiz submissions:', error);
      return [];
    }
  },

  /**
   * Get course quizzes for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Array of quizzes
   */
  getCourseQuizzes: async (uid, courseId) => {
    try {
      if (!uid || !courseId) {
        console.warn('Invalid parameters for getCourseQuizzes');
        return [];
      }

      const quizzesRef = db.collection('users').doc(uid).collection('quizzes');
      const snapshot = await quizzesRef
        .where('course_id', '==', parseInt(courseId))
        .get();

      if (snapshot.empty) {
        console.log(`No quizzes found for course ${courseId}, user: ${uid}`);
        return [];
      }

      const quizzes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${quizzes.length} quizzes for course ${courseId}, user: ${uid}`);
      return quizzes;
    } catch (error) {
      console.error('Error getting course quizzes:', error);
      return [];
    }
  },

  /**
   * Get course grades for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Array of grades
   */
  getCourseGrades: async (uid, courseId) => {
    try {
      if (!uid || !courseId) {
        console.warn('Invalid parameters for getCourseGrades');
        return [];
      }

      const gradesRef = db.collection('users').doc(uid).collection('grades');
      const snapshot = await gradesRef
        .where('course_id', '==', parseInt(courseId))
        .get();

      if (snapshot.empty) {
        console.log(`No grades found for course ${courseId}, user: ${uid}`);
        return [];
      }

      const grades = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${grades.length} grades for course ${courseId}, user: ${uid}`);
      return grades;
    } catch (error) {
      console.error('Error getting course grades:', error);
      return [];
    }
  },



  /**
   * Get course submissions for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Array of submissions
   */
  getCourseSubmissions: async (uid, courseId) => {
    try {
      if (!uid || !courseId) {
        console.warn('Invalid parameters for getCourseSubmissions');
        return [];
      }

      const submissionsRef = db.collection('users').doc(uid).collection('submissions');
      const snapshot = await submissionsRef
        .where('course_id', '==', parseInt(courseId))
        .get();

      if (snapshot.empty) {
        console.log(`No submissions found for course ${courseId}, user: ${uid}`);
        return [];
      }

      const submissions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${submissions.length} submissions for course ${courseId}, user: ${uid}`);
      return submissions;
    } catch (error) {
      console.error('Error getting course submissions:', error);
      return [];
    }
  },

  /**
   * Get all user Google Docs
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of Google Docs
   */
  getUserGoogleDocs: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getUserGoogleDocs');
        return [];
      }

      const docsRef = db.collection('users').doc(uid).collection('googleDocs');
      const snapshot = await docsRef.get();

      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${docs.length} Google Docs for user: ${uid}`);
      return docs;
    } catch (error) {
      console.error('Error getting user Google Docs:', error);
      return [];
    }
  },

  /**
   * Get mixed document content (Google Docs + Assignments + Lecture Notes) using batch operations
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs (mixed types)
   * @returns {Promise<Array<Object>>} Array of document content objects
   */
  getMixedDocumentContents: async (uid, documentIds) => {
    try {
      if (!uid || !Array.isArray(documentIds) || documentIds.length === 0) {
        console.warn('Invalid parameters for getMixedDocumentContents');
        return [];
      }

      console.log(`🔍 [FirebaseService] Batch fetching mixed document contents for ${documentIds.length} documents (updated)`);
      console.log(`🔍 [FirebaseService] Document IDs to fetch:`, documentIds);

      // Separate Google Doc IDs from Assignment IDs, Material IDs, and Notes IDs
      const googleDocIds = [];
      const numericIds = []; // Could be assignments or materials
      const notesIds = [];

      documentIds.forEach(docId => {
        const docIdStr = String(docId);
        if (docIdStr && docIdStr.trim() !== '') {
          // Check if it's a notes ID (math_notes_ or guided_notes_ prefix)
          if (docIdStr.startsWith('math_notes_') || docIdStr.startsWith('guided_notes_')) {
            notesIds.push(docIdStr);
          }
          // Google Docs typically have string IDs, assignments and materials have numeric IDs
          else if (isNaN(docId)) {
            googleDocIds.push(docIdStr);
          } else {
            numericIds.push(docIdStr);
          }
        }
      });

      console.log(`🔍 [FirebaseService] Categorized IDs:`, {
        googleDocIds: googleDocIds.length,
        numericIds: numericIds.length,
        notesIds: notesIds.length
      });

      // Batch fetch Google Docs, Assignments, Materials, and Notes in parallel
      const [googleDocs, assignments, materials, notes] = await Promise.all([
        googleDocIds.length > 0 ? firebaseService.getGoogleDocsByIds(uid, googleDocIds) : Promise.resolve([]),
        numericIds.length > 0 ? firebaseService.getAssignmentsByIds(uid, numericIds) : Promise.resolve([]),
        numericIds.length > 0 ? firebaseService.getMaterialsByIds(uid, numericIds) : Promise.resolve([]),
        notesIds.length > 0 ? firebaseService.getNotesByIds(uid, notesIds) : Promise.resolve([])
      ]);

      // Create maps for quick lookup
      const googleDocMap = new Map();
      const assignmentMap = new Map();
      const materialMap = new Map();
      const notesMap = new Map();

      googleDocs.forEach((doc, index) => {
        if (doc) {
          googleDocMap.set(googleDocIds[index], doc);
        }
      });

      assignments.forEach((assignment) => {
        if (assignment) {
          assignmentMap.set(assignment.id?.toString(), assignment);
        }
      });

      materials.forEach((material) => {
        if (material) {
          materialMap.set(material.id?.toString(), material);
        }
      });

      notes.forEach((note, index) => {
        if (note) {
          notesMap.set(notesIds[index], note);
        }
      });

      // Build results in original order
      const results = [];
      for (const docId of documentIds) {
        const docIdStr = String(docId);

        if (googleDocMap.has(docIdStr)) {
          const googleDoc = googleDocMap.get(docIdStr);
          const content = googleDoc.content || `Document: ${googleDoc.title}\nType: ${googleDoc.type}\nCourse: ${googleDoc.courseId}`;

          console.log(`🔍 [FirebaseService] Found Google Doc ${docId}:`, {
            title: googleDoc.title,
            hasContent: !!googleDoc.content,
            contentLength: googleDoc.content?.length || 0,
            contentPreview: content.substring(0, 100) + '...'
          });

          results.push({
            id: docId,
            name: googleDoc.title || googleDoc.name || 'Untitled Document',
            content: content,
            type: googleDoc.type || 'note',
            courseId: googleDoc.courseId || googleDoc.course_id,
            courseName: `Course ${googleDoc.courseId || googleDoc.course_id}`,
            source: 'googleDoc'
          });
        } else if (assignmentMap.has(docIdStr)) {
          const assignment = assignmentMap.get(docIdStr);
          const content = `Assignment: ${assignment.name}\nDescription: ${assignment.description || 'No description available'}\nPoints: ${assignment.points_possible || 'N/A'}`;
          results.push({
            id: docId,
            name: assignment.name,
            content: content,
            type: 'assignment',
            courseId: assignment.course_id?.toString(),
            courseName: assignment.course_name || `Course ${assignment.course_id}`,
            source: 'assignment'
          });
        } else if (materialMap.has(docIdStr)) {
          const material = materialMap.get(docIdStr);
          results.push({
            id: docId,
            name: material.name,
            content: material.content, // This was set in getMaterialsByIds
            type: 'material',
            courseId: material.course_id?.toString(),
            courseName: `Course ${material.course_id}`,
            source: 'material'
          });
        } else if (notesMap.has(docIdStr)) {
          const note = notesMap.get(docIdStr);
          results.push({
            id: docId,
            name: note.title || note.topic || 'Untitled Notes',
            content: note.content || `Notes: ${note.title || note.topic}\nType: ${note.type}`,
            type: note.type || 'notes',
            courseId: note.courseId?.toString(),
            courseName: `Course ${note.courseId}`,
            source: 'notes'
          });
        } else {
          console.warn(`Document not found: ${docId}`);
          // Don't add null entries, just skip missing documents
        }
      }

      console.log(`Batch mixed document fetch completed: ${results.length}/${documentIds.length} documents found`);
      return results;
    } catch (error) {
      console.error('Error in batch getting mixed document contents:', error);
      throw error;
    }
  },

  /**
   * Save notes conversation to Firebase
   * @param {string} uid - User ID
   * @param {Object} conversationData - Conversation data
   * @returns {Promise<Object>} Result of operation
   */
  saveNotesConversation: async (uid, conversationData) => {
    try {
      const conversationRef = db.collection('users').doc(uid).collection('notesConversations').doc(conversationData.id);

      const conversationDoc = {
        ...conversationData,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await conversationRef.set(conversationDoc);

      console.log('Notes conversation saved:', conversationData.id);
      return { success: true, id: conversationData.id };
    } catch (error) {
      console.error('Error saving notes conversation:', error);
      throw error;
    }
  },

  /**
   * Update notes conversation in Firebase
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @param {Object} conversationData - Updated conversation data
   * @returns {Promise<Object>} Result of operation
   */
  updateNotesConversation: async (uid, conversationId, conversationData) => {
    try {
      const conversationRef = db.collection('users').doc(uid).collection('notesConversations').doc(conversationId);

      const updatedData = {
        ...conversationData,
        updatedAt: new Date()
      };

      await conversationRef.update(updatedData);

      console.log('Notes conversation updated:', conversationId);
      return { success: true };
    } catch (error) {
      console.error('Error updating notes conversation:', error);
      throw error;
    }
  },

  /**
   * Get notes conversation from Firebase
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object|null>} Conversation data or null
   */
  getNotesConversation: async (uid, conversationId) => {
    try {
      const conversationRef = db.collection('users').doc(uid).collection('notesConversations').doc(conversationId);
      const conversationDoc = await conversationRef.get();

      if (!conversationDoc.exists) {
        return null;
      }

      return {
        id: conversationDoc.id,
        ...conversationDoc.data()
      };
    } catch (error) {
      console.error('Error getting notes conversation:', error);
      throw error;
    }
  },

  /**
   * Get all notes conversations for a user
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of conversations
   */
  getUserNotesConversations: async (uid) => {
    try {
      const conversationsRef = db.collection('users').doc(uid).collection('notesConversations');
      const snapshot = await conversationsRef.orderBy('updatedAt', 'desc').get();

      const conversations = [];
      snapshot.forEach(doc => {
        conversations.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return conversations;
    } catch (error) {
      console.error('Error getting user notes conversations:', error);
      throw error;
    }
  },

  /**
   * Delete notes conversation from Firebase
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteNotesConversation: async (uid, conversationId) => {
    try {
      const conversationRef = db.collection('users').doc(uid).collection('notesConversations').doc(conversationId);
      await conversationRef.delete();

      console.log('Notes conversation deleted:', conversationId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting notes conversation:', error);
      throw error;
    }
  },

  /**
   * Remove Google Drive folder from cache
   * @param {string} uid - User ID
   * @param {string} semester - Semester name
   * @returns {Promise<Object>} Result of operation
   */
  removeGoogleDriveFolder: async (uid, semester) => {
    try {
      await db.collection('users').doc(uid).collection('drive_folders').doc(semester).delete();
      console.log('Removed stale semester folder cache for:', semester);
      return { success: true };
    } catch (error) {
      console.error('Error removing Google Drive folder cache:', error);
      throw error;
    }
  },

  /**
   * Remove class folder from cache
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Result of operation
   */
  removeClassFolder: async (uid, classId) => {
    try {
      await db.collection('users').doc(uid).collection('class_folders').doc(classId).delete();
      console.log('Removed stale class folder cache for class:', classId);
      return { success: true };
    } catch (error) {
      console.error('Error removing class folder cache:', error);
      throw error;
    }
  },

  /**
   * Remove class notes folder from cache
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Result of operation
   */
  removeClassNotesFolder: async (uid, classId) => {
    try {
      await db.collection('users').doc(uid).collection('class_notes_folders').doc(classId).delete();
      console.log('Removed stale notes folder cache for class:', classId);
      return { success: true };
    } catch (error) {
      console.error('Error removing class notes folder cache:', error);
      throw error;
    }
  },

  /**
   * Update lecture job status in Firebase
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {Object} statusUpdate - Status update data
   * @returns {Promise<Object>} Result of operation
   */
  updateLectureJobStatus: async (uid, jobId, statusUpdate) => {
    try {
      const jobRef = db.collection('users').doc(uid).collection('lectureJobs').doc(jobId);

      const jobDoc = {
        ...statusUpdate,
        updatedAt: new Date()
      };

      await jobRef.set(jobDoc, { merge: true });

      console.log(`Lecture job status updated: ${jobId} - ${statusUpdate.stage}`);
      return { success: true, jobId };
    } catch (error) {
      console.error('Error updating lecture job status:', error);
      throw error;
    }
  },

  /**
   * Get lecture job status from Firebase
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Job status data
   */
  getLectureJobStatus: async (uid, jobId) => {
    try {
      const jobRef = db.collection('users').doc(uid).collection('lectureJobs').doc(jobId);
      const jobDoc = await jobRef.get();

      if (!jobDoc.exists) {
        return null;
      }

      return jobDoc.data();
    } catch (error) {
      console.error('Error getting lecture job status:', error);
      throw error;
    }
  },

  /**
   * Get all lecture jobs for a user
   * @param {string} uid - User ID
   * @param {number} limit - Maximum number of jobs to return
   * @returns {Promise<Array>} Array of job data
   */
  getUserLectureJobs: async (uid, limit = 50) => {
    try {
      const jobsRef = db.collection('users').doc(uid).collection('lectureJobs')
        .orderBy('createdAt', 'desc')
        .limit(limit);

      const jobsSnapshot = await jobsRef.get();

      const jobs = [];
      jobsSnapshot.forEach(doc => {
        jobs.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return jobs;
    } catch (error) {
      console.error('Error getting user lecture jobs:', error);
      throw error;
    }
  },

  /**
   * Get a single lecture note by ID
   * @param {string} uid - User ID
   * @param {string} noteId - Lecture note ID
   * @returns {Promise<Object|null>} Lecture note data or null if not found
   */
  getLectureNoteById: async (uid, noteId) => {
    try {
      const noteRef = db.collection('users').doc(uid).collection('lectureNotes').doc(noteId);
      const noteDoc = await noteRef.get();

      if (!noteDoc.exists) {
        return null;
      }

      return {
        id: noteDoc.id,
        ...noteDoc.data()
      };
    } catch (error) {
      console.error('Error getting lecture note by ID:', error);
      return null;
    }
  },

  /**
   * Save lecture notes metadata to Firebase
   * @param {string} uid - User ID
   * @param {Object} lectureNotesData - Lecture notes metadata
   * @returns {Promise<Object>} Result of operation
   */
  saveLectureNotesMetadata: async (uid, lectureNotesData) => {
    try {
      const notesId = lectureNotesData.id || `lecture_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const notesRef = db.collection('users').doc(uid).collection('lectureNotes').doc(notesId);

      // Check if document exists to preserve createdAt
      const existingDoc = await notesRef.get();
      const isNewDocument = !existingDoc.exists;

      const notesDoc = {
        ...lectureNotesData,
        id: notesId,
        updatedAt: new Date()
      };

      // Only set createdAt for new documents
      if (isNewDocument) {
        notesDoc.createdAt = new Date();
      }

      await notesRef.set(notesDoc, { merge: true });

      console.log('Lecture notes metadata saved/merged:', notesId, isNewDocument ? '(new)' : '(updated)');
      return { success: true, id: notesId };
    } catch (error) {
      console.error('Error saving lecture notes metadata:', error);
      throw error;
    }
  },

  /**
   * Get lecture notes for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Optional course ID filter
   * @param {number} limit - Maximum number of notes to return
   * @returns {Promise<Array>} Array of lecture notes metadata
   */
  getUserLectureNotes: async (uid, courseId = null, limit = 50) => {
    try {
      let notesRef = db.collection('users').doc(uid).collection('lectureNotes');

      if (courseId) {
        // When filtering by courseId, we need a composite index for courseId + createdAt
        // If the index doesn't exist, this will throw a FAILED_PRECONDITION error
        notesRef = notesRef.where('courseId', '==', courseId).orderBy('createdAt', 'desc').limit(limit);
      } else {
        // When getting all notes, we can use the simple createdAt index
        notesRef = notesRef.orderBy('createdAt', 'desc').limit(limit);
      }

      const notesSnapshot = await notesRef.get();

      const notes = [];
      notesSnapshot.forEach(doc => {
        notes.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return notes;
    } catch (error) {
      console.error('Error getting user lecture notes:', error);
      throw error;
    }
  },

  /**
   * Store a partial transcript for a lecture recording chunk
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {number} chunkIndex - Index of the chunk (0, 1, 2...)
   * @param {Object} transcriptData - Transcript data (text, duration, language, etc.)
   * @returns {Promise<Object>} Result of operation
   */
  storePartialTranscript: async (uid, jobId, chunkIndex, transcriptData) => {
    try {
      const docRef = db
        .collection('users')
        .doc(uid)
        .collection('lectureJobs')
        .doc(jobId)
        .collection('partialTranscripts')
        .doc(String(chunkIndex));

      await docRef.set({
        chunkIndex,
        ...transcriptData,
        storedAt: new Date().toISOString()
      });

      // Update job document with chunk count (set+merge to create if first chunk)
      const jobRef = db.collection('users').doc(uid).collection('lectureJobs').doc(jobId);
      await jobRef.set({
        receivedChunks: admin.firestore.FieldValue.increment(1),
        lastChunkIndex: chunkIndex,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      console.log(`Partial transcript stored: job ${jobId}, chunk ${chunkIndex}`);
      return { success: true, jobId, chunkIndex };
    } catch (error) {
      console.error('Error storing partial transcript:', error);
      throw error;
    }
  },

  /**
   * Retrieve all partial transcripts for a lecture job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Array>} Array of partial transcript data
   */
  getPartialTranscripts: async (uid, jobId) => {
    try {
      const snapshot = await db
        .collection('users')
        .doc(uid)
        .collection('lectureJobs')
        .doc(jobId)
        .collection('partialTranscripts')
        .orderBy('chunkIndex')
        .get();

      const transcripts = snapshot.docs.map(doc => ({
        chunkIndex: parseInt(doc.id),
        ...doc.data()
      }));

      console.log(`Retrieved ${transcripts.length} partial transcripts for job ${jobId}`);
      return transcripts;
    } catch (error) {
      console.error('Error getting partial transcripts:', error);
      throw error;
    }
  },

  clearTranscriptionText: async (uid, jobId) => {
    try {
      const jobRef = db.collection('users').doc(uid).collection('lectureJobs').doc(jobId);
      await jobRef.update({
        'transcription.text': admin.firestore.FieldValue.delete(),
        'transcription.segments': admin.firestore.FieldValue.delete()
      });
      console.log(`Cleared transcription text for job ${jobId}`);
    } catch (error) {
      console.error('Error clearing transcription text:', error);
    }
  },

  deletePartialTranscripts: async (uid, jobId) => {
    try {
      const snapshot = await db
        .collection('users')
        .doc(uid)
        .collection('lectureJobs')
        .doc(jobId)
        .collection('partialTranscripts')
        .get();

      if (snapshot.empty) return;

      const batch = db.batch();
      snapshot.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();

      console.log(`Deleted ${snapshot.size} partial transcripts for job ${jobId}`);
    } catch (error) {
      console.error('Error deleting partial transcripts:', error);
      // Non-critical — don't throw
    }
  },

  /**
   * Get a specific lecture job document
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Job document data
   */
  getLectureJob: async (uid, jobId) => {
    try {
      const doc = await db
        .collection('users')
        .doc(uid)
        .collection('lectureJobs')
        .doc(jobId)
        .get();

      if (!doc.exists) {
        throw new Error(`Lecture job not found: ${jobId}`);
      }

      return doc.data();
    } catch (error) {
      console.error('Error getting lecture job:', error);
      throw error;
    }
  },

  /**
   * Delete lecture job and associated data
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteLectureJob: async (uid, jobId) => {
    try {
      const jobRef = db.collection('users').doc(uid).collection('lectureJobs').doc(jobId);
      await jobRef.delete();

      console.log('Lecture job deleted:', jobId);
      return { success: true, jobId };
    } catch (error) {
      console.error('Error deleting lecture job:', error);
      throw error;
    }
  },

  /**
   * Delete lecture note from the lectureNotes collection
   * @param {string} uid - User ID
   * @param {string} noteId - Note ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteLectureNote: async (uid, noteId) => {
    try {
      const noteRef = db.collection('users').doc(uid).collection('lectureNotes').doc(noteId);
      const noteDoc = await noteRef.get();

      if (!noteDoc.exists) {
        console.log('Lecture note not found in lectureNotes:', noteId);
        return { success: false, message: 'Note not found' };
      }

      await noteRef.delete();

      console.log('Lecture note deleted:', noteId);
      return { success: true, noteId };
    } catch (error) {
      console.error('Error deleting lecture note:', error);
      throw error;
    }
  },

  /**
   * Get notes by IDs from Firebase
   * @param {string} uid - User ID
   * @param {Array<string>} noteIds - Array of note IDs
   * @returns {Promise<Array<Object>>} Array of notes
   */
  getNotesByIds: async (uid, noteIds) => {
    try {
      if (!uid || !Array.isArray(noteIds) || noteIds.length === 0) {
        console.warn('Invalid parameters for getNotesByIds');
        return [];
      }

      console.log(`Batch fetching ${noteIds.length} notes for user ${uid}`);

      const notesRef = db.collection('users').doc(uid).collection('notes');
      const notes = [];

      // Batch get notes (Firestore allows up to 10 documents per batch)
      const batchSize = 10;
      for (let i = 0; i < noteIds.length; i += batchSize) {
        const batch = noteIds.slice(i, i + batchSize);
        const batchPromises = batch.map(noteId => notesRef.doc(noteId).get());
        const batchResults = await Promise.all(batchPromises);

        batchResults.forEach((doc, index) => {
          if (doc.exists) {
            notes.push({
              id: batch[index],
              ...doc.data()
            });
          } else {
            console.warn(`Note not found: ${batch[index]}`);
            notes.push(null);
          }
        });
      }

      console.log(`Batch notes fetch completed: ${notes.filter(n => n !== null).length}/${noteIds.length} notes found`);
      return notes;
    } catch (error) {
      console.error('Error batch getting notes by IDs:', error);
      throw error;
    }
  },

  /**
   * Save timeline to Firebase
   * @param {string} uid - User ID
   * @param {Object} timeline - Timeline data
   * @returns {Promise<Object>} Save result
   */
  saveTimeline: async (uid, timeline) => {
    try {
      const timelineRef = db.collection('users').doc(uid).collection('timelines').doc(timeline.id);

      const timelineData = {
        ...timeline,
        updatedAt: new Date().toISOString()
      };

      await timelineRef.set(timelineData);

      console.log(`Timeline saved successfully: ${timeline.id} for user ${uid}`);
      return { success: true, timeline: timelineData };
    } catch (error) {
      console.error('Error saving timeline:', error);
      throw error;
    }
  },

  /**
   * Get saved timelines for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Optional course ID to filter by
   * @returns {Promise<Array>} Array of timelines
   */
  getSavedTimelines: async (uid, courseId = null) => {
    try {
      let query = db.collection('users').doc(uid).collection('timelines');

      if (courseId) {
        query = query.where('courseId', '==', courseId);
      }

      const snapshot = await query.orderBy('createdAt', 'desc').get();

      const timelines = [];
      snapshot.forEach(doc => {
        timelines.push({
          id: doc.id,
          ...doc.data()
        });
      });

      console.log(`Retrieved ${timelines.length} timelines for user ${uid}${courseId ? ` (course: ${courseId})` : ''}`);
      return timelines;
    } catch (error) {
      console.error('Error getting saved timelines:', error);
      throw error;
    }
  },

  /**
   * Delete a timeline
   * @param {string} uid - User ID
   * @param {string} timelineId - Timeline ID
   * @returns {Promise<Object>} Delete result
   */
  deleteTimeline: async (uid, timelineId) => {
    try {
      await db.collection('users').doc(uid).collection('timelines').doc(timelineId).delete();

      console.log(`Timeline deleted successfully: ${timelineId} for user ${uid}`);
      return { success: true };
    } catch (error) {
      console.error('Error deleting timeline:', error);
      throw error;
    }
  },

  /**
   * Get uploaded file by ID
   * @param {string} uid - User ID
   * @param {string} fileId - File ID (Google Drive ID)
   * @returns {Promise<Object|null>} File metadata or null if not found
   */
  getUploadedFileById: async (uid, fileId) => {
    try {
      const fileRef = db.collection('users').doc(uid).collection('uploadedFiles').doc(fileId);
      const fileSnap = await fileRef.get();

      if (fileSnap.exists) {
        return {
          id: fileSnap.id,
          ...fileSnap.data()
        };
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting uploaded file by ID:', error);
      throw error;
    }
  },

  /**
   * Get multiple uploaded files by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} fileIds - Array of file IDs
   * @returns {Promise<Array<Object>>} Array of file metadata objects
   */
  getUploadedFilesByIds: async (uid, fileIds) => {
    try {
      if (!uid || !Array.isArray(fileIds) || fileIds.length === 0) {
        console.warn('Invalid parameters for getUploadedFilesByIds');
        return [];
      }

      // Filter out invalid file IDs
      const validFileIds = fileIds
        .map(id => String(id))
        .filter(id => id && id.trim() !== '');

      if (validFileIds.length === 0) {
        console.warn('No valid file IDs provided');
        return [];
      }

      console.log(`Batch fetching ${validFileIds.length} uploaded files for user: ${uid}`);

      // Create file references for batch read
      const fileRefs = validFileIds.map(fileId =>
        db.collection('users').doc(uid).collection('uploadedFiles').doc(fileId)
      );

      // Use Firestore batch read operation
      const fileSnaps = await db.getAll(...fileRefs);

      // Process results maintaining order
      const results = fileSnaps.map((fileSnap, index) => {
        if (fileSnap.exists) {
          return {
            id: validFileIds[index],
            ...fileSnap.data()
          };
        }
        return null;
      }).filter(file => file !== null);

      console.log(`Retrieved ${results.length} out of ${validFileIds.length} uploaded files`);
      return results;
    } catch (error) {
      console.error('Error getting uploaded files by IDs:', error);
      throw error;
    }
  }

};

// Add db and auth to the service for direct access
firebaseService.db = db;
firebaseService.auth = auth;

module.exports = firebaseService;
