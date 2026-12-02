const canvasService = require('../services/canvasService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const cacheService = require('../services/cacheService');
const formatTime = require('../utils/formatTime');
const announcementOptimizer = require('../utils/announcementSemesterOptimizer');
const { getCurrentSemester, getCurrentSemesterDateRange } = require('../utils/assignmentSemesterOptimizer');

/**
 * Announcement controller for handling announcement-related routes
 */
const announcementController = {
  /**
   * Get announcements with ultra-optimized two-phase approach
   * Phase 1: Get cached courses from Firebase
   * Phase 2: Fetch announcements with single batched API call
   *
   * Query Parameters:
   * - status: 'recent', 'all' (default: 'all')
   * - limit: number of announcements to return (default: 500)
   * - forceRefresh: 'true' to bypass cache
   */
  getAnnouncements: async (req, res) => {
    try {
      const startTime = Date.now();
      const { uid } = req.user;
      const { status = 'all', limit = 500, forceRefresh = false } = req.query;


      // If forcing refresh, clear the cache first
      if (forceRefresh === 'true') {
        const cacheKey = `announcements_${uid}_${status}_${limit}`;
        cacheService.invalidateCache('announcements', cacheKey);
      }

      // Check data freshness (skip if forcing refresh)
      let isDataFresh = false;
      if (forceRefresh !== 'true') {
        isDataFresh = await firebaseService.isAnnouncementsDataFresh(uid);
      }

      // FAST PATH: Serve from database if data is fresh and not forcing refresh
      if (isDataFresh && forceRefresh !== 'true') {
        const cacheKey = `announcements_${uid}_${status}_${limit}`;
        const { data: cachedData, cacheInfo } = await cacheService.getCachedOrFetchWithMeta(
          'announcements',
          cacheKey,
          async () => {
            const dbAnnouncements = await announcementController.getAllAnnouncementsFromDB(uid, parseInt(limit));
            if (dbAnnouncements && dbAnnouncements.length > 0) {
              // Filter to current semester only (matching assignments logic)
              const currentSemesterAnnouncements = announcementController.filterBySemester(dbAnnouncements);
              const filtered = announcementController.filterByStatus(currentSemesterAnnouncements, status);

              return {
                status: 'success',
                source: 'database',
                phase: 'cached',
                announcements: filtered,
                count: filtered.length,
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
            endpoint: '/api/announcements/recent',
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
              cacheResponseTime: cacheInfo.timing.totalTimeMs
            }
          });
        }
      }

      // REFRESH PATH: Fetch from Canvas API (when forceRefresh=true or data not fresh)
      const credentials = await getCanvasCredentialsFromRequest(req);

      // Use the ultra-optimized approach
      const optimizedResult = await announcementOptimizer.getAnnouncementsUltraOptimized(
        firebaseService,
        uid,
        credentials,
        { status, limit: parseInt(limit) }
      );

      if (!optimizedResult.success) {
        // Fallback to standard approach if needed
        const coursesData = await firebaseService.getCurrentCoursesFromDB(uid);
        if (!coursesData || coursesData.length === 0) {
          return res.json({
            status: 'success',
            source: 'canvas_api',
            announcements: [],
            timing: {
              totalTimeMs: Date.now() - startTime,
              totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
              formattedTime: formatTime(Date.now() - startTime)
            }
          });
        }
      }

      // Apply additional current semester filtering (in case any slipped through)
      const currentSemesterFiltered = announcementController.filterBySemester(optimizedResult.announcements);
      // Filter by status and apply limit
      const statusFiltered = announcementController.filterByStatus(currentSemesterFiltered, status);
      const limited = statusFiltered.slice(0, parseInt(limit));


      // Store in Firebase database AND update memory cache
      announcementOptimizer.storeAnnouncementsWithOptimization(
        firebaseService,
        uid,
        optimizedResult.announcements,
        optimizedResult.phase1.semester
      ).catch(console.error);

      const resultData = {
        status: 'success',
        source: 'canvas_api',
        phase: 'optimized',
        announcements: limited,
        count: limited.length,
        optimization: {
          enabled: optimizedResult.success,
          phase1: optimizedResult.phase1,
          phase2: optimizedResult.phase2,
          total_optimized_time: optimizedResult.optimization_summary?.total_optimized_time
        },
        timing: {
          totalTimeMs: Date.now() - startTime,
          totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
          formattedTime: formatTime(Date.now() - startTime)
        }
      };

      // Update memory cache with fresh data
      const cacheKey = `announcements_${uid}_${status}_${limit}`;
      cacheService.set('announcements', cacheKey, resultData, 300);

      return res.json(resultData);

    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch announcements',
        message: error.message
      });
    }
  },

  /**
   * Get announcements for a specific course with ultra-optimized approach
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCourseAnnouncements: async (req, res) => {
    try {
      const startTime = Date.now();
      const { courseId } = req.params;
      const { uid } = req.user;
      const { forceRefresh = false } = req.query;


      // Phase 1: Check if we have fresh data in database
      let isDataFresh = false;
      if (!forceRefresh) {
        isDataFresh = await firebaseService.isAnnouncementsDataFresh(uid, courseId);
      }

      if (isDataFresh) {
        // FAST PATH: Serve from database immediately
        const dbAnnouncements = await firebaseService.getCourseAnnouncementsFromDB(uid, courseId);
        
        if (dbAnnouncements !== null) {
          // Filter to current semester only (matching assignments logic)
          const currentSemesterAnnouncements = announcementController.filterBySemester(dbAnnouncements);
          const totalTimeMs = Date.now() - startTime;

          // Trigger background refresh if data is getting stale
          try {
            const userAnnouncementsRef = require('../config/firebase').db.collection('users').doc(uid).collection('announcements');
            const metaDoc = await userAnnouncementsRef.doc('_metadata').get();

            if (metaDoc.exists) {
              const metadata = metaDoc.data();
              if (metadata.fresh_until) {
                const freshUntil = metadata.fresh_until.toDate ? metadata.fresh_until.toDate() : new Date(metadata.fresh_until);
                const timeUntilStale = freshUntil.getTime() - Date.now();
                const fiveMinutes = 5 * 60 * 1000;

                if (timeUntilStale < fiveMinutes) {
                  announcementController.backgroundRefresh(uid, courseId).catch(() => {});
                }
              }
            }
          } catch (error) {
            // Ignore freshness check errors
          }

          return res.json({
            status: 'complete',
            source: 'database',
            phase: 'cached',
            courseId: parseInt(courseId),
            announcements: currentSemesterAnnouncements || [],
            count: (currentSemesterAnnouncements || []).length,
            timing: {
              totalTimeMs,
              totalTimeSec: (totalTimeMs / 1000).toFixed(2),
              formattedTime: formatTime(totalTimeMs)
            }
          });
        }
      }

      // Phase 2: Ultra-optimized fetch from Canvas API
      const credentials = await getCanvasCredentialsFromRequest(req);

      // Use ultra-optimized approach
      const optimizedResult = await announcementOptimizer.getAnnouncementsUltraOptimized(
        firebaseService,
        uid,
        credentials
      );

      if (!optimizedResult.success || !optimizedResult.announcements) {
        return res.json({
          status: 'error',
          source: 'canvas_api',
          courseId: parseInt(courseId),
          announcements: [],
          count: 0,
          timing: {
            totalTimeMs: Date.now() - startTime,
            totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
            formattedTime: formatTime(Date.now() - startTime)
          },
          error: 'Failed to fetch announcements'
        });
      }

      // Filter for specific course
      const courseAnnouncements = optimizedResult.announcements.filter(
        a => a.course_id === parseInt(courseId) || a.context_code === `course_${courseId}`
      );

      // Store all announcements in background
      if (optimizedResult.announcements.length > 0) {
        announcementOptimizer.storeAnnouncementsWithOptimization(
          firebaseService,
          uid,
          optimizedResult.announcements,
          optimizedResult.phase1.semester
        ).catch(console.error);
      }

      const totalTimeMs = Date.now() - startTime;

      res.json({
        status: 'complete',
        source: 'canvas_api',
        phase: 'optimized',
        courseId: parseInt(courseId),
        announcements: courseAnnouncements,
        count: courseAnnouncements.length,
        optimization: {
          phase1Timing: optimizedResult.phase1?.timing || 0,
          phase2Timing: optimizedResult.phase2?.timing || 0,
          totalAnnouncements: optimizedResult.announcements.length,
          apiCalls: optimizedResult.phase2?.apiCalls || 0
        },
        timing: {
          totalTimeMs,
          totalTimeSec: (totalTimeMs / 1000).toFixed(2),
          formattedTime: formatTime(totalTimeMs)
        }
      });

    } catch (error) {
      res.json({
        status: 'error',
        source: 'error',
        courseId: parseInt(req.params.courseId),
        announcements: [],
        count: 0,
        timing: {
          totalTimeMs: Date.now() - startTime,
          totalTimeSec: ((Date.now() - startTime) / 1000).toFixed(2),
          formattedTime: formatTime(Date.now() - startTime)
        },
        error: error.message || 'Failed to fetch course announcements'
      });
    }
  },

  /**
   * Background refresh of course announcements data using ultra-optimized approach
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   */
  backgroundRefresh: async (uid, courseId) => {
    try {
      const credentials = await firebaseService.getCanvasCredentials(uid);

      // Use ultra-optimized approach for background refresh
      const optimizedResult = await announcementOptimizer.getAnnouncementsUltraOptimized(
        firebaseService,
        uid,
        credentials
      );

      if (optimizedResult.success && optimizedResult.announcements.length > 0) {
        await announcementOptimizer.storeAnnouncementsWithOptimization(
          firebaseService,
          uid,
          optimizedResult.announcements,
          optimizedResult.phase1.semester
        );
      }
    } catch (error) {
      // Ignore background refresh errors
    }
  },



  /**
   * Debug endpoint to check database state for announcements
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  debugDatabaseState: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      // Check if the metadata exists
      const firebase = require('../config/firebase');
      const db = firebase.db;
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const metaDoc = await userAnnouncementsRef.doc('_metadata').get();
      const metadata = metaDoc.exists ? metaDoc.data() : null;
      
      // Find if we have announcements for this specific course
      let courseSpecificQuery = null;
      if (courseId) {
        const courseSnapshot = await userAnnouncementsRef
          .where('course_id', '==', parseInt(courseId))
          .limit(10)
          .get();
        
        courseSpecificQuery = {
          courseId: courseId,
          queryEmpty: courseSnapshot.empty,
          matchCount: courseSnapshot.size,
          sampleDocs: courseSnapshot.empty ? [] : courseSnapshot.docs.map(doc => ({
            id: doc.id,
            course_id: doc.data().course_id,
            title: doc.data().title?.substring(0, 30) + '...',
            stored_at: doc.data().stored_at
          }))
        };
      }
      
      // Check all announcements in the collection
      const allAnnouncementsSnapshot = await userAnnouncementsRef.get();
      const allAnnouncementsCount = allAnnouncementsSnapshot.size;
      
      // Get course IDs from all announcements
      const courseIds = new Set();
      const announcementDetails = [];
      allAnnouncementsSnapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          const data = doc.data();
          if (data.course_id) {
            courseIds.add(data.course_id.toString());
          }
          announcementDetails.push({
            id: doc.id,
            course_id: data.course_id,
            context_code: data.context_code,
            title: data.title?.substring(0, 30) + '...',
            course_id_type: typeof data.course_id
          });
        }
      });

      // Standard freshness check
      const isDataFresh = await firebaseService.isAnnouncementsDataFresh(uid, courseId);
      const dbAnnouncements = await firebaseService.getCourseAnnouncementsFromDB(uid, courseId);
      
      res.json({
        uid,
        courseId,
        metadataExists: metaDoc.exists,
        newApproachMetadata: metadata,
        announcementsInDB: dbAnnouncements?.length || 0,
        totalAnnouncementsInCollection: allAnnouncementsCount,
        coursesInCollection: Array.from(courseIds),
        announcementDetails: announcementDetails.slice(0, 10), // Show first 10 announcements
        courseSpecificQuery,
        isDataFresh,
        currentTime: new Date().toISOString()
      });
    } catch (error) {
      res.json({
        error: error.message,
        stack: error.stack,
        currentTime: new Date().toISOString()
      });
    }
  },

  /**
   * Get current semester date range
   */
  getCurrentSemesterDateRange: () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-based (0 = January)

    let currentSemesterStart, currentSemesterEnd;

    if (currentMonth >= 0 && currentMonth <= 4) { // January - May (Spring)
      currentSemesterStart = new Date(currentYear, 0, 1); // January 1
      currentSemesterEnd = new Date(currentYear, 4, 31); // May 31
    } else if (currentMonth >= 5 && currentMonth <= 7) { // June - August (Summer)
      currentSemesterStart = new Date(currentYear, 5, 1); // June 1
      currentSemesterEnd = new Date(currentYear, 7, 31); // August 31
    } else { // September - December (Fall)
      currentSemesterStart = new Date(currentYear, 8, 1); // September 1
      currentSemesterEnd = new Date(currentYear, 11, 31); // December 31
    }

    return {
      start: currentSemesterStart,
      end: currentSemesterEnd
    };
  },

  /**
   * Filter announcements by semester (current semester only) - matching assignments logic
   */
  filterBySemester: (announcements) => {
    const currentSemesterRange = getCurrentSemesterDateRange();

    return announcements.filter(announcement => {
      if (!announcement.posted_at) return false;

      try {
        const postedDate = new Date(announcement.posted_at);

        // Only show announcements from current semester
        return postedDate >= currentSemesterRange.start && postedDate <= currentSemesterRange.end;
      } catch (e) {
        return false;
      }
    });
  },

  /**
   * Filter announcements by status
   */
  filterByStatus: (announcements, status) => {
    if (status === 'all') return announcements;

    if (status === 'recent') {
      // Recent = last 14 days
      const fourteenDaysAgo = new Date();
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

      return announcements.filter(a => {
        if (!a.posted_at) return false;
        const postedDate = new Date(a.posted_at);
        return postedDate >= fourteenDaysAgo;
      }).sort((a, b) => new Date(b.posted_at) - new Date(a.posted_at));
    }

    return announcements;
  },

  /**
   * Get all announcements from database
   */
  getAllAnnouncementsFromDB: async (uid, limit = 500) => {
    try {
      const db = require('../config/firebase').db;
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');

      const snapshot = await userAnnouncementsRef
        .orderBy('posted_at', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        return [];
      }

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      return [];
    }
  },

  /**
   * Store announcements in background with current semester filtering (matching assignments logic)
   */
  backgroundStoreAnnouncements: async (uid, announcements) => {
    try {
      const db = require('../config/firebase').db;
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const batch = db.batch();
      const now = new Date();
      const currentSemester = getCurrentSemester();

      // Filter announcements for current semester only
      const currentSemesterAnnouncements = announcementController.filterBySemester(announcements);

      // Store metadata with freshness information
      const freshUntil = new Date();
      freshUntil.setHours(freshUntil.getHours() + 1); // Fresh for 1 hour

      batch.set(userAnnouncementsRef.doc('_metadata'), {
        lastUpdated: now,
        fresh_until: freshUntil,
        announcementCount: currentSemesterAnnouncements.length,
        totalFetchedCount: announcements.length,
        semester: currentSemester.full,
        optimization_applied: true,
        storage_strategy: 'current_semester_only'
      }, { merge: true });

      // Store only current semester announcements with optimization metadata
      currentSemesterAnnouncements.forEach(announcement => {
        if (announcement.id) {
          batch.set(userAnnouncementsRef.doc(announcement.id.toString()), {
            ...announcement,
            semester: currentSemester.full,
            semester_year: currentSemester.year,
            semester_term: currentSemester.term,
            is_current_semester: true,
            synced_at: now,
            stored_by_optimizer: true
          }, { merge: true });
        }
      });

      await batch.commit();
      
      // Clean up old semester announcements in background
      setImmediate(() => {
        announcementController.cleanupOldSemesterAnnouncements(uid).catch(() => {});
      });

    } catch (error) {
      // Ignore background storage errors
    }
  },

  /**
   * Clean up old semester announcements from database
   */
  cleanupOldSemesterAnnouncements: async (uid) => {
    try {
      const db = require('../config/firebase').db;
      const userAnnouncementsRef = db.collection('users').doc(uid).collection('announcements');
      const currentSemester = getCurrentSemester();
      
      // Find announcements not from current semester
      const snapshot = await userAnnouncementsRef.get();
      const batch = db.batch();
      let cleanupCount = 0;

      snapshot.forEach(doc => {
        if (doc.id !== '_metadata') {
          const announcement = doc.data();
          
          // Only clean up if announcement has semester metadata and is not current semester
          if (announcement.semester && announcement.semester !== currentSemester.full) {
            batch.delete(doc.ref);
            cleanupCount++;
          } else if (!announcement.semester && announcement.posted_at) {
            // Clean up announcements without semester metadata that are old
            try {
              const postedDate = new Date(announcement.posted_at);
              const semesterDateRange = getCurrentSemesterDateRange();
              
              if (postedDate < semesterDateRange.start || postedDate > semesterDateRange.end) {
                batch.delete(doc.ref);
                cleanupCount++;
              }
            } catch (error) {
              // If we can't parse the date, leave the announcement alone
            }
          }
        }
      });

      if (cleanupCount > 0) {
        await batch.commit();
      }
    } catch (error) {
      // Ignore cleanup errors
    }
  }

};

module.exports = announcementController;
