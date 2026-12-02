const canvasService = require('../services/canvasService');
const firebaseService = require('../services/firebaseServiceOptimized'); // Use optimized service
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService'); // For test mode support
const formatTime = require('../utils/formatTime');
const { processCourses } = require('../utils/textNormalization');
const { filterCoursesToCurrentAndLastSemester } = require('../utils/semesterFilter');

/**
 * OPTIMIZED Controller for current courses with aggressive caching and performance improvements
 * Target: Reduce dashboard load time from 21s to under 3-5s
 */
const currentCoursesControllerOptimized = {
  /**
   * Pending refresh operations to avoid duplicate Canvas API calls
   */
  _pendingRefreshes: new Map(),
  
  /**
   * Get current courses with optimized database-first approach
   */
  getCurrentCourses: async (req, res) => {
    const overallStart = Date.now();
    const timings = {
      freshnessCheck: 0,
      databaseFetch: 0,
      canvasApiFetch: 0,
      dataProcessing: 0,
      databaseStore: 0
    };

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
          source: 'error',
          courses: [],
          error: 'Canvas credentials not found. Please set up your Canvas credentials.',
          timing: { totalTimeMs: 0, totalTimeSec: "0.00", formattedTime: "0s" }
        });
      }

      console.log(`[OPTIMIZED] Getting courses for user: ${uid}, forceRefresh: ${forceRefresh}`);

      // Step 1: Check data freshness (OPTIMIZED - returns metadata too)
      let freshnessResult = { isFresh: false, metadata: null };
      
      if (!forceRefresh) {
        const freshnessStart = Date.now();
        freshnessResult = await firebaseService.isCoursesDataFresh(uid);
        timings.freshnessCheck = Date.now() - freshnessStart;
        console.log(`[OPTIMIZED] Freshness check completed in ${timings.freshnessCheck}ms: ${freshnessResult.isFresh ? 'FRESH' : 'STALE'}`);
      } else {
        console.log('[OPTIMIZED] Force refresh requested, skipping freshness check');
      }

      // Step 2: FAST PATH - Serve from database if fresh
      if (freshnessResult.isFresh) {
        const dbStart = Date.now();
        const dbCourses = await firebaseService.getCurrentCoursesFromDB(uid, {
          skipCache: false,
          includeStale: false
        });
        timings.databaseFetch = Date.now() - dbStart;

        // Check if we have data (even if empty array means "no courses")
        if (Array.isArray(dbCourses)) {
          const processStart = Date.now();
          const processedCourses = processCourses(
            currentCoursesControllerOptimized._extractGrades(dbCourses)
          );
          timings.dataProcessing = Date.now() - processStart;

          const totalTime = Date.now() - overallStart;
          console.log(`[OPTIMIZED FAST PATH] Served ${processedCourses.length} courses in ${totalTime}ms`);

          // Check if we should trigger background refresh (within 5 minutes of expiry)
          currentCoursesControllerOptimized._checkAndTriggerBackgroundRefresh(
            uid,
            freshnessResult.metadata
          );

          return res.json({
            status: 'complete',
            source: freshnessResult.fromCache ? 'memory_cache' : 'database',
            courses: processedCourses,
            timing: {
              totalTimeMs: totalTime,
              totalTimeSec: (totalTime / 1000).toFixed(2),
              formattedTime: formatTime(totalTime),
              breakdown: timings
            },
            performance: {
              cacheHit: freshnessResult.fromCache,
              fastPath: true
            }
          });
        }
      }

      // Step 3: STALE PATH - Try to serve stale data immediately
      if (!forceRefresh) {
        const dbStart = Date.now();
        const staleCourses = await firebaseService.getCurrentCoursesFromDB(uid, {
          skipCache: false,
          includeStale: true
        });
        timings.databaseFetch = Date.now() - dbStart;

        // Check if we have data (even if empty array means "no courses")
        if (Array.isArray(staleCourses)) {
          const processStart = Date.now();
          const processedCourses = processCourses(
            currentCoursesControllerOptimized._extractGrades(staleCourses)
          );
          timings.dataProcessing = Date.now() - processStart;

          // Start background refresh if not already running
          const isRefreshing = currentCoursesControllerOptimized._startBackgroundRefresh(uid);

          const totalTime = Date.now() - overallStart;
          console.log(`[OPTIMIZED STALE PATH] Served ${processedCourses.length} stale courses in ${totalTime}ms`);

          return res.json({
            status: 'complete',
            source: 'database_stale',
            courses: processedCourses,
            refreshing: isRefreshing,
            timing: {
              totalTimeMs: totalTime,
              totalTimeSec: (totalTime / 1000).toFixed(2),
              formattedTime: formatTime(totalTime),
              breakdown: timings
            },
            performance: {
              stalePath: true,
              backgroundRefresh: isRefreshing
            }
          });
        }
      }

      // Step 4: SLOW PATH - Must fetch from Canvas API
      console.log('[OPTIMIZED] No cached data available, fetching from Canvas API');
      
      // Check if there's already a pending refresh for this user
      if (currentCoursesControllerOptimized._pendingRefreshes.has(uid)) {
        console.log('[OPTIMIZED] Waiting for existing Canvas API call to complete');
        const pendingPromise = currentCoursesControllerOptimized._pendingRefreshes.get(uid);
        
        try {
          const courses = await pendingPromise;
          const processStart = Date.now();
          const processedCourses = processCourses(
            currentCoursesControllerOptimized._extractGrades(courses)
          );
          timings.dataProcessing = Date.now() - processStart;
          
          const totalTime = Date.now() - overallStart;
          
          return res.json({
            status: 'complete',
            source: 'canvas_api_shared',
            courses: processedCourses,
            timing: {
              totalTimeMs: totalTime,
              totalTimeSec: (totalTime / 1000).toFixed(2),
              formattedTime: formatTime(totalTime),
              breakdown: timings
            }
          });
        } catch (error) {
          console.error('[OPTIMIZED] Shared Canvas API call failed:', error);
        }
      }

      // Create new Canvas API call
      const canvasStart = Date.now();
      const refreshPromise = currentCoursesControllerOptimized._fetchFromCanvas(uid, credentials);
      currentCoursesControllerOptimized._pendingRefreshes.set(uid, refreshPromise);

      try {
        const courses = await refreshPromise;
        timings.canvasApiFetch = Date.now() - canvasStart;

        const processStart = Date.now();
        const processedCourses = processCourses(
          currentCoursesControllerOptimized._extractGrades(courses)
        );
        timings.dataProcessing = Date.now() - processStart;

        // Store in database for future use
        const storeStart = Date.now();
        await firebaseService.storeCoursesWithFreshness(uid, courses);
        timings.databaseStore = Date.now() - storeStart;

        const totalTime = Date.now() - overallStart;
        console.log(`[OPTIMIZED SLOW PATH] Fetched ${processedCourses.length} courses from Canvas in ${totalTime}ms`);

        res.json({
          status: 'complete',
          source: 'canvas_api',
          courses: processedCourses,
          timing: {
            totalTimeMs: totalTime,
            totalTimeSec: (totalTime / 1000).toFixed(2),
            formattedTime: formatTime(totalTime),
            breakdown: timings
          },
          performance: {
            slowPath: true,
            canvasApiTime: timings.canvasApiFetch
          }
        });

      } finally {
        currentCoursesControllerOptimized._pendingRefreshes.delete(uid);
      }

    } catch (error) {
      console.error('[OPTIMIZED] Error in getCurrentCourses:', error.message);
      
      const totalTime = Date.now() - overallStart;
      
      // Try to return any cached data as fallback
      try {
        const fallbackCourses = await firebaseService.getCurrentCoursesFromDB(req.user.uid, {
          skipCache: false,
          includeStale: true
        });

        // Check if we have data (even if empty array means "no courses")
        if (Array.isArray(fallbackCourses)) {
          const processedCourses = processCourses(
            currentCoursesControllerOptimized._extractGrades(fallbackCourses)
          );

          return res.json({
            status: 'error_with_fallback',
            source: 'cache_fallback',
            courses: processedCourses,
            error: error.message,
            timing: {
              totalTimeMs: totalTime,
              totalTimeSec: (totalTime / 1000).toFixed(2),
              formattedTime: formatTime(totalTime)
            }
          });
        }
      } catch (fallbackError) {
        console.error('[OPTIMIZED] Fallback also failed:', fallbackError);
      }
      
      res.json({
        status: 'error',
        source: 'error',
        courses: [],
        error: error.message || 'Failed to fetch current courses',
        timing: {
          totalTimeMs: totalTime,
          totalTimeSec: (totalTime / 1000).toFixed(2),
          formattedTime: formatTime(totalTime),
          breakdown: timings
        }
      });
    }
  },

  /**
   * Extract grades from courses
   */
  _extractGrades(courses) {
    return courses.map(course => {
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
        teachers: course.teachers || []
      };
    });
  },

  /**
   * Fetch courses from Canvas API
   * @param {string} uid - User ID
   * @param {Object} credentials - Optional credentials (for test mode support). If not provided, fetched from Firebase.
   */
  async _fetchFromCanvas(uid, credentials = null) {
    try {
      // Get credentials (use provided credentials or fetch from Firebase)
      if (!credentials) {
        // This path is used by background refresh - won't work in test mode
        credentials = await firebaseService.getCanvasCredentials(uid);
      }
      
      // Fetch from Canvas with filters
      const allCanvasCourses = await canvasService.getCourses({
        includeTerms: true,
        includeTeachers: true,
        includeTotalScores: true,
        enrollmentState: 'active',
        ...credentials
      }, uid);

      // Apply semester filter
      const semesterFilteredCourses = filterCoursesToCurrentAndLastSemester(allCanvasCourses);

      // Filter for current courses
      const now = new Date();
      const courses = semesterFilteredCourses.filter(course => {
        if (course.start_at) {
          const startDate = new Date(course.start_at);
          if (startDate > now) return false;
        }

        if (course.end_at) {
          const endDate = new Date(course.end_at);
          if (endDate <= now) return false;
        }

        if (course.enrollments && course.enrollments.length > 0) {
          const activeEnrollment = course.enrollments.find(enrollment =>
            enrollment.enrollment_state === 'active' &&
            enrollment.type === 'student'
          );
          if (!activeEnrollment) return false;
        }

        return true;
      });

      return courses;
    } catch (error) {
      console.error('[OPTIMIZED] Canvas API fetch failed:', error);
      throw error;
    }
  },

  /**
   * Check if background refresh should be triggered
   */
  _checkAndTriggerBackgroundRefresh(uid, metadata) {
    if (!metadata || !metadata.fresh_until) return;

    try {
      const freshUntil = metadata.fresh_until.toDate ? 
        metadata.fresh_until.toDate() : 
        new Date(metadata.fresh_until);
      const now = new Date();
      const timeUntilStale = freshUntil.getTime() - now.getTime();
      const fiveMinutes = 5 * 60 * 1000;

      if (timeUntilStale < fiveMinutes && timeUntilStale > 0) {
        console.log('[OPTIMIZED] Data expires soon, triggering background refresh');
        this._startBackgroundRefresh(uid);
      }
    } catch (error) {
      console.error('[OPTIMIZED] Error checking for background refresh:', error);
    }
  },

  /**
   * Start background refresh if not already running
   */
  _startBackgroundRefresh(uid) {
    if (this._pendingRefreshes.has(uid)) {
      console.log('[OPTIMIZED] Background refresh already in progress');
      return true;
    }

    setImmediate(async () => {
      try {
        console.log(`[OPTIMIZED BACKGROUND] Starting refresh for user ${uid}`);
        const refreshPromise = this._fetchFromCanvas(uid);
        this._pendingRefreshes.set(uid, refreshPromise);
        
        const courses = await refreshPromise;
        await firebaseService.storeCoursesWithFreshness(uid, courses);
        
        console.log(`[OPTIMIZED BACKGROUND] Refresh completed: ${courses.length} courses updated`);
      } catch (error) {
        console.error('[OPTIMIZED BACKGROUND] Refresh failed:', error);
      } finally {
        this._pendingRefreshes.delete(uid);
      }
    });

    return true;
  },

  /**
   * Debug endpoint to check performance and cache status
   */
  debugPerformance: async (req, res) => {
    try {
      const { uid } = req.user;
      
      // Get various statistics
      const cacheStatus = firebaseService.getCacheStatus();
      const performanceStats = firebaseService.getPerformanceStats();
      const freshnessResult = await firebaseService.isCoursesDataFresh(uid);
      
      // Check if there's a pending refresh
      const hasPendingRefresh = currentCoursesControllerOptimized._pendingRefreshes.has(uid);
      
      res.json({
        uid,
        cache: cacheStatus,
        performance: performanceStats,
        freshness: {
          isFresh: freshnessResult.isFresh,
          hasMetadata: !!freshnessResult.metadata,
          fromCache: freshnessResult.fromCache
        },
        pendingRefresh: hasPendingRefresh,
        currentTime: new Date().toISOString()
      });
    } catch (error) {
      res.json({
        error: error.message,
        currentTime: new Date().toISOString()
      });
    }
  },

  /**
   * Clear cache endpoint for testing
   */
  clearCache: async (req, res) => {
    try {
      const { uid } = req.user;
      const clearAll = req.query.all === 'true';
      
      if (clearAll) {
        firebaseService.clearAllCache();
        res.json({ 
          status: 'success', 
          message: 'All cache cleared' 
        });
      } else {
        firebaseService.clearUserCache(uid);
        res.json({ 
          status: 'success', 
          message: `Cache cleared for user ${uid}` 
        });
      }
    } catch (error) {
      res.status(500).json({ 
        status: 'error', 
        error: error.message 
      });
    }
  }
};

module.exports = currentCoursesControllerOptimized;