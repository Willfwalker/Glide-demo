const canvasService = require('../services/canvasService');
const cacheService = require('../services/cacheService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const { db } = require('../config/firebase');
const formatTime = require('../utils/formatTime');
const { processCourses } = require('../utils/textNormalization');
const { filterCoursesToCurrentAndLastSemester } = require('../utils/semesterFilter');

/**
 * Controller for current courses with database-first approach (Phase 2)
 */
const currentCoursesController = {
  /**
   * Get current courses with database-first approach
   * This endpoint prioritizes database reads for speed, with background Canvas API refresh
   * 
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCurrentCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      const forceRefresh = req.query.forceRefresh === 'true';

      // Get credentials using test-mode-aware helper
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.json({
          status: 'error',
          coursesSource: 'api',
          courses: [],
          timing: { totalTimeMs: 0, totalTimeSec: "0.00", formattedTime: "0s" },
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Add in-memory cache layer with metadata for proper cache status reporting
      const cacheKey = `current_courses_${uid}_${forceRefresh}`;

      const { data: result, cacheInfo } = await cacheService.getCachedOrFetchWithMeta(
        'courses',
        cacheKey,
        async () => {
          return await currentCoursesController._getCurrentCoursesInternal(uid, forceRefresh, credentials);
        },
        600, // 10 minutes TTL - Phase 6 optimization to reduce cache misses
        {
          endpoint: '/api/current-courses',
          method: 'GET',
          userId: uid
        }
      );

      // Add cache source information to the response
      const responseWithCacheInfo = {
        ...result,
        coursesSource: cacheInfo.source,
        timing: cacheInfo.timing
      };

      res.json(responseWithCacheInfo);
    } catch (error) {
      res.json({
        status: 'error',
        coursesSource: 'api',
        courses: [],
        timing: {
          totalTimeMs: 0,
          totalTimeSec: "0.00",
          formattedTime: "0s"
        },
        error: error.message || 'Failed to fetch current courses'
      });
    }
  },

  /**
   * Internal method that contains the original logic
   * Separated to allow caching wrapper
   * @param {string} uid - User ID
   * @param {boolean} forceRefresh - Whether to force refresh
   * @param {Object} credentials - Canvas credentials (passed from route handler for test mode support)
   */
  _getCurrentCoursesInternal: async (uid, forceRefresh, credentials) => {
    const startTime = Date.now();

      // Step 1: Check if we have fresh data in database (skip if forceRefresh is true)
      let isDataFresh = false;
      if (!forceRefresh) {
        isDataFresh = await firebaseService.isCoursesDataFresh(uid);
      }

      if (isDataFresh) {
        // FAST PATH: Serve from database immediately
        const dbCourses = await firebaseService.getCurrentCoursesFromDB(uid);

        if (dbCourses && dbCourses.length > 0) {
          // Process courses to match expected format
          const coursesWithGrades = dbCourses.map(course => {
            // Extract grade information from enrollments or total_scores
            let grade = null;
            let gradeLetter = null;

            if (course.enrollments && course.enrollments.length > 0) {
              const enrollment = course.enrollments.find(e => e.type === 'student');
              if (enrollment) {
                grade = enrollment.computed_current_score !== undefined ?
                  enrollment.computed_current_score : enrollment.computed_final_score;
                gradeLetter = enrollment.computed_current_grade !== undefined ?
                  enrollment.computed_current_grade : enrollment.computed_final_grade;
              }
            }

            return {
              // Include all other course data for compatibility
              ...course,
              id: course.id,
              name: course.name,
              course_code: course.course_code,
              term: course.term,
              grade: grade,
              grade_letter: gradeLetter,
              teachers: course.teachers || [],
            };
          });

          // Apply text normalization to handle Arabic text
          const processedCourses = processCourses(coursesWithGrades);

          const endTime = Date.now();
          const totalTimeMs = endTime - startTime;

          // Trigger background refresh if data is getting stale (within 5 minutes of expiry)
          try {
            const userCoursesRef = db.collection('users').doc(uid).collection('courses');
            const metaDoc = await userCoursesRef.doc('_metadata').get();

            if (metaDoc.exists) {
              const metadata = metaDoc.data();
              if (metadata.fresh_until) {
                const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
                const now = new Date();
                const timeUntilStale = freshUntil.getTime() - now.getTime();
                const fiveMinutes = 5 * 60 * 1000;

                if (timeUntilStale < fiveMinutes) {
                  // Trigger background refresh without waiting
                  currentCoursesController.backgroundRefresh(uid).catch(() => {});
                }
              }
            }
          } catch (error) {
            // Ignore background refresh errors
          }

          return {
            status: 'complete',
            source: 'database',
            courses: processedCourses,
            timing: {
              totalTimeMs,
              totalTimeSec: (totalTimeMs / 1000).toFixed(2),
              formattedTime: formatTime(totalTimeMs)
            }
          };
        }
      }

      // STALE DATA PATH: Try to serve stale data first, then refresh in background
      const staleDbCourses = await firebaseService.getCurrentCoursesFromDB(uid);

      if (staleDbCourses && staleDbCourses.length > 0) {
        
        // Process the stale courses
        const coursesWithGrades = staleDbCourses.map(course => {
          let grade = null;
          let gradeLetter = null;

          if (course.enrollments && course.enrollments.length > 0) {
            const enrollment = course.enrollments.find(e => e.type === 'student');
            if (enrollment) {
              grade = enrollment.computed_current_score !== undefined ?
                enrollment.computed_current_score : enrollment.computed_final_score;
              gradeLetter = enrollment.computed_current_grade !== undefined ?
                enrollment.computed_current_grade : enrollment.computed_final_grade;
            }
          }

          return {
            ...course,
            id: course.id,
            name: course.name,
            course_code: course.course_code,
            term: course.term,
            grade: grade,
            grade_letter: gradeLetter,
            teachers: course.teachers || [],
          };
        });

        const processedCourses = processCourses(coursesWithGrades);
        
        // Start background refresh
        setImmediate(() => {
          currentCoursesController.backgroundRefresh(uid).catch(() => {});
        });
        
        const endTime = Date.now();
        const totalTimeMs = endTime - startTime;
        
        return {
          status: 'complete',
          source: 'database',
          courses: processedCourses,
          refreshing: true,
          timing: {
            totalTimeMs,
            totalTimeSec: (totalTimeMs / 1000).toFixed(2),
            formattedTime: formatTime(totalTimeMs)
          }
        };
      }
      
      // SLOW PATH: No data at all, must fetch from Canvas API
      // Use credentials passed from route handler (supports test mode)

      // Fetch current courses from Canvas with active enrollment filter
      const allCanvasCourses = await canvasService.getCourses({
        includeTerms: true,
        includeTeachers: true,
        includeTotalScores: true,
        enrollmentState: 'active', // Only get courses with active enrollment
        ...credentials
      }, uid);

      // First filter by semester to only get current and last semester courses
      const semesterFilteredCourses = filterCoursesToCurrentAndLastSemester(allCanvasCourses);

      // Filter for current courses with improved logic
      const now = new Date();
      const courses = semesterFilteredCourses.filter(course => {
        // Check if course has started (if start_at is provided)
        if (course.start_at) {
          const startDate = new Date(course.start_at);
          if (startDate > now) {
            // Course hasn't started yet, don't include
            return false;
          }
        }

        // Check if course has ended
        if (course.end_at) {
          const endDate = new Date(course.end_at);
          if (endDate <= now) {
            // Course has ended, don't include
            return false;
          }
        }

        // Check enrollment status if available
        if (course.enrollments && course.enrollments.length > 0) {
          const activeEnrollment = course.enrollments.find(enrollment =>
            enrollment.enrollment_state === 'active' &&
            enrollment.type === 'student'
          );
          if (!activeEnrollment) {
            return false;
          }
        }

        // If we get here, it's a current course
        return true;
      });

      // Process courses for response
      const coursesWithGrades = courses.map(course => {
        // Find enrollment with current grade
        const enrollment = course.enrollments && course.enrollments.find(
          e => e.type === 'student' && (e.computed_current_score || e.computed_final_score)
        );

        // Extract grade information
        const hasGrade = enrollment && (
          enrollment.computed_current_score !== undefined ||
          enrollment.computed_final_score !== undefined
        );

        const grade = hasGrade ?
          (enrollment.computed_current_score !== undefined ?
            enrollment.computed_current_score :
            enrollment.computed_final_score) : null;

        const gradeLetter = hasGrade ?
          (enrollment.computed_current_grade !== undefined ?
            enrollment.computed_current_grade :
            enrollment.computed_final_grade) : null;

        return {
          // Include all other course data for compatibility
          ...course,
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? course.term.name : null,
          grade: grade,
          grade_letter: gradeLetter,
          teachers: course.teachers || [],
        };
      });

      // Apply text normalization to handle Arabic text
      const processedCourses = processCourses(coursesWithGrades);

      // Store data in database for future fast access using new approach
      try {
        if (courses && courses.length > 0) {
          await firebaseService.storeCoursesWithFreshness(uid, courses);
        }
      } catch (error) {
        // Ignore storage errors
      }

      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      return {
        status: 'complete',
        source: 'api',
        courses: processedCourses,
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs)
        }
      };
  },

  /**
   * Background refresh of current courses data
   * This runs asynchronously to keep database fresh
   *
   * @param {string} uid - User ID
   */
  backgroundRefresh: async (uid) => {
    try {
      const credentials = await firebaseService.getCanvasCredentials(uid);
      const allCanvasCourses = await canvasService.getCourses({
        includeTerms: true,
        includeTeachers: true,
        includeTotalScores: true,
        enrollmentState: 'active', // Only get courses with active enrollment
        ...credentials
      }, uid);

      // First filter by semester to only get current and last semester courses
      const semesterFilteredCourses = filterCoursesToCurrentAndLastSemester(allCanvasCourses);

      // Filter for current courses with improved logic
      const now = new Date();
      const courses = semesterFilteredCourses.filter(course => {
        // Check if course has started (if start_at is provided)
        if (course.start_at) {
          const startDate = new Date(course.start_at);
          if (startDate > now) {
            return false;
          }
        }

        // Check if course has ended
        if (course.end_at) {
          const endDate = new Date(course.end_at);
          if (endDate <= now) {
            return false;
          }
        }

        // Check enrollment status if available
        if (course.enrollments && course.enrollments.length > 0) {
          const activeEnrollment = course.enrollments.find(enrollment =>
            enrollment.enrollment_state === 'active' &&
            enrollment.type === 'student'
          );
          if (!activeEnrollment) {
            return false;
          }
        }

        return true;
      });

      if (courses && courses.length > 0) {
        await firebaseService.storeCoursesWithFreshness(uid, courses);
      }
    } catch (error) {
      // Ignore background refresh errors
    }
  },

  /**
   * Debug endpoint to check database state
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  debugDatabaseState: async (req, res) => {
    try {
      const { uid } = req.user;

      const dbCourses = await firebaseService.getCurrentCoursesFromDB(uid);
      const isDataFresh = await firebaseService.isCoursesDataFresh(uid);

      // Get metadata from new approach
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const metaDoc = await userCoursesRef.doc('_metadata').get();
      const metadata = metaDoc.exists ? metaDoc.data() : null;

      res.json({
        uid,
        newApproachMetadata: metadata,
        coursesInDB: dbCourses?.length || 0,
        isDataFresh,
        currentTime: new Date().toISOString()
      });
    } catch (error) {
      res.json({
        error: error.message,
        currentTime: new Date().toISOString()
      });
    }
  }
};

module.exports = currentCoursesController;
