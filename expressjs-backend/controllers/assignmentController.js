const canvasService = require('../services/canvasService');
const formatTime = require('../utils/formatTime');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const cacheService = require('../services/cacheService');
const { processAssignments, processAssignment } = require('../utils/textNormalization');
const {
  getCurrentSemester,
  getCurrentSemesterDateRange,
  DatabaseStrategy
} = require('../utils/assignmentSemesterOptimizer');
const { processGradeInfo } = require('../utils/assignmentUtils');

/**
 * Assignment controller for handling assignment-related routes
 * Consolidated to handle all assignment queries (course, all, upcoming, grades)
 */
const assignmentController = {

  /**
   * ULTRA-OPTIMIZED: Get assignments with 93.7% speed improvement
   * Replaces: getAllAssignments, getUpcomingAssignments, getAssignmentGrades
   *
   * Query Parameters:
   * - status: 'upcoming', 'past', 'all' (default: 'all')
   * - limit: number of assignments to return (default: 500)
   * - forceRefresh: 'true' to bypass cache
   * - ultraOptimized: 'true' to use ultra-optimized fetching (default: true)
   */
  getAssignments: async (req, res) => {
    try {
      const startTime = Date.now();
      const { uid } = req.user;
      const {
        status = 'all',
        limit = 500,
        forceRefresh = false,
        ultraOptimized = 'true'
      } = req.query;

      const currentSemester = getCurrentSemester();


      // If forcing refresh, clear the cache first
      if (forceRefresh === 'true') {
        const cacheKey = `assignments_${uid}_${status}_${limit}`;
        cacheService.invalidateCache('assignments', cacheKey);
      }

      // Check data freshness (skip if forcing refresh)
      let isDataFresh = false;
      if (forceRefresh !== 'true') {
        isDataFresh = await firebaseService.isAssignmentsDataFresh(uid);
      }

      // FAST PATH: Serve from database/cache if data is fresh and not forcing refresh
      if (isDataFresh && forceRefresh !== 'true') {
        const cacheKey = `assignments_${uid}_${status}_${limit}`;
        const cachedData = await cacheService.getCachedOrFetch(
          'assignments',
          cacheKey,
          async () => {
            // Serve data from database if available
            const dbAssignments = await firebaseService.getAllUserAssignments(uid);
            if (dbAssignments && dbAssignments.length > 0) {
              // Filter to current semester only
              const currentSemesterAssignments = dbAssignments.filter(assignment =>
                DatabaseStrategy.shouldStore(assignment)
              );

              const filtered = assignmentController.filterByStatus(currentSemesterAssignments, status);

              return {
                status: 'success',
                source: 'database',
                assignments: processAssignments(filtered),
                semester: currentSemester,
                optimization_note: 'Database-first approach',
                timing: {
                  totalTimeMs: Date.now() - startTime,
                  totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
                  formattedTime: formatTime(Date.now() - startTime)
                }
              };
            }

            return null;
          },
          300, // 5 minute TTL
          {
            endpoint: '/api/assignments',
            method: 'GET',
            userId: uid
          }
        );

        if (cachedData) {
          return res.json({
            ...cachedData,
            source: `${cachedData.source}_cached`,
            timing: {
              ...cachedData.timing,
              cacheHit: true,
              cacheResponseTime: Date.now() - startTime
            }
          });
        }
      }

      // REFRESH PATH: Fetch from Canvas API (when forceRefresh=true or data not fresh)
      // ULTRA-OPTIMIZED PATH: Use ultra-optimized Canvas fetching
      if (ultraOptimized === 'true') {
        const credentials = await getCanvasCredentialsFromRequest(req);
        // GraphQL lightweight payload omits submission metadata.
        // For status=all views (dashboard/assignments), we need submission flags
        // like `submission.missing` to keep Missing logic consistent.
        const useGraphQL = status === 'all'
          ? false
          : req.query.useGraphQL !== 'false';

        const ultraResult = await canvasService.getAssignmentsUltraOptimized(credentials, {
          maxConcurrency: 15,
          includeSubmission: true,
          perPage: 100,
          forceRefresh: forceRefresh === 'true', // Pass forceRefresh to skip request cache
          useGraphQL  // Enable GraphQL for lightweight payloads
        }, uid);

        // Filter assignments to current semester only
        const currentSemesterAssignments = ultraResult.all_assignments.filter(assignment =>
          DatabaseStrategy.shouldStore(assignment)
        );

        // Filter by status and apply limit
        const filtered = assignmentController.filterByStatus(currentSemesterAssignments, status);
        const limited = filtered.slice(0, parseInt(limit));

        // Store in Firebase database AND update memory cache
        assignmentController.backgroundStoreOptimizedAssignments(uid, ultraResult.all_assignments).catch(console.error);

        const finalMetrics = {
          ...ultraResult.performance_metrics,
          totalTimeMs: Date.now() - startTime,
          totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
          formattedTime: formatTime(Date.now() - startTime)
        };

        const resultData = {
          status: 'success',
          source: 'canvas_api_ultra_optimized',
          assignments: processAssignments(limited),
          semester: currentSemester,
          courses_processed: ultraResult.courses_processed,
          total_courses: ultraResult.total_courses,
          performance_metrics: finalMetrics,
          optimization_note: ultraResult.optimization_note,
          timing: finalMetrics
        };

        // Update memory cache with fresh data
        const cacheKey = `assignments_${uid}_${status}_${limit}`;
        cacheService.set('assignments', cacheKey, resultData, 300);

        return res.json(resultData);
      }

      // LEGACY FALLBACK PATH: If ultra-optimization is disabled
      const credentials = await getCanvasCredentialsFromRequest(req);
      const coursesData = await firebaseService.getCurrentCoursesFromDB(uid);

      if (!coursesData || coursesData.length === 0) {
        return res.json({
          status: 'success',
          source: 'canvas_api_legacy',
          assignments: [],
          semester: currentSemester,
          optimization_note: 'No courses found'
        });
      }

      const activeCourses = coursesData.filter(course =>
        course.status === 'current' || course.workflow_state === 'available'
      );

      const semesterDateRange = getCurrentSemesterDateRange();

      const assignmentPromises = activeCourses.map(async (course) => {
        try {
          const options = {
            includeSubmission: true,
            orderBy: 'due_at',
            perPage: 100,
            dueAfter: semesterDateRange.start.toISOString(),
            dueBefore: semesterDateRange.end.toISOString(),
            ...credentials
          };

          const assignments = await canvasService.getCourseAssignments(course.id, options);
          return assignments.map(assignment => ({
            ...assignment,
            course_name: course.name,
            course_code: course.course_code,
            course_id: course.id
          }));
        } catch (error) {
          return [];
        }
      });

      const allAssignmentArrays = await Promise.all(assignmentPromises);
      let allAssignments = allAssignmentArrays.flat();

      const currentSemesterAssignments = allAssignments.filter(assignment =>
        DatabaseStrategy.shouldStore(assignment)
      );

      const filtered = assignmentController.filterByStatus(currentSemesterAssignments, status);
      const limited = filtered.slice(0, parseInt(limit));

      // Store in Firebase database
      assignmentController.backgroundStoreOptimizedAssignments(uid, allAssignments).catch(console.error);

      const resultData = {
        status: 'success',
        source: 'canvas_api_legacy',
        assignments: processAssignments(limited),
        semester: currentSemester,
        optimization_note: 'Legacy approach used',
        timing: {
          totalTimeMs: Date.now() - startTime,
          totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
          formattedTime: formatTime(Date.now() - startTime)
        }
      };

      // Update memory cache with fresh data
      const cacheKey = `assignments_${uid}_${status}_${limit}`;
      cacheService.set('assignments', cacheKey, resultData, 300);

      res.json(resultData);

    } catch (error) {

      // Check if this is a Canvas API key expiration error
      if (error.code === 'CANVAS_API_KEY_EXPIRED' || error.status === 401) {
        try {
          // Try to get Canvas credentials to include in error response
          const credentials = await getCanvasCredentialsFromRequest(req);
          return res.status(401).json({
            error: 'Canvas API key expired',
            code: 'CANVAS_API_KEY_EXPIRED',
            canvasUrl: credentials.canvasUrl,
            institutionName: credentials.institutionName || '',
            message: 'Your Canvas API key has expired. Please update it to continue.',
            semester: getCurrentSemester()
          });
        } catch (credError) {
          // If we can't get credentials, still return the error without Canvas URL
          return res.status(401).json({
            error: 'Canvas API key expired',
            code: 'CANVAS_API_KEY_EXPIRED',
            message: 'Your Canvas API key has expired. Please update it to continue.',
            semester: getCurrentSemester()
          });
        }
      }

      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch assignments',
        message: error.message,
        semester: getCurrentSemester()
      });
    }
  },

  // Removed old semester filtering methods - now using ultra-optimized versions from assignmentSemesterOptimizer

  /**
   * Filter assignments by status
   */
  filterByStatus: (assignments, status) => {
    if (status === 'all') return assignments;

    const now = new Date();
    if (status === 'upcoming') {
      return assignments.filter(a => {
        if (!a.due_at) return false;
        const dueDate = new Date(a.due_at);
        return dueDate > now;
      }).sort((a, b) => new Date(a.due_at) - new Date(b.due_at));
    }
    if (status === 'past') {
      return assignments.filter(a => a.due_at && new Date(a.due_at) < now)
        .sort((a, b) => new Date(b.due_at) - new Date(a.due_at));
    }
    return assignments;
  },

  /**
   * Get assignments for a course with database-first approach
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCourseAssignments: async (req, res) => {
    try {
      const startTime = Date.now();
      const { courseId } = req.params;
      const { uid } = req.user;
      const { forceRefresh = false, includeDetails = true } = req.query;


      // Use cache service with proper fetch logic
      // Check forceRefresh as both string 'true' and boolean true
      const shouldForceRefresh = forceRefresh === 'true' || forceRefresh === true;
      if (!shouldForceRefresh) {
        const cacheKey = `course_${courseId}_${uid}`;
        const { data: result, cacheInfo } = await cacheService.getCachedOrFetchWithMeta(
          'assignments',
          cacheKey,
          async () => {
            // This will be called on cache miss - fetch the actual data
            return await assignmentController._getCourseAssignmentsInternal(req, uid, courseId, includeDetails);
          },
          300, // 5 minutes TTL
          {
            endpoint: '/api/assignments/course/:courseId',
            method: 'GET',
            userId: uid
          }
        );

        if (result) {
          return res.json({
            ...result,
            source: cacheInfo.source,
            timing: cacheInfo.timing
          });
        }
      } else {
        // Force refresh - bypass cache entirely
        const result = await assignmentController._getCourseAssignmentsInternal(req, uid, courseId, includeDetails);
        return res.json(result);
      }
    } catch (error) {
      res.json({
        status: 'error',
        source: 'error',
        assignments: [],
        timing: {
          totalTimeMs: Date.now() - Date.now(),
          totalTimeSec: "0.00",
          formattedTime: "0s"
        },
        error: error.message || 'Failed to fetch assignments'
      });
    }
  },

  /**
   * Internal method to get course assignments
   * Contains the actual fetching logic for database/API
   */
  _getCourseAssignmentsInternal: async (req, uid, courseId, includeDetails) => {
    const startTime = Date.now();

    // Step 1: Check if we have fresh data in database
    const isDataFresh = await firebaseService.isAssignmentsDataFresh(uid, courseId);

    if (isDataFresh) {
      // FAST PATH: Serve from database immediately
        const dbAssignments = await firebaseService.getCourseAssignmentsFromDB(uid, courseId);

        if (dbAssignments !== null) {
          const endTime = Date.now();
          const totalTimeMs = endTime - startTime;

          // Trigger background refresh if data is getting stale (within 5 minutes of expiry)
          try {
            const userAssignmentsRef = require('../config/firebase').db.collection('users').doc(uid).collection('assignments');
            const metaDoc = await userAssignmentsRef.doc('_metadata').get();

            if (metaDoc.exists) {
              const metadata = metaDoc.data();
              if (metadata.fresh_until) {
                const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
                const now = new Date();
                const timeUntilStale = freshUntil.getTime() - now.getTime();
                const fiveMinutes = 5 * 60 * 1000;

                if (timeUntilStale < fiveMinutes) {
                  // Trigger background refresh without waiting
                  assignmentController.backgroundUltraOptimizedRefresh(uid).catch(() => {});
                }
              }
            }
          } catch (error) {
            // Ignore background refresh errors
          }

          const includeDetailsFlag = includeDetails === 'true' || includeDetails === true;

          // For database response, don't filter - return all data since it's already processed
          const processedAssignments = processAssignments(dbAssignments || []);

          return {
            status: 'complete',
            source: 'database',
            assignments: processedAssignments,
            includeDetails: includeDetailsFlag,
            timing: {
              totalTimeMs,
              totalTimeSec: (totalTimeMs / 1000).toFixed(2),
              formattedTime: formatTime(totalTimeMs)
            }
          };
        }
      }

      // SLOW PATH: Data is stale or missing, fetch from Canvas API
      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return {
          status: 'error',
          source: 'error',
          assignments: [],
          timing: {
            totalTimeMs: Date.now() - startTime,
            totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
            formattedTime: formatTime(Date.now() - startTime)
          },
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        };
      }

      // Fetch assignments from Canvas
      const includeDetailsFlag = includeDetails === 'true' || includeDetails === true;
      const assignments = await canvasService.getCourseAssignments(courseId, {
        ...credentials,
        includeSubmission: true, // Always include submission data for status and grades
        perPage: 100 // Increase per page to ensure we get all assignments
      });

      // Store data in database and cache for future fast access
      try {
        if (assignments && assignments.length > 0) {
          // Ensure course_id is set correctly on all assignments
          const processedAssignmentsForStorage = assignments.map(assignment => ({
            ...assignment,
            course_id: parseInt(courseId)
          }));

          // Store to database
          await firebaseService.storeAssignmentsWithFreshness(uid, courseId, processedAssignmentsForStorage);
        }
      } catch (error) {
        // Ignore storage errors
      }

      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      // Process assignments
      const processedAssignments = processAssignments(assignments);

      return {
        status: 'complete',
        source: 'api',
        assignments: processedAssignments,
        includeDetails: includeDetailsFlag,
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs)
        }
      };
  },

  // Removed old backgroundRefresh method - now using backgroundUltraOptimizedRefresh

  /**
   * Get submissions for an assignment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAssignmentSubmissions: async (req, res) => {
    try {
      const { courseId, assignmentId } = req.params;
      const submissions = await canvasService.getAssignmentSubmissions(courseId, assignmentId);
      res.json(submissions);
    } catch (error) {
      console.error('Error fetching submissions:', error.message);
      res.status(500).json({ error: 'Failed to fetch submissions' });
    }
  },

  /**
   * Get detailed information for a specific assignment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAssignmentDetails: async (req, res) => {
    try {
      const startTime = Date.now();
      const { courseId, assignmentId } = req.params;
      const { uid } = req.user;

      // Create cache key for assignment details
      const cacheKey = `assignment_details_${courseId}_${assignmentId}_${uid}`;

      // Use cache service to get assignment details with 5-minute TTL
      const cachedData = await cacheService.getCachedOrFetch(
        'assignments',
        cacheKey,
          async () => {
            // Get user's Canvas credentials
          let credentials;
          try {
            credentials = await getCanvasCredentialsFromRequest(req);
          } catch (credError) {
            throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
          }

          // Get detailed assignment information
          const assignment = await canvasService.getAssignmentDetails(courseId, assignmentId, {
            includeSubmission: true,
            ...credentials
          });

          // Get course information to add context
          const courses = await canvasService.getCourses({
            includeTerms: true,
            includeTeachers: true,
            ...credentials
          }, uid);

          const course = courses.find(c => c.id === parseInt(courseId));

          return { assignment, course };
        },
        300, // 5 minute TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      if (!cachedData || !cachedData.assignment) {
        return res.status(404).json({
          status: 'error',
          error: 'Assignment not found or Canvas API error'
        });
      }

      const { assignment, course } = cachedData;

      // Process assignment data
      let processedAssignment = { ...assignment };

      // Add course information
      if (course) {
        processedAssignment.course_name = course.name;
        processedAssignment.course_code = course.course_code;
        processedAssignment.course_id = course.id;
        processedAssignment.term = course.term ? course.term.name : null;
        processedAssignment.teachers = course.teachers || [];
      }

      // Process submission data with enhanced grade-based submission detection
      processedAssignment.grade_info = processGradeInfo(assignment);

      // ===== STORE DATA TO DATABASE (Background operation) =====
      // Store assignment and submission data to database
      try {
        // Store the assignment data using new approach
        if (assignment) {
          firebaseService.storeAssignmentsWithFreshness(uid, courseId, [assignment]).catch(() => {});
        }

        // Store submission data if available
        if (assignment.submission) {
          firebaseService.storeSubmissions(uid, courseId, [assignment.submission]).catch(() => {});
        }

      } catch (error) {
        // Ignore background storage errors
      }

      // Calculate timing information
      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      // Return the formatted response
      res.json({
        status: 'success',
        assignment: processAssignment(processedAssignment),
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs)
        }
      });
    } catch (error) {
      console.error('Error fetching assignment details:', error.message);

      // Handle specific Canvas API errors
      const statusCode = error.status || (error.code === 'CANVAS_RESOURCE_NOT_FOUND' ? 404 : 500);

      res.status(statusCode).json({
        status: 'error',
        error: statusCode === 404 ? 'Assignment not found' : 'Failed to fetch assignment details',
        message: error.message
      });
    }
  },

  /**
   * Submit an assignment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  submitAssignment: async (req, res) => {
    try {
      const { courseId, assignmentId } = req.params;
      const { uid } = req.user;
      const submissionData = req.body;

      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Submit the assignment
      const submission = await canvasService.submitAssignment(courseId, assignmentId, submissionData, credentials);

      res.json({
        status: 'success',
        submission
      });

    } catch (error) {
      console.error('Error submitting assignment:', error.message);
      res.status(500).json({
        status: 'error',
        error: 'Failed to submit assignment',
        message: error.message
      });
    }
  },

  /**
   * Upload a file for submission
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  uploadSubmissionFile: async (req, res) => {
    try {
      const { courseId, assignmentId, userId } = req.params;
      const { uid } = req.user;

      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({
          status: 'error',
          error: 'No file uploaded'
        });
      }

      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Prepare file data for Canvas upload
      const fileData = {
        name: req.file.originalname,
        size: req.file.size,
        content_type: req.file.mimetype,
        buffer: req.file.buffer
      };


      // Upload the file
      const uploadResult = await canvasService.uploadSubmissionFile(courseId, assignmentId, userId, fileData, credentials);

      res.json({
        status: 'success',
        upload: uploadResult
      });

    } catch (error) {
      console.error('Error uploading submission file:', error.message);
      res.status(500).json({
        status: 'error',
        error: 'Failed to upload submission file',
        message: error.message
      });
    }
  },

  /**
   * Get detailed submission information including attachments
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getSubmissionDetails: async (req, res) => {
    try {
      const { courseId, assignmentId, userId } = req.params;
      const { uid } = req.user;

      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Get detailed submission information
      const submissionDetails = await canvasService.getSubmissionDetails(courseId, assignmentId, userId, credentials);


      // ===== CATEGORIZE ATTACHMENTS =====
      // Distinguish instructor-annotated feedback from student submissions
      const { categorizeAttachments } = require('../utils/attachmentUtils');
      const categorizedAttachments = categorizeAttachments(
        submissionDetails.attachments || [],
        submissionDetails
      );

      // Enhance submission with categorized attachments
      const enhancedSubmission = {
        ...submissionDetails,
        categorized_attachments: categorizedAttachments
      };

      // ===== STORE DATA TO DATABASE (Background operation) =====
      // Store detailed submission data to database
      try {
        if (enhancedSubmission) {
          firebaseService.storeSubmissions(uid, courseId, [enhancedSubmission]).catch(() => {});
        }
      } catch (error) {
        // Ignore background storage errors
      }

      res.json({
        status: 'success',
        submission: enhancedSubmission
      });

    } catch (error) {
      console.error('Error fetching submission details:', error.message);
      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch submission details',
        message: error.message
      });
    }
  },

  /**
   * Add a comment to an existing submission
   * Enables students to reply to professor feedback on their submissions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  addSubmissionComment: async (req, res) => {
    try {
      const { courseId, assignmentId, userId } = req.params;
      const { uid } = req.user;
      const { comment, attempt } = req.body;

      // Validate required fields
      if (!comment || comment.trim() === '') {
        return res.status(400).json({
          status: 'error',
          error: 'Comment text is required'
        });
      }

      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Add comment to submission
      const updatedSubmission = await canvasService.addSubmissionComment(
        courseId,
        assignmentId,
        userId,
        comment.trim(),
        attempt,
        credentials
      );


      res.json({
        status: 'success',
        submission: updatedSubmission
      });

    } catch (error) {
      console.error('Error adding submission comment:', error.message);
      res.status(500).json({
        status: 'error',
        error: 'Failed to add comment to submission',
        message: error.message
      });
    }
  },

  /**
   * Download a submitted file
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  downloadSubmissionFile: async (req, res) => {
    try {
      const { courseId, assignmentId, userId, fileId } = req.params;
      const { uid } = req.user;


      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Download the file from Canvas
      const fileData = await canvasService.downloadSubmissionFile(fileId, credentials);


      // Set appropriate headers for file download
      res.setHeader('Content-Type', fileData.contentType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileData.filename}"`);

      // Send the file buffer
      res.send(fileData.buffer);

    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: 'Failed to download submission file',
        message: error.message
      });
    }
  },

  // Background refresh function for ultra-optimized assignment data
  // NOTE: This function doesn't have req context, so it uses direct Firebase lookup
  // Test mode won't work for background refreshes (which is fine - they're for real users)
  backgroundUltraOptimizedRefresh: async (uid) => {
    try {
      const credentials = await firebaseService.getCanvasCredentials(uid);
      if (!credentials || !credentials.canvas_url || !credentials.canvas_api_key) {
        return;
      }

      const ultraResult = await canvasService.getAssignmentsUltraOptimized(credentials, {
        maxConcurrency: 15,
        includeSubmission: true,
        perPage: 100
      }, uid);

      if (ultraResult.all_assignments && ultraResult.all_assignments.length > 0) {
        // Store optimized assignments in background
        await assignmentController.backgroundStoreOptimizedAssignments(uid, ultraResult.all_assignments);
      }

    } catch (error) {
      // Ignore background refresh errors
    }
  },

  // Background store optimized assignments with current semester filtering
  backgroundStoreOptimizedAssignments: async (uid, assignments) => {
    try {
      const currentSemesterAssignments = assignments.filter(assignment =>
        DatabaseStrategy.shouldStore(assignment)
      );

      // Store in database with freshness
      await firebaseService.storeAssignmentsWithFreshness(uid, null, currentSemesterAssignments);

      // Also update memory cache for each course
      const assignmentsByCourse = {};
      currentSemesterAssignments.forEach(assignment => {
        const courseId = assignment.course_id;
        if (!assignmentsByCourse[courseId]) {
          assignmentsByCourse[courseId] = [];
        }
        assignmentsByCourse[courseId].push(assignment);
      });

      // Update cache for each course
      for (const [courseId, courseAssignments] of Object.entries(assignmentsByCourse)) {
        const cacheKey = `course_${courseId}_${uid}`;
        const cacheData = {
          status: 'complete',
          source: 'background_refresh',
          assignments: processAssignments(courseAssignments),
          includeDetails: false,
          timing: {
            totalTimeMs: 0,
            totalTimeSec: "0.00",
            formattedTime: "0s"
          }
        };
        cacheService.set('assignments', cacheKey, cacheData, 300); // 5 minute TTL
      }

    } catch (error) {
      // Ignore background store errors
    }
  },

  /**
   * Get rubric for an assignment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAssignmentRubric: async (req, res) => {
    try {
      const startTime = Date.now();
      const { courseId, assignmentId } = req.params;
      const { uid } = req.user;


      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      // Get the assignment rubric
      const rubricData = await canvasService.getAssignmentRubric(courseId, assignmentId, {
        ...credentials
      });

      if (!rubricData) {
        return res.status(404).json({
          status: 'error',
          message: 'No rubric found for this assignment'
        });
      }

      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;


      res.json({
        status: 'success',
        data: rubricData,
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs)
        }
      });

    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch assignment rubric',
        message: error.message
      });
    }
  },

  /**
   * Get detailed information for multiple assignments in a single request
   * Eliminates N+1 query pattern by batching assignment detail requests
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getBatchedAssignmentDetails: async (req, res) => {
    try {
      const startTime = Date.now();
      const { courseId } = req.params;
      const { uid } = req.user;
      const { assignmentIds } = req.query; // Comma-separated list of assignment IDs

      if (!assignmentIds) {
        return res.status(400).json({
          status: 'error',
          error: 'assignmentIds query parameter is required (comma-separated list)'
        });
      }

      const assignmentIdArray = assignmentIds.split(',').map(id => id.trim());

      // Create cache key for batched assignment details
      const cacheKey = `batched_assignment_details_${courseId}_${assignmentIdArray.sort().join('_')}_${uid}`;

      // Use cache service to get batched assignment details with 5-minute TTL
      const cachedData = await cacheService.getCachedOrFetch(
        'assignments',
        cacheKey,
          async () => {
            // Get user's Canvas credentials
          let credentials;
          try {
            credentials = await getCanvasCredentialsFromRequest(req);
          } catch (credError) {
            throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
          }

          // Get course information once for all assignments
          const courses = await canvasService.getCourses({
            includeTerms: true,
            includeTeachers: true,
            ...credentials
          }, uid);

          const course = courses.find(c => c.id === parseInt(courseId));

          // Fetch all assignment details in parallel with controlled concurrency
          const maxConcurrency = 8; // Limit concurrent Canvas API requests
          const assignments = [];

          for (let i = 0; i < assignmentIdArray.length; i += maxConcurrency) {
            const batch = assignmentIdArray.slice(i, i + maxConcurrency);
            const batchPromises = batch.map(async (assignmentId) => {
              try {
                const assignment = await canvasService.getAssignmentDetails(courseId, assignmentId, {
                  includeSubmission: true,
                  ...credentials
                });
                return { assignmentId, assignment, success: true };
              } catch (error) {
                return { assignmentId, assignment: null, success: false, error: error.message };
              }
            });

            const batchResults = await Promise.all(batchPromises);
            assignments.push(...batchResults);
          }

          return { assignments, course };
        },
        300, // 5 minute TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      if (!cachedData) {
        return res.status(500).json({
          status: 'error',
          error: 'Failed to fetch assignment details'
        });
      }

      const { assignments, course } = cachedData;

      // Process each assignment
      const processedAssignments = {};
      const failedAssignments = [];

      assignments.forEach(({ assignmentId, assignment, success, error }) => {
        if (success && assignment) {
          // Add course information
          let processedAssignment = { ...assignment };
          if (course) {
            processedAssignment.course_name = course.name;
            processedAssignment.course_code = course.course_code;
            processedAssignment.course_id = course.id;
            processedAssignment.term = course.term ? course.term.name : null;
            processedAssignment.teachers = course.teachers || [];
          }

          // Process submission data with enhanced grade-based submission detection
          processedAssignment.grade_info = processGradeInfo(assignment);

          processedAssignments[assignmentId] = processAssignment(processedAssignment);

          // Store data to database in background
          try {
            firebaseService.storeAssignmentsWithFreshness(uid, courseId, [assignment]).catch(() => {});

            if (assignment.submission) {
              firebaseService.storeSubmissions(uid, courseId, [assignment.submission]).catch(() => {});
            }
          } catch (error) {
            // Ignore background storage errors
          }
        } else {
          failedAssignments.push({ assignmentId, error });
        }
      });

      // Calculate timing information
      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      // Return the formatted response
      res.json({
        status: 'success',
        assignments: processedAssignments,
        failed: failedAssignments,
        stats: {
          total_requested: assignmentIdArray.length,
          successful: Object.keys(processedAssignments).length,
          failed: failedAssignments.length
        },
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs),
          averagePerAssignment: Math.round(totalTimeMs / assignmentIdArray.length)
        }
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: error.message || 'Failed to get batched assignment details'
      });
    }
  },

};

module.exports = assignmentController;
