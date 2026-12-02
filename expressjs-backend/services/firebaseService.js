const { db, auth } = require('../config/firebase');
const cacheService = require('./cacheService');

/**
 * Get Canvas credentials - checks for test mode first, then falls back to database
 * This helper should be used by controllers to get credentials in a test-mode-aware way
 * @param {Object} req - Express request object (with user attached by auth middleware)
 * @returns {Promise<Object>} Canvas credentials { canvasUrl, apiKey }
 */
async function getCanvasCredentialsFromRequest(req) {
  // Check if in test mode - credentials come from headers
  if (req.user && req.user.isTestMode) {
    console.log('[Test Mode] Using credentials from request headers');
    return {
      canvasUrl: req.user.testCanvasUrl,
      canvasApiKey: req.user.testApiKey,  // Required by canvasService/canvasAPI
      apiKey: req.user.testApiKey,
      canvas_url: req.user.testCanvasUrl,
      api_key: req.user.testApiKey,
    };
  }

  // Normal mode - get from database
  const credentials = await firebaseService.getCanvasCredentials(req.user.uid);
  const apiKey = credentials.api_key || credentials.apiKey || credentials.canvasApiKey;
  const url = credentials.canvas_url || credentials.canvasUrl;
  return {
    canvasUrl: url,
    canvasApiKey: apiKey,  // Required by canvasService/canvasAPI
    apiKey: apiKey,
    canvas_url: url,
    api_key: apiKey,
  };
}

/**
 * Sanitize data for Firestore by removing undefined values and non-serializable data
 * @param {any} obj - Object to sanitize
 * @returns {any} - Sanitized object safe for Firestore
 */
function sanitizeForFirestore(obj) {
  if (obj === null || obj === undefined) {
    return null;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForFirestore(item)).filter(item => item !== undefined);
  }

  if (typeof obj === 'object') {
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
      const sanitizedValue = sanitizeForFirestore(value);
      if (sanitizedValue !== undefined) {
        sanitized[key] = sanitizedValue;
      }
    }
    return sanitized;
  }

  // Handle primitive types
  if (typeof obj === 'function') {
    return undefined; // Remove functions
  }

  return obj;
}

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

      // Invalidate the credentials cache so the new API key is used immediately
      const cacheKey = `canvas_credentials_${uid}`;
      cacheService.invalidateCache('credentials', cacheKey);
      console.log(`[Canvas Credentials] Cache invalidated for user ${uid}`);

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
    // ===== PHASE 6: CREDENTIALS CACHING - 30 MINUTE TTL =====
    // Cache key specific to user for security
    const cacheKey = `canvas_credentials_${uid}`;

    return await cacheService.getCachedOrFetch(
      'credentials',
      cacheKey,
      async () => {
        // This function only executes on cache miss - eliminates database reads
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
      1800, // 30 minutes TTL - credentials don't change frequently
      {
        endpoint: 'getCanvasCredentials',
        method: 'GET',
        userId: uid
      }
    );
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
   * Store assignments for a user with batch optimization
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
      const BATCH_SIZE = 500; // Firebase batch limit
      const batches = [];
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');

      // Process assignments in batches
      for (let i = 0; i < assignments.length; i += BATCH_SIZE) {
        const batch = db.batch();
        const chunk = assignments.slice(i, Math.min(i + BATCH_SIZE, assignments.length));

        for (const assignment of chunk) {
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
          batch.set(assignmentRef, sanitizeForFirestore(assignmentData), { merge: true });
        }

        batches.push(batch.commit());
      }

      // Execute all batches in parallel
      await Promise.all(batches);
      console.log(`[BATCH WRITE] Stored ${assignments.length} assignments in ${batches.length} batch(es)`);

      return { success: true, assignmentCount: assignments.length, batchCount: batches.length };
    } catch (error) {
      console.error('Error storing assignments:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store assignments with delta updates (only write changed fields)
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} assignments - List of assignments
   * @returns {Promise<Object>} Result of operation
   */
  storeAssignmentsWithDelta: async (uid, courseId, assignments) => {
    try {
      if (!uid || !courseId || !assignments || !Array.isArray(assignments)) {
        console.warn('Invalid parameters for storeAssignmentsWithDelta');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const BATCH_SIZE = 500;
      const batches = [];
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');

      let skipped = 0;
      let updated = 0;

      // Significant fields that trigger an update
      const significantFields = ['due_at', 'points_possible', 'submission', 'workflow_state', 'grade', 'score'];

      // MASSIVE READ OPTIMIZATION: Skip individual reads, just use timestamps
      console.log(`[OPTIMIZED WRITES] Processing ${assignments.length} assignments without individual reads`);

      // Process assignments in batches
      for (let i = 0; i < assignments.length; i += BATCH_SIZE) {
        const batch = db.batch();
        const chunk = assignments.slice(i, Math.min(i + BATCH_SIZE, assignments.length));
        let batchHasUpdates = false;

        for (const assignment of chunk) {
          if (!assignment.id) continue;

          const assignmentRef = userAssignmentsRef.doc(assignment.id.toString());

          // OPTIMIZATION: Skip individual reads, use upsert approach with smart merging
          // Instead of checking if each doc exists, use lastSyncedAt timestamps to determine staleness
          let shouldUpdate = true; // Always update to ensure data freshness

          if (shouldUpdate) {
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

            batch.set(assignmentRef, sanitizeForFirestore(assignmentData), { merge: true });
            updated++;
            batchHasUpdates = true;
          } else {
            skipped++;
          }
        }

        // Only commit batch if there are updates
        if (batchHasUpdates) {
          batches.push(batch.commit());
        }
      }

      // Execute all batches in parallel
      if (batches.length > 0) {
        await Promise.all(batches);
      }

      console.log(`[DELTA UPDATE] Assignments - Updated: ${updated}, Skipped: ${skipped}, Batches: ${batches.length}`);

      return {
        success: true,
        assignmentCount: assignments.length,
        updated,
        skipped,
        batchCount: batches.length
      };
    } catch (error) {
      console.error('Error storing assignments with delta:', error);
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
        batch.set(announcementRef, sanitizeForFirestore(announcementData), { merge: true });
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
   * Store submissions for a user with batch optimization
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
      const BATCH_SIZE = 500; // Firebase batch limit
      const batches = [];
      const userSubmissionsRef = db.collection('users').doc(uid).collection('submissions');

      // Process submissions in batches
      for (let i = 0; i < submissions.length; i += BATCH_SIZE) {
        const batch = db.batch();
        const chunk = submissions.slice(i, Math.min(i + BATCH_SIZE, submissions.length));

        for (const submission of chunk) {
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
            categorized_attachments: submission.categorized_attachments || null,

            // Rubric assessment
            rubric_assessment: submission.rubric_assessment || null,

            // Submission history
            submission_history: submission.submission_history || [],

            // Metadata
            updatedAt: now,
            lastSyncedAt: now,
            dataSource: 'canvas_api'
          };

          // Sanitize data before storing to prevent Firestore serialization errors
          const sanitizedSubmissionData = sanitizeForFirestore(submissionData);

          const submissionRef = userSubmissionsRef.doc(submission.assignment_id.toString());
          batch.set(submissionRef, sanitizedSubmissionData, { merge: true });
        }

        batches.push(batch.commit());
      }

      // Execute all batches in parallel
      await Promise.all(batches);
      console.log(`[BATCH WRITE] Stored ${submissions.length} submissions in ${batches.length} batch(es)`);

      return { success: true, submissionCount: submissions.length, batchCount: batches.length };
    } catch (error) {
      console.error('Error storing submissions:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Store submissions with delta updates (only write changed fields)
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Array} submissions - List of submissions
   * @returns {Promise<Object>} Result of operation
   */
  storeSubmissionsWithDelta: async (uid, courseId, submissions) => {
    try {
      if (!uid || !courseId || !submissions || !Array.isArray(submissions)) {
        console.warn('Invalid parameters for storeSubmissionsWithDelta');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const BATCH_SIZE = 500;
      const batches = [];
      const userSubmissionsRef = db.collection('users').doc(uid).collection('submissions');

      let skipped = 0;
      let updated = 0;

      // Significant fields that trigger an update
      const significantFields = ['grade', 'score', 'submitted_at', 'graded_at', 'workflow_state', 'late', 'missing', 'excused'];

      // Process submissions in batches
      for (let i = 0; i < submissions.length; i += BATCH_SIZE) {
        const batch = db.batch();
        const chunk = submissions.slice(i, Math.min(i + BATCH_SIZE, submissions.length));
        let batchHasUpdates = false;

        for (const submission of chunk) {
          if (!submission.assignment_id) continue;

          const submissionRef = userSubmissionsRef.doc(submission.assignment_id.toString());

          // OPTIMIZATION: Skip individual reads for submissions too
          let shouldUpdate = true; // Always update submissions to ensure freshness

          if (shouldUpdate) {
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

            batch.set(submissionRef, sanitizeForFirestore(submissionData), { merge: true });
            updated++;
            batchHasUpdates = true;
          } else {
            skipped++;
          }
        }

        // Only commit batch if there are updates
        if (batchHasUpdates) {
          batches.push(batch.commit());
        }
      }

      // Execute all batches in parallel
      if (batches.length > 0) {
        await Promise.all(batches);
      }

      console.log(`[DELTA UPDATE] Submissions - Updated: ${updated}, Skipped: ${skipped}, Batches: ${batches.length}`);

      return {
        success: true,
        submissionCount: submissions.length,
        updated,
        skipped,
        batchCount: batches.length
      };
    } catch (error) {
      console.error('Error storing submissions with delta:', error);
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
   * Store user's name, email, and phone number in settings
   * Also updates Firebase Auth displayName to keep them in sync
   * @param {string} uid - User ID
   * @param {string} name - User's name
   * @param {string} email - User's email (optional)
   * @param {string} phoneNumber - User's phone number (optional)
   * @returns {Promise<void>}
   */
  storeUserName: async (uid, name, email = null, phoneNumber = null) => {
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

        // Only update phone number if provided
        if (phoneNumber) {
          updateData['profile.phoneNumber'] = phoneNumber;
        }

        await settingsRef.update(updateData);
      } else {
        await settingsRef.set({
          profile: {
            displayName: name,
            email: email || '',
            phoneNumber: phoneNumber || '',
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
            timezone: 'auto',
            theme: 'light',
            showScrollbar: false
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
   * Store user consent data
   * @param {string} uid - User ID
   * @param {Object} consentData - Consent data object
   * @returns {Promise<void>}
   */
  storeUserConsent: async (uid, consentData) => {
    try {
      const userRef = db.collection('users').doc(uid);

      await userRef.set({
        consent: {
          ...consentData,
          storedAt: new Date()
        }
      }, { merge: true });

      console.log('Consent data stored for user:', uid);
    } catch (error) {
      console.error('Error storing user consent:', error);
      throw error;
    }
  },

  /**
   * Get user consent data
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Consent data
   */
  getUserConsent: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      const userData = userDoc.data();
      return userData.consent || null;
    } catch (error) {
      console.error('Error getting user consent:', error);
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

      console.log('[FIREBASE SERVICE] Storing Google tokens for user:', uid);
      console.log('[FIREBASE SERVICE] Token keys received:', Object.keys(tokens));
      console.log('[FIREBASE SERVICE] Access token exists:', !!tokens.access_token);
      console.log('[FIREBASE SERVICE] Refresh token exists:', !!tokens.refresh_token);
      console.log('[FIREBASE SERVICE] Scope value:', tokens.scope);
      console.log('[FIREBASE SERVICE] Scope includes calendar:', tokens.scope ? tokens.scope.includes('calendar') : false);

      const tokenData = {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        scope: tokens.scope,
        token_type: tokens.token_type,
        expiry_date: tokens.expiry_date,
        created_at: new Date(),
        updated_at: new Date()
      };

      await db.collection('users').doc(uid).set({
        google_tokens: tokenData
      }, { merge: true });

      console.log('[FIREBASE SERVICE] Google tokens stored successfully for user:', uid);
      console.log('[FIREBASE SERVICE] Stored scope:', tokenData.scope);
      return { success: true };
    } catch (error) {
      console.error('[FIREBASE SERVICE] Error storing Google tokens:', error);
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
      console.log('[FIREBASE SERVICE] Retrieving Google tokens for user:', uid);
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        console.log('[FIREBASE SERVICE] User document not found for uid:', uid);
        throw new Error('User not found');
      }

      const userData = userDoc.data();
      console.log('[FIREBASE SERVICE] User data retrieved, checking for google_tokens...');
      console.log('[FIREBASE SERVICE] Has google_tokens field:', !!userData.google_tokens);

      if (!userData.google_tokens) {
        console.log('[FIREBASE SERVICE] No google_tokens found in user document');
        throw new Error('Google tokens not found');
      }

      console.log('[FIREBASE SERVICE] Google tokens found for user:', uid);
      console.log('[FIREBASE SERVICE] Token keys:', Object.keys(userData.google_tokens));
      console.log('[FIREBASE SERVICE] Scope value:', userData.google_tokens.scope);
      console.log('[FIREBASE SERVICE] Scope includes calendar:', userData.google_tokens.scope ? userData.google_tokens.scope.includes('calendar') : false);

      return userData.google_tokens;
    } catch (error) {
      console.error('[FIREBASE SERVICE] Error getting Google tokens:', error);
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
   * Clear Google OAuth tokens for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Result of operation
   */
  clearGoogleTokens: async (uid) => {
    try {
      if (!uid) {
        throw new Error('User ID is required');
      }

      await db.collection('users').doc(uid).update({
        google_tokens: null
      });

      console.log('Google tokens cleared for user:', uid);
      return { success: true };
    } catch (error) {
      console.error('Error clearing Google tokens:', error);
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
        return false;
      }

      const metadata = metaDoc.data();
      if (!metadata.fresh_until) {
        return false;
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      return isFresh;
    } catch (error) {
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

      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const snapshot = await userAnnouncementsRef
        .where('posted_at', '>=', cutoffDate.toISOString())
        .orderBy('posted_at', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        return [];
      }

      const announcements = snapshot.docs.map(doc => {
        const data = doc.data();
        return data;
      });
      return announcements;
    } catch (error) {
      // Fallback to original query without date filter if there's an index issue
      try {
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

        return announcements;
      } catch (fallbackError) {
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
      // Check freshness timestamp stored directly with announcements data
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const metaDoc = await userAnnouncementsRef.doc('_metadata').get();

      if (!metaDoc.exists) {
        return false;
      }

      const metadata = metaDoc.data();

      if (!metadata.fresh_until) {
        return false;
      }

      // If a specific courseId was provided, check if we have data for this course
      if (courseId) {
        const courseIdNum = parseInt(courseId);
        if (isNaN(courseIdNum)) {
          return false;
        }

        // Check if we have any announcements for this course
        const courseAnnouncementsSnapshot = await userAnnouncementsRef
          .where('course_id', '==', courseIdNum)
          .limit(1)
          .get();

        if (courseAnnouncementsSnapshot.empty) {
          return false;
        }
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      return isFresh;
    } catch (error) {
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
        return [];
      }

      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');

      // Get assignments that are due in the future
      const now = new Date();
      const snapshot = await userAssignmentsRef
        .where('due_at', '>', now.toISOString())
        .orderBy('due_at', 'asc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        return [];
      }

      const assignments = snapshot.docs
        .filter(doc => doc.id !== '_metadata') // Exclude metadata document
        .map(doc => {
          const data = doc.data();
          return data;
        });
      return assignments;
    } catch (error) {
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
      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        return null;
      }

      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');

      const snapshot = await userAnnouncementsRef.where('course_id', '==', courseIdNum).get();

      if (snapshot.empty) {
        return null;
      }

      const announcements = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          announcements.push({
            id: doc.id,
            ...doc.data()
          });
        }
      });

      return announcements;
    } catch (error) {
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
      // FAST PATH: Only check metadata document - no expensive queries
      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const metaDoc = await userAssignmentsRef.doc('_metadata').get();

      if (!metaDoc.exists) {
        return false;
      }

      const metadata = metaDoc.data();
      if (!metadata.fresh_until) {
        return false;
      }

      const now = new Date();
      const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
      const isFresh = now < freshUntil;

      return isFresh;
    } catch (error) {
      console.error('Error checking assignments data freshness:', error);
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
      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        return null;
      }

      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const snapshot = await userAssignmentsRef.where('course_id', '==', courseIdNum).get();

      if (snapshot.empty) {
        return null;
      }

      const assignments = [];
      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          assignments.push({
            id: doc.id,
            ...doc.data()
          });
        }
      });

      // Attach course information to assignments
      const assignmentsWithCourseInfo = await firebaseService._attachCourseInfoToAssignments(uid, assignments);
      return assignmentsWithCourseInfo;
    } catch (error) {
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
      if (!uid || !courseId || !Array.isArray(assignments)) {
        return { success: false, error: 'Invalid parameters' };
      }

      if (assignments.length === 0) {
        return { success: false, error: 'No assignments to store' };
      }

      // Parse courseId to ensure it's a number
      const courseIdNum = parseInt(courseId);
      if (isNaN(courseIdNum)) {
        return { success: false, error: 'Invalid courseId format' };
      }

      const userAssignmentsRef = db.collection('users').doc(uid).collection('assignments');
      const batch = db.batch();

      // Store each assignment
      assignments.forEach(assignment => {
        if (!assignment.id) {
          return; // Skip this assignment
        }

        const assignmentRef = userAssignmentsRef.doc(assignment.id.toString());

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

      batch.set(metadataRef, {
        last_updated: new Date(),
        fresh_until: freshUntil,
        total_assignments: assignments.length,
        course_id: courseIdNum // Ensure courseId is stored as a number
      }, { merge: true });

      await batch.commit();

      return { success: true, assignmentCount: assignments.length, freshUntil, courseId: courseIdNum };
    } catch (error) {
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

      return { success: true, courseCount: courses.length, freshUntil };
    } catch (error) {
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

      // Store each announcement
      announcements.forEach(announcement => {
        if (!announcement.id) {
          return; // Skip this announcement
        }

        // Ensure course_id is included in each announcement
        let announcementWithCourseId = { ...announcement, stored_at: now };

        // Extract course_id from context_code if needed
        if (!announcementWithCourseId.course_id && announcementWithCourseId.context_code && announcementWithCourseId.context_code.startsWith('course_')) {
          const courseIdFromContext = parseInt(announcementWithCourseId.context_code.replace('course_', ''));
          if (!isNaN(courseIdFromContext)) {
            announcementWithCourseId.course_id = courseIdFromContext;
          }
        }

        if (announcementWithCourseId.course_id) {
          // Ensure course_id is stored as a number
          announcementWithCourseId.course_id = parseInt(announcementWithCourseId.course_id);
        }

        const announcementRef = userAnnouncementsRef.doc(announcement.id.toString());

        batch.set(announcementRef, announcementWithCourseId);
      });

      // Store/update metadata with freshness timestamp
      const metadataRef = userAnnouncementsRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_announcements: announcements.length
      }, { merge: true });

      await batch.commit();

      return { success: true, announcementCount: announcements.length, freshUntil };
    } catch (error) {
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
      });

      // For assignment docs, check which assignments belong to this course
      if (docType === 'assignment') {
        const filteredDocs = [];
        for (const doc of docs) {
          if (doc.needsCourseCheck && doc.assignmentId) {
            try {
              const assignment = await firebaseService.getAssignmentById(uid, doc.assignmentId);
              if (assignment && assignment.course_id === parseInt(courseId)) {
                delete doc.needsCourseCheck;
                filteredDocs.push(doc);
              }
            } catch (err) {
              console.warn(`Could not find assignment ${doc.assignmentId} for doc ${doc.id}`);
            }
          } else if (!doc.needsCourseCheck) {
            filteredDocs.push(doc);
          }
        }
        return filteredDocs;
      }

      return docs;
    } catch (error) {
      console.error('Error getting course Google Docs:', error);
      // Return empty array instead of throwing to prevent breaking the flow
      return [];
    }
  },

  /**
   * Helper function to attach course information to assignments
   * @param {string} uid - User ID
   * @param {Array} assignments - Array of assignments
   * @returns {Promise<Array>} Assignments with course information attached
   */
  _attachCourseInfoToAssignments: async (uid, assignments) => {
    try {
      if (!assignments || assignments.length === 0) {
        return assignments;
      }

      // Get all courses for the user
      const coursesRef = db.collection('users').doc(uid).collection('courses');
      const coursesSnapshot = await coursesRef.get();

      const coursesMap = {};
      coursesSnapshot.forEach(doc => {
        const courseData = doc.data();
        coursesMap[courseData.id] = courseData;
      });

      // Attach course information to each assignment
      const assignmentsWithCourseInfo = assignments.map(assignment => {
        const course = coursesMap[assignment.course_id];
        if (course) {
          return {
            ...assignment,
            course_name: course.name,
            course_code: course.course_code,
            term: course.term ? course.term.name : null
          };
        }
        return assignment;
      });

      return assignmentsWithCourseInfo;
    } catch (error) {
      console.error('Error attaching course info to assignments:', error);
      // Return original assignments if course info attachment fails
      return assignments;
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

      // Attach course information to assignments
      const assignmentsWithCourseInfo = await firebaseService._attachCourseInfoToAssignments(uid, assignments);
      return assignmentsWithCourseInfo;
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

      // Attach course information to assignments
      const assignmentsWithCourseInfo = await firebaseService._attachCourseInfoToAssignments(uid, assignments);
      return assignmentsWithCourseInfo;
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
   * Save uploaded file metadata to Firebase
   * @param {string} uid - User ID
   * @param {Object} fileMetadata - File metadata
   * @returns {Promise<Object>} Save result
   */
  saveUploadedFileMetadata: async (uid, fileMetadata) => {
    try {
      const fileRef = db.collection('users').doc(uid).collection('uploadedFiles').doc(fileMetadata.fileId);

      const fileData = {
        ...fileMetadata,
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await fileRef.set(fileData);

      console.log('Uploaded file metadata saved:', fileMetadata.fileId);
      return { success: true };
    } catch (error) {
      console.error('Error saving uploaded file metadata:', error);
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
   * Get Google Doc drafts for a specific assignment
   * @param {string} uid - User ID
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Array>} Array of draft documents
   */
  getAssignmentDrafts: async (uid, assignmentId) => {
    try {
      console.log(`Fetching drafts for user ${uid}, assignment ${assignmentId}`);

      const docsRef = db.collection('users').doc(uid).collection('googleDocs');
      const query = docsRef.where('assignmentId', '==', assignmentId);

      const querySnapshot = await query.get();

      if (querySnapshot.empty) {
        console.log(`No drafts found for assignment ${assignmentId}`);
        return [];
      }

      const drafts = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        drafts.push({
          id: doc.id,
          documentId: data.documentId,
          title: data.title,
          documentUrl: data.documentUrl,
          type: data.type,
          format: data.format,
          assignmentId: data.assignmentId,
          createdAt: data.createdAt,
          savedAt: data.savedAt,
          updatedAt: data.updatedAt
        });
      });

      // Sort by creation date (newest first)
      drafts.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.savedAt);
        const dateB = new Date(b.createdAt || b.savedAt);
        return dateB.getTime() - dateA.getTime();
      });

      console.log(`Found ${drafts.length} drafts for assignment ${assignmentId}`);
      return drafts;
    } catch (error) {
      console.error('Error getting assignment drafts:', error);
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
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await timelineRef.set(timelineData);

      console.log('Timeline saved:', timeline.id);
      return { success: true, id: timeline.id };
    } catch (error) {
      console.error('Error saving timeline:', error);
      throw error;
    }
  },

  /**
   * Get saved timelines from Firebase
   * @param {string} uid - User ID
   * @param {string} courseId - Optional course ID to filter by
   * @returns {Promise<Array>} Array of saved timelines
   */
  getSavedTimelines: async (uid, courseId = null) => {
    try {
      let timelinesRef = db.collection('users').doc(uid).collection('timelines');

      if (courseId) {
        timelinesRef = timelinesRef.where('courseId', '==', courseId);
      }

      const snapshot = await timelinesRef.orderBy('createdAt', 'desc').get();

      const timelines = [];
      snapshot.forEach(doc => {
        timelines.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return timelines;
    } catch (error) {
      console.error('Error getting saved timelines:', error);
      throw error;
    }
  },

  /**
   * Delete timeline from Firebase
   * @param {string} uid - User ID
   * @param {string} timelineId - Timeline ID
   * @returns {Promise<Object>} Delete result
   */
  deleteTimeline: async (uid, timelineId) => {
    try {
      const timelineRef = db.collection('users').doc(uid).collection('timelines').doc(timelineId);
      await timelineRef.delete();

      console.log('Timeline deleted:', timelineId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting timeline:', error);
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
   * Save math notes content to Firebase for study tools
   * @param {string} uid - User ID
   * @param {Object} mathNotesData - Math notes data
   * @returns {Promise<Object>} Result of operation
   */
  saveMathNotesContent: async (uid, mathNotesData) => {
    try {
      const notesRef = db.collection('users').doc(uid).collection('notes').doc(mathNotesData.id);

      // Extract text content from blocks for study tools
      const textContent = mathNotesData.blocks
        .filter(block => block.content && block.content.trim())
        .map(block => {
          // Handle different block types
          if (block.type === 'text') {
            return block.content;
          } else if (block.type === 'math') {
            return `Math: ${block.content}`;
          } else if (block.type === 'definition') {
            return `Definition: ${block.content}`;
          } else if (block.type === 'theorem') {
            return `Theorem: ${block.content}`;
          } else if (block.type === 'example') {
            return `Example: ${block.content}`;
          } else if (block.type === 'problem') {
            return `Problem: ${block.content}`;
          } else {
            return block.content;
          }
        })
        .join('\n\n');

      const notesDoc = {
        ...mathNotesData,
        content: textContent, // Extracted text for study tools
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await notesRef.set(notesDoc);

      console.log('Math notes content saved for study tools:', mathNotesData.id);
      return { success: true, id: mathNotesData.id };
    } catch (error) {
      console.error('Error saving math notes content:', error);
      throw error;
    }
  },

  /**
   * Save guided notes content to Firebase for study tools
   * @param {string} uid - User ID
   * @param {Object} guidedNotesData - Guided notes data
   * @returns {Promise<Object>} Result of operation
   */
  saveGuidedNotesContent: async (uid, guidedNotesData) => {
    try {
      const notesRef = db.collection('users').doc(uid).collection('notes').doc(guidedNotesData.id);

      // Extract text content from blocks for study tools
      const textContent = guidedNotesData.blocks
        .filter(block => block.content && block.content.trim())
        .map(block => {
          // Handle different block types
          if (block.type === 'text') {
            return block.content;
          } else if (block.type === 'heading') {
            return `# ${block.content}`;
          } else if (block.type === 'bullet') {
            return `• ${block.content}`;
          } else if (block.type === 'numbered') {
            return `1. ${block.content}`;
          } else if (block.type === 'definition') {
            return `Definition: ${block.content}`;
          } else if (block.type === 'example') {
            return `Example: ${block.content}`;
          } else if (block.type === 'question') {
            return `Question: ${block.content}`;
          } else {
            return block.content;
          }
        })
        .join('\n\n');

      const notesDoc = {
        ...guidedNotesData,
        content: textContent, // Extracted text for study tools
        savedAt: new Date(),
        updatedAt: new Date()
      };

      await notesRef.set(notesDoc);

      console.log('Guided notes content saved for study tools:', guidedNotesData.id);
      return { success: true, id: guidedNotesData.id };
    } catch (error) {
      console.error('Error saving guided notes content:', error);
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
   * Store user setup completion status
   * @param {string} uid - User ID
   * @param {Object} setupStatus - Setup status data
   * @returns {Promise<void>}
   */
  storeUserSetupStatus: async (uid, setupStatus) => {
    try {
      const userRef = db.collection('users').doc(uid);
      await userRef.update({
        setupStatus: {
          ...setupStatus,
          updatedAt: new Date()
        }
      });
    } catch (error) {
      console.error('Error storing user setup status:', error);
      throw error;
    }
  },

  /**
   * Get user setup completion status
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Setup status
   */
  getUserSetupStatus: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return { completed: false };
      }

      const userData = userDoc.data();
      return userData.setupStatus || { completed: false };
    } catch (error) {
      console.error('Error getting user setup status:', error);
      throw error;
    }
  }

};

// Add db and auth to the service for direct access
firebaseService.db = db;
firebaseService.auth = auth;

module.exports = firebaseService;

// Export the test-mode-aware helper separately for easy importing
module.exports.getCanvasCredentialsFromRequest = getCanvasCredentialsFromRequest;
