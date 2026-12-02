const canvasService = require('../services/canvasService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const cacheService = require('../services/cacheService');
const formatTime = require('../utils/formatTime');
const {
  getCurrentSemester,
  PerformanceMetrics,
  filterCoursesToCurrentAndLastSemester
} = require('../utils/assignmentSemesterOptimizer');

/**
 * Dashboard controller for handling dashboard-related routes
 */
const dashboardController = {
  /**
   * Get combined course data, grades, and assignments in a single request
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCombinedCourseData: async (req, res) => {
    try {
      const startTime = Date.now();
      const timings = {
        credentials: { start: 0, end: 0, duration: 0 },
        courses: { start: 0, end: 0, duration: 0 },
        assignments: { start: 0, end: 0, duration: 0, byCourseDuration: {} },
        processing: { start: 0, end: 0, duration: 0 }
      };

      // Create object to store all combined data
      const combinedData = {
        courses: [],
        count: 0,
        timing: {}
      };

      // Get user ID from authenticated request
      const { uid } = req.user;

      // Try to get cached dashboard data first
      const cacheKey = `dashboard_${uid}`;
      const cachedData = await cacheService.getCachedOrFetch(
        'dashboard',
        cacheKey,
        async () => {
          // This function only runs if cache miss
          console.log(`[Dashboard Cache] Cache miss for user ${uid}, fetching fresh data`);
          return null; // Will proceed with normal fetch
        },
        300, // 5 minute TTL
        {
          endpoint: '/api/combined-course-data',
          method: 'GET',
          userId: uid
        }
      );

      if (cachedData) {
        // Cache hit - return immediately
        timings.cacheStatus = 'hit';
        const endTime = Date.now();
        console.log(`[Dashboard Cache] Cache hit for user ${uid} - Response time: ${endTime - startTime}ms`);

        return res.json({
          ...cachedData,
          source: 'memory_cache',
          timing: {
            ...cachedData.timing,
            cacheHit: true,
            cacheResponseTime: endTime - startTime
          }
        });
      }

      // Get user's Canvas credentials using test-mode-aware helper
      timings.credentials.start = Date.now();
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        console.error('Error getting Canvas credentials:', credError.message);
        return res.status(401).json({
          error: 'Canvas credentials not found. Please set up your Canvas credentials.',
          timestamp: new Date().toISOString()
        });
      }
      timings.credentials.end = Date.now();
      timings.credentials.duration = timings.credentials.end - timings.credentials.start;

      // Get all active courses with all necessary parameters in a single request
      // This avoids multiple API calls for the same courses
      timings.courses.start = Date.now();
      const courses = await canvasService.getCourses({
        includeTerms: true,
        includeTeachers: true,
        includeTotalScores: true,
        ...credentials // Pass user-specific credentials
      }, uid);
      timings.courses.end = Date.now();
      timings.courses.duration = timings.courses.end - timings.courses.start;

      // FAST DASHBOARD: Return basic course info immediately, load assignments in background
      timings.assignments.start = Date.now();

      const currentSemester = getCurrentSemester();

      console.log(`[Dashboard] Starting FAST dashboard load for ${currentSemester.full}...`);

      // Apply semester filtering to courses first
      const semesterFilteredCourses = filterCoursesToCurrentAndLastSemester(courses);
      console.log(`[Dashboard] Filtered ${courses.length} courses to ${semesterFilteredCourses.length} current semester courses`);

      // FAST APPROACH: Return courses immediately with minimal assignment data
      const courseDataPromises = semesterFilteredCourses.map(async (course) => {
        try {
          const courseStartTime = Date.now();
          const courseId = course.id;

          console.log(`[Dashboard] Processing course ${courseId} (${course.name}) - FAST MODE`);

          // Extract grade information from the course
          const enrollment = course.enrollments ?
            course.enrollments.find(e => e.type === 'student') : null;

          const hasGrade = enrollment &&
                          (enrollment.computed_current_score !== undefined ||
                           enrollment.computed_final_score !== undefined);

          const grade = hasGrade ?
            (enrollment.computed_current_score !== undefined ?
              enrollment.computed_current_score :
              enrollment.computed_final_score) : null;

          const gradeLetter = hasGrade ?
            (enrollment.computed_current_grade !== undefined ?
              enrollment.computed_current_grade :
              enrollment.computed_final_grade) : null;

          // FAST MODE: Try to get recent assignments from database first
          let recentAssignments = [];
          try {
            const dbAssignments = await firebaseService.getAssignments(uid, courseId, {
              limit: 5,  // Only get 5 most recent assignments per course
              orderBy: 'due_at',
              direction: 'desc'
            });

            if (dbAssignments && dbAssignments.length > 0) {
              // Filter to upcoming and recent assignments only
              const now = new Date();
              const pastCutoff = new Date(now);
              pastCutoff.setDate(pastCutoff.getDate() - 3); // Only past 3 days
              const futureCutoff = new Date(now);
              futureCutoff.setDate(futureCutoff.getDate() + 14); // Only next 2 weeks

              recentAssignments = dbAssignments.filter(assignment => {
                if (!assignment.due_at) return true; // Include assignments without due dates
                const dueDate = new Date(assignment.due_at);
                return dueDate >= pastCutoff && dueDate <= futureCutoff;
              }).slice(0, 3); // Max 3 assignments per course for dashboard

              console.log(`[Dashboard] Found ${recentAssignments.length} recent assignments for course ${courseId} from database`);
            }
          } catch (dbError) {
            console.log(`[Dashboard] Database query failed for course ${courseId}, will load assignments in background`);
          }

          const courseEndTime = Date.now();
          timings.assignments.byCourseDuration[course.id] = {
            courseName: course.name,
            duration: courseEndTime - courseStartTime,
            assignmentCount: recentAssignments.length,
            fast_mode: true,
            source: recentAssignments.length > 0 ? 'database' : 'none'
          };

          // Return combined course data with minimal assignments
          return {
            id: course.id,
            name: course.name,
            course_code: course.course_code,
            term: course.term ? course.term.name : null,
            teachers: course.teachers || [],
            grade: {
              score: grade,
              letter: gradeLetter,
              has_grade: hasGrade
            },
            assignments: recentAssignments,
            loadMore: recentAssignments.length === 0 // Indicate if more assignments need to be loaded
          };
        } catch (error) {
          console.error(`[Dashboard] Error processing data for course ${course.id}:`, error.message);
          timings.assignments.byCourseDuration[course.id] = {
            courseName: course.name,
            error: error.message,
            fast_mode: true
          };

          return {
            id: course.id,
            name: course.name,
            course_code: course.course_code,
            term: course.term ? course.term.name : null,
            teachers: course.teachers || [],
            grade: { score: null, letter: null, has_grade: false },
            assignments: [],
            loadMore: true,
            error: error.message
          };
        }
      });

      // Wait for all promises to resolve - this should be FAST since we're not hitting Canvas API
      combinedData.courses = await Promise.all(courseDataPromises);

      // Add optimization metadata
      combinedData.semester = currentSemester;
      combinedData.optimization_applied = true;
      combinedData.optimization_note = `FAST dashboard: Database-first approach, ${combinedData.courses.length} courses processed`;
      combinedData.fast_mode = true;

      // Start background assignment loading for courses that need it (don't wait for this)
      setImmediate(() => {
        const coursesNeedingAssignments = combinedData.courses.filter(course => course.loadMore);
        if (coursesNeedingAssignments.length > 0) {
          console.log(`[Dashboard] Starting background assignment load for ${coursesNeedingAssignments.length} courses`);
          backgroundLoadAssignments(uid, credentials, coursesNeedingAssignments).catch(error => {
            console.error('[Dashboard] Background assignment loading failed:', error);
          });
        }
      });

      console.log(`[Dashboard] FAST course processing completed - ${combinedData.courses.length} courses with database assignments`);
      
      timings.assignments.end = Date.now();
      timings.assignments.duration = timings.assignments.end - timings.assignments.start;

      // Process and finalize the results
      timings.processing.start = Date.now();

      // Sort courses by name
      combinedData.courses.sort((a, b) => {
        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
      });

      // Count total assignments across all courses
      const totalAssignments = combinedData.courses.reduce(
        (total, course) => total + course.assignments.length, 0
      );

      timings.processing.end = Date.now();
      timings.processing.duration = timings.processing.end - timings.processing.start;

      // Calculate timing information
      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      // Add counts and timing information
      combinedData.count = {
        courses: combinedData.courses.length,
        assignments: totalAssignments
      };

      combinedData.timing = {
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        totalTimeMs: totalTimeMs,
        totalTimeSec: (totalTimeMs / 1000).toFixed(2),
        totalTimeFormatted: formatTime(totalTimeMs),
        breakdown: {
          fetchCredentials: {
            durationMs: timings.credentials.duration,
            durationSec: (timings.credentials.duration / 1000).toFixed(2),
            percentage: ((timings.credentials.duration / totalTimeMs) * 100).toFixed(1) + '%'
          },
          fetchCourses: {
            durationMs: timings.courses.duration,
            durationSec: (timings.courses.duration / 1000).toFixed(2),
            percentage: ((timings.courses.duration / totalTimeMs) * 100).toFixed(1) + '%'
          },
          fetchAssignments: {
            durationMs: timings.assignments.duration,
            durationSec: (timings.assignments.duration / 1000).toFixed(2),
            percentage: ((timings.assignments.duration / totalTimeMs) * 100).toFixed(1) + '%',
            byCourseDuration: timings.assignments.byCourseDuration
          },
          processing: {
            durationMs: timings.processing.duration,
            durationSec: (timings.processing.duration / 1000).toFixed(2),
            percentage: ((timings.processing.duration / totalTimeMs) * 100).toFixed(1) + '%'
          }
        }
      };

      // Add source information for debug indicators
      combinedData.source = 'database';

      // Return the combined data
      // Cache the successful result for future requests
      await cacheService.set('dashboard', cacheKey, combinedData, 300);
      console.log(`[Dashboard Cache] Cached dashboard data for user ${uid}`);

      // Track the cache miss and store operation
      cacheService.trackEndpointCall('/api/combined-course-data', 'GET', false, Date.now() - startTime, uid);

      res.json(combinedData);
    } catch (error) {
      console.error('Error fetching combined course data:', error.message);
      res.status(500).json({
        error: 'Failed to fetch combined course data',
        details: error.message,
        timestamp: new Date().toISOString()
      });
    }
  },


  /**
   * Get all data for a user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAllData: async (req, res) => {
    try {
      // Start the timer
      const startTime = Date.now();

      // Create an object to store all the data
      const allData = {
        user: null,
        courses: [],
        announcements: [],
        calendarEvents: [],
        conversations: [],
        grades: [],
        todo: [],
        accessibleData: {}, // Track what data was accessible
        errors: [], // Track any errors
        timing: {
          startTime: new Date().toISOString(),
          endTime: null,
          totalTimeMs: null,
          totalTimeSec: null,
          sections: {} // Will store timing for each section
        }
      };

      // Get user ID from authenticated request
      const { uid } = req.user;

      // Get user's Canvas credentials using test-mode-aware helper
      const credentialsStartTime = Date.now();
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
        allData.timing.sections.credentials = {
          timeMs: Date.now() - credentialsStartTime,
          timeSec: ((Date.now() - credentialsStartTime) / 1000).toFixed(2)
        };
      } catch (credError) {
        console.error('Error getting Canvas credentials:', credError.message);
        allData.errors.push({ endpoint: 'credentials', message: credError.message });
        return res.status(401).json({
          error: 'Canvas credentials not found. Please set up your Canvas credentials.',
          timestamp: new Date().toISOString(),
          errors: allData.errors
        });
      }

      // Fetch user info
      try {
        const userStartTime = Date.now();
        allData.user = await canvasService.getUserInfo(credentials);
        allData.accessibleData.user = true;
        allData.timing.sections.user = {
          timeMs: Date.now() - userStartTime,
          timeSec: ((Date.now() - userStartTime) / 1000).toFixed(2)
        };
      } catch (error) {
        allData.errors.push({ endpoint: 'user', message: error.message });
        allData.accessibleData.user = false;
      }

      // Fetch courses
      let courses = [];
      try {
        const coursesStartTime = Date.now();
        courses = await canvasService.getCourses(credentials, uid);
        allData.accessibleData.courses = true;
        allData.timing.sections.courses = {
          timeMs: Date.now() - coursesStartTime,
          timeSec: ((Date.now() - coursesStartTime) / 1000).toFixed(2)
        };
      } catch (error) {
        allData.errors.push({ endpoint: 'courses', message: error.message });
        allData.accessibleData.courses = false;
      }

      // ULTRA-OPTIMIZED: Fetch assignments and course details with semester filtering
      if (courses.length > 0) {
        const courseDetailsStartTime = Date.now();
        const currentSemester = getCurrentSemester();
        
        console.log(`[Dashboard getAllData] Starting ultra-optimized fetch for ${currentSemester.full}...`);
        
        // Apply semester filtering to courses
        const semesterFilteredCourses = filterCoursesToCurrentAndLastSemester(courses);
        console.log(`[Dashboard getAllData] Filtered ${courses.length} courses to ${semesterFilteredCourses.length} current semester courses`);

        try {
          // ULTRA-OPTIMIZED: Single API call to get all assignments for current semester courses
          const ultraResult = await canvasService.getAssignmentsUltraOptimized(credentials, {
            maxConcurrency: 15,
            includeSubmission: true,
            perPage: 100
          });
          
          const allAssignments = ultraResult.all_assignments;
          console.log(`[Dashboard getAllData] Ultra-optimized fetch: ${allAssignments.length} assignments using ${ultraResult.performance_metrics.apiRequestCount} API requests`);
          
          // Process courses with pre-fetched assignments
          const coursesWithDetails = await Promise.all(
            semesterFilteredCourses.map(async (course) => {
              const courseId = course.id;
              const courseStartTime = Date.now();
              const courseData = {
                ...course,
                accessibleData: {},
                timing: { startTime: Date.now() },
                semester_optimized: true
              };

              // Use pre-fetched assignments from ultra-optimization
              try {
                const courseAssignments = allAssignments.filter(assignment => 
                  assignment.course_id === courseId
                );
                
                courseData.assignments = [];
                courseData.accessibleData.assignments = true;

                // Process assignments with submissions (keep existing submission logic for compatibility)
                if (courseAssignments.length > 0) {
                  for (const assignment of courseAssignments) {
                    try {
                      const submissions = await canvasService.getAssignmentSubmissions(courseId, assignment.id, credentials);
                      courseData.assignments.push({
                        ...assignment,
                        submissions: Array.isArray(submissions) ? submissions : []
                      });
                    } catch (error) {
                      courseData.assignments.push({
                        ...assignment,
                        submissions: [],
                        submissionsError: 'Permission denied'
                      });
                    }
                  }
                }
              } catch (error) {
                courseData.assignments = [];
                courseData.accessibleData.assignments = false;
              }

              // Fetch grades (unchanged)
              try {
                courseData.grades = await canvasService.getCourseSubmissions(courseId, credentials);
                courseData.accessibleData.grades = true;
              } catch (error) {
                courseData.grades = [];
                courseData.accessibleData.grades = false;
              }

              // Add timing information for this course
              courseData.timing.endTime = Date.now();
              courseData.timing.totalTimeMs = courseData.timing.endTime - courseStartTime;
              courseData.timing.totalTimeSec = (courseData.timing.totalTimeMs / 1000).toFixed(2);

              return courseData;
            })
          );

          allData.courses = coursesWithDetails;
          allData.semester = currentSemester;
          allData.optimization_applied = true;
          allData.optimization_note = `Ultra-optimized getAllData: ${ultraResult.performance_metrics.apiRequestCount} assignment API requests vs ~${courses.length} standard approach`;
          allData.performance_metrics = ultraResult.performance_metrics;
          
        } catch (ultraError) {
          console.error('[Dashboard getAllData] Ultra-optimization failed, falling back to per-course fetching:', ultraError);
          
          // FALLBACK: Use standard per-course approach for semester-filtered courses
          const coursesWithDetails = await Promise.all(
            semesterFilteredCourses.map(async (course) => {
              const courseId = course.id;
              const courseStartTime = Date.now();
              const courseData = {
                ...course,
                accessibleData: {},
                timing: { startTime: Date.now() },
                fallback_used: true
              };

              // Fallback assignment fetching
              try {
                const assignments = await canvasService.getCourseAssignments(courseId, credentials);
                courseData.assignments = [];
                courseData.accessibleData.assignments = true;

                if (assignments.length > 0) {
                  for (const assignment of assignments) {
                    try {
                      const submissions = await canvasService.getAssignmentSubmissions(courseId, assignment.id, credentials);
                      courseData.assignments.push({
                        ...assignment,
                        submissions: Array.isArray(submissions) ? submissions : []
                      });
                    } catch (error) {
                      courseData.assignments.push({
                        ...assignment,
                        submissions: [],
                        submissionsError: 'Permission denied'
                      });
                    }
                  }
                }
              } catch (error) {
                courseData.assignments = [];
                courseData.accessibleData.assignments = false;
              }

              // Fetch grades
              try {
                courseData.grades = await canvasService.getCourseSubmissions(courseId, credentials);
                courseData.accessibleData.grades = true;
              } catch (error) {
                courseData.grades = [];
                courseData.accessibleData.grades = false;
              }

              courseData.timing.endTime = Date.now();
              courseData.timing.totalTimeMs = courseData.timing.endTime - courseStartTime;
              courseData.timing.totalTimeSec = (courseData.timing.totalTimeMs / 1000).toFixed(2);

              return courseData;
            })
          );

          allData.courses = coursesWithDetails;
          allData.semester = getCurrentSemester();
          allData.optimization_applied = false;
          allData.optimization_note = 'Fallback used due to ultra-optimization failure';
        }

        // Add timing for all course details
        allData.timing.sections.courseDetails = {
          timeMs: Date.now() - courseDetailsStartTime,
          timeSec: ((Date.now() - courseDetailsStartTime) / 1000).toFixed(2),
          coursesProcessed: allData.courses.length
        };
      }

      // Fetch announcements
      try {
        const announcementsStartTime = Date.now();
        allData.announcements = await canvasService.getAnnouncements(courses, {
          ...credentials
        });
        allData.accessibleData.announcements = true;
        allData.timing.sections.announcements = {
          timeMs: Date.now() - announcementsStartTime,
          timeSec: ((Date.now() - announcementsStartTime) / 1000).toFixed(2)
        };
      } catch (error) {
        allData.errors.push({ endpoint: 'announcements', message: error.message });
        allData.accessibleData.announcements = false;
      }

      // Fetch calendar events
      try {
        const calendarStartTime = Date.now();
        allData.calendarEvents = await canvasService.getCalendarEvents(credentials);
        allData.accessibleData.calendarEvents = true;
        allData.timing.sections.calendarEvents = {
          timeMs: Date.now() - calendarStartTime,
          timeSec: ((Date.now() - calendarStartTime) / 1000).toFixed(2)
        };
      } catch (error) {
        allData.errors.push({ endpoint: 'calendarEvents', message: error.message });
        allData.accessibleData.calendarEvents = false;
      }

      // Fetch todo items
      try {
        const todoStartTime = Date.now();
        allData.todo = await canvasService.getTodoItems(credentials);
        allData.accessibleData.todo = true;
        allData.timing.sections.todo = {
          timeMs: Date.now() - todoStartTime,
          timeSec: ((Date.now() - todoStartTime) / 1000).toFixed(2)
        };
      } catch (error) {
        allData.errors.push({ endpoint: 'todo', message: error.message });
        allData.accessibleData.todo = false;
      }

      // Calculate total time and add timestamps
      const endTime = Date.now();
      allData.timing.endTime = new Date().toISOString();
      allData.timing.totalTimeMs = endTime - startTime;
      allData.timing.totalTimeSec = (allData.timing.totalTimeMs / 1000).toFixed(2);
      allData.timing.totalTimeFormatted = formatTime(allData.timing.totalTimeMs);
      allData.timestamp = new Date().toISOString();

      res.json(allData);
    } catch (error) {
      console.error('Error fetching all data:', error.message);

      // Calculate time even for errors
      const endTime = Date.now();
      const totalTimeMs = endTime - startTime;

      res.status(500).json({
        error: 'Failed to fetch all data',
        details: error.message,
        timestamp: new Date().toISOString(),
        timing: {
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          totalTimeMs: totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          totalTimeFormatted: formatTime(totalTimeMs)
        }
      });
    }
  }
};

/**
 * Background function to load assignments for courses that need them
 * This runs asynchronously after the dashboard response is sent
 */
async function backgroundLoadAssignments(uid, credentials, coursesNeedingAssignments) {
  try {
    // Use the ultra-optimized service to fetch assignments
    const ultraResult = await canvasService.getAssignmentsUltraOptimized(credentials, {
      maxConcurrency: 5, // Lower concurrency for background loading
      includeSubmission: false, // Don't need submissions for dashboard
      perPage: 50
    });

    if (ultraResult && ultraResult.all_assignments) {
      // Store the assignments in the database for future use
      await firebaseService.storeAssignmentsWithFreshness(uid, null, ultraResult.all_assignments);
    }
  } catch (error) {
    // Ignore background loading errors
  }
}

module.exports = dashboardController;
