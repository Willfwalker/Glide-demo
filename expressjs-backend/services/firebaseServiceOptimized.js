const { db, auth } = require('../config/firebase');

/**
 * Optimized Firebase Service with caching and performance improvements
 * Target: Reduce dashboard load time from 21s to under 3-5s
 */
const firebaseServiceOptimized = {
  /**
   * In-memory cache for metadata and courses
   * Key: uid, Value: { metadata, courses, fetchedAt }
   */
  _cache: new Map(),
  
  /**
   * Cache TTL settings (in milliseconds)
   */
  _cacheTTL: {
    metadata: 30000,   // 30 seconds for metadata
    courses: 60000,    // 60 seconds for courses data
    stale: 300000      // 5 minutes for stale data (used when refresh fails)
  },
  
  /**
   * Performance tracking
   */
  _performanceStats: new Map(),
  
  /**
   * Track performance for monitoring
   */
  _trackPerformance(operation, duration) {
    if (!this._performanceStats.has(operation)) {
      this._performanceStats.set(operation, []);
    }
    const stats = this._performanceStats.get(operation);
    stats.push(duration);
    // Keep only last 100 measurements
    if (stats.length > 100) {
      stats.shift();
    }
  },
  
  /**
   * Get average performance for an operation
   */
  getAveragePerformance(operation) {
    const stats = this._performanceStats.get(operation);
    if (!stats || stats.length === 0) return 0;
    return stats.reduce((a, b) => a + b, 0) / stats.length;
  },
  
  /**
   * Clear cache for a specific user
   */
  clearUserCache(uid) {
    this._cache.delete(uid);
    console.log(`[CACHE] Cleared cache for user ${uid}`);
  },
  
  /**
   * Clear all cache (useful for maintenance)
   */
  clearAllCache() {
    this._cache.clear();
    console.log('[CACHE] Cleared all cache');
  },
  
  /**
   * Get cache entry if valid
   */
  _getCacheEntry(uid, type = 'courses') {
    const cached = this._cache.get(uid);
    if (!cached) return null;
    
    const now = Date.now();
    const age = now - cached.fetchedAt;
    const ttl = this._cacheTTL[type] || this._cacheTTL.courses;
    
    // Check if cache is still valid
    if (age <= ttl) {
      return cached;
    }
    
    // Check if we can use stale data (within 5 minutes)
    if (age <= this._cacheTTL.stale) {
      cached.isStale = true;
      return cached;
    }
    
    // Cache is too old, remove it
    this._cache.delete(uid);
    return null;
  },
  
  /**
   * Set cache entry
   */
  _setCacheEntry(uid, data) {
    this._cache.set(uid, {
      ...data,
      fetchedAt: Date.now()
    });
  },
  
  /**
   * OPTIMIZED: Check if courses data is fresh with caching
   * Returns both freshness status and metadata to avoid duplicate reads
   */
  isCoursesDataFresh: async function(uid) {
    const startTime = Date.now();
    
    try {
      // Step 1: Check in-memory cache first
      const cached = this._getCacheEntry(uid, 'metadata');
      if (cached && cached.metadata) {
        const isFresh = this._checkFreshness(cached.metadata);
        const duration = Date.now() - startTime;
        this._trackPerformance('freshness_check_cached', duration);
        console.log(`[OPTIMIZED] Freshness from cache (${duration}ms): ${isFresh ? 'FRESH' : 'STALE'}`);
        return { isFresh, metadata: cached.metadata, fromCache: true };
      }
      
      // Step 2: Fetch from Firestore (single read operation)
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const metaDoc = await userCoursesRef.doc('_metadata').get();
      
      if (!metaDoc.exists) {
        const duration = Date.now() - startTime;
        this._trackPerformance('freshness_check_no_meta', duration);
        console.log(`[OPTIMIZED] No metadata (${duration}ms) - data is STALE`);
        return { isFresh: false, metadata: null, fromCache: false };
      }
      
      const metadata = metaDoc.data();
      
      // Update cache with metadata
      const cacheEntry = this._cache.get(uid) || {};
      this._setCacheEntry(uid, { ...cacheEntry, metadata });
      
      const isFresh = this._checkFreshness(metadata);
      const duration = Date.now() - startTime;
      this._trackPerformance('freshness_check_firestore', duration);
      console.log(`[OPTIMIZED] Freshness from Firestore (${duration}ms): ${isFresh ? 'FRESH' : 'STALE'}`);
      
      return { isFresh, metadata, fromCache: false };
    } catch (error) {
      console.error('[OPTIMIZED] Error checking freshness:', error);
      const duration = Date.now() - startTime;
      this._trackPerformance('freshness_check_error', duration);
      return { isFresh: false, metadata: null, fromCache: false, error: error.message };
    }
  },
  
  /**
   * Helper to check if metadata indicates fresh data
   */
  _checkFreshness(metadata) {
    if (!metadata || !metadata.fresh_until) {
      return false;
    }
    const now = new Date();
    const freshUntil = metadata.fresh_until?.toDate ? 
      metadata.fresh_until.toDate() : 
      new Date(metadata.fresh_until);
    return now < freshUntil;
  },
  
  /**
   * OPTIMIZED: Get current courses with aggressive caching and batching
   */
  getCurrentCoursesFromDB: async function(uid, options = {}) {
    const startTime = Date.now();
    const { skipCache = false, includeStale = true } = options;
    
    try {
      // Step 1: Try to serve from memory cache
      if (!skipCache) {
        const cached = this._getCacheEntry(uid, 'courses');
        if (cached && cached.courses) {
          const duration = Date.now() - startTime;
          this._trackPerformance('courses_fetch_cached', duration);
          
          if (!cached.isStale) {
            console.log(`[OPTIMIZED] Returning ${cached.courses.length} courses from cache (${duration}ms)`);
            return cached.courses;
          } else if (includeStale) {
            console.log(`[OPTIMIZED] Returning ${cached.courses.length} STALE courses from cache (${duration}ms)`);
            // Trigger background refresh but don't wait
            this._triggerBackgroundRefresh(uid);
            return cached.courses;
          }
        }
      }
      
      // Step 2: Fetch from Firestore with optimized query
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      
      // Try to use indexed query first
      let courses = await this._fetchCoursesOptimized(userCoursesRef);
      
      if (!courses) {
        // Fallback to unindexed query if needed
        courses = await this._fetchCoursesUnindexed(userCoursesRef);
      }
      
      // Update cache
      const cacheEntry = this._cache.get(uid) || {};
      this._setCacheEntry(uid, { ...cacheEntry, courses });
      
      const duration = Date.now() - startTime;
      this._trackPerformance('courses_fetch_firestore', duration);
      console.log(`[OPTIMIZED] Retrieved ${courses.length} courses from Firestore (${duration}ms)`);
      
      return courses;
    } catch (error) {
      console.error('[OPTIMIZED] Error fetching courses:', error);
      const duration = Date.now() - startTime;
      this._trackPerformance('courses_fetch_error', duration);
      
      // Try to return stale data if available
      const cached = this._cache.get(uid);
      if (cached && cached.courses && includeStale) {
        console.log('[OPTIMIZED] Returning stale courses due to error');
        return cached.courses;
      }
      
      return [];
    }
  },
  
  /**
   * Fetch courses with optimized indexed query
   */
  async _fetchCoursesOptimized(userCoursesRef) {
    try {
      const snapshot = await userCoursesRef
        .where('status', '==', 'current')
        .orderBy('stored_at', 'desc')
        .limit(25)
        .get();
      
      if (snapshot.empty) {
        return [];
      }
      
      return snapshot.docs.map(doc => this._processDocData(doc.data()));
    } catch (error) {
      if (error.code === 9 || error.message?.includes('index')) {
        console.log('[OPTIMIZED] Index not available, will use fallback');
        return null;
      }
      throw error;
    }
  },
  
  /**
   * Fallback: Fetch courses without index (in-memory filtering)
   */
  async _fetchCoursesUnindexed(userCoursesRef) {
    console.log('[OPTIMIZED] Using unindexed query with in-memory filtering');
    
    const snapshot = await userCoursesRef.get();
    
    if (snapshot.empty) {
      return [];
    }
    
    const courses = [];
    snapshot.forEach(doc => {
      if (doc.id !== '_metadata') {
        const data = this._processDocData(doc.data());
        if (data.status === 'current') {
          courses.push(data);
        }
      }
    });
    
    // Sort by stored_at descending
    courses.sort((a, b) => {
      const aTime = a.stored_at || new Date(0);
      const bTime = b.stored_at || new Date(0);
      return bTime - aTime;
    });
    
    return courses;
  },
  
  /**
   * Process document data (convert timestamps, etc.)
   */
  _processDocData(data) {
    if (!data) return data;
    
    // Convert Firestore timestamps to JS dates
    if (data.stored_at?.toDate) {
      data.stored_at = data.stored_at.toDate();
    }
    if (data.updated_at?.toDate) {
      data.updated_at = data.updated_at.toDate();
    }
    if (data.updatedAt?.toDate) {
      data.updatedAt = data.updatedAt.toDate();
    }
    if (data.lastSyncedAt?.toDate) {
      data.lastSyncedAt = data.lastSyncedAt.toDate();
    }
    
    return data;
  },
  
  /**
   * Trigger background refresh (fire and forget)
   */
  _triggerBackgroundRefresh(uid) {
    // Use setImmediate to run after current operation
    setImmediate(async () => {
      try {
        console.log(`[BACKGROUND] Starting refresh for user ${uid}`);
        // This would trigger the actual refresh logic
        // Implemented in the controller
      } catch (error) {
        console.error('[BACKGROUND] Refresh failed:', error);
      }
    });
  },
  
  /**
   * OPTIMIZED: Store courses with batching and cache invalidation
   */
  storeCoursesWithFreshness: async function(uid, courses) {
    const startTime = Date.now();
    
    try {
      if (!uid || !Array.isArray(courses)) {
        console.warn('Invalid parameters for storeCoursesWithFreshness');
        return { success: false, error: 'Invalid parameters' };
      }
      
      // Clear cache before update to ensure fresh data on next read
      this.clearUserCache(uid);
      
      const userCoursesRef = db.collection('users').doc(uid).collection('courses');
      const batch = db.batch();
      const now = new Date();
      
      // Process courses in batch
      const processedCourses = [];
      for (const course of courses) {
        if (!course.id) continue;
        
        const endDate = course.end_at ? new Date(course.end_at) : null;
        const isCurrent = endDate ? endDate > now : true;
        
        const enhancedCourse = {
          // Core fields
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term ? (course.term.name || course.term) : null,
          start_at: course.start_at,
          end_at: course.end_at,
          status: isCurrent ? 'current' : 'past',
          
          // Additional Canvas data (only include if present)
          ...(course.account_id && { account_id: course.account_id }),
          ...(course.uuid && { uuid: course.uuid }),
          ...(course.enrollments && { enrollments: course.enrollments }),
          ...(course.teachers && { teachers: course.teachers }),
          ...(course.total_scores && { total_scores: course.total_scores }),
          
          // Metadata
          stored_at: now,
          updated_at: now
        };
        
        processedCourses.push(enhancedCourse);
        const courseRef = userCoursesRef.doc(course.id.toString());
        batch.set(courseRef, enhancedCourse);
      }
      
      // Update metadata with freshness info
      const metadataRef = userCoursesRef.doc('_metadata');
      const freshUntil = new Date(Date.now() + 20 * 60 * 1000); // 20 minutes
      
      batch.set(metadataRef, {
        last_updated: now,
        fresh_until: freshUntil,
        total_courses: courses.length,
        current_courses: processedCourses.filter(c => c.status === 'current').length
      }, { merge: true });
      
      // Commit batch
      await batch.commit();
      
      // Pre-populate cache with the data we just stored
      this._setCacheEntry(uid, {
        metadata: {
          last_updated: now,
          fresh_until: freshUntil,
          total_courses: courses.length
        },
        courses: processedCourses.filter(c => c.status === 'current')
      });
      
      const duration = Date.now() - startTime;
      this._trackPerformance('courses_store', duration);
      console.log(`[OPTIMIZED] Stored ${courses.length} courses in ${duration}ms`);
      
      return { 
        success: true, 
        courseCount: courses.length,
        duration 
      };
    } catch (error) {
      console.error('[OPTIMIZED] Error storing courses:', error);
      const duration = Date.now() - startTime;
      this._trackPerformance('courses_store_error', duration);
      return { 
        success: false, 
        error: error.message,
        duration 
      };
    }
  },
  
  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    const stats = {};
    for (const [operation, measurements] of this._performanceStats) {
      if (measurements.length > 0) {
        const sorted = [...measurements].sort((a, b) => a - b);
        stats[operation] = {
          count: measurements.length,
          average: Math.round(measurements.reduce((a, b) => a + b, 0) / measurements.length),
          median: Math.round(sorted[Math.floor(sorted.length / 2)]),
          min: Math.round(Math.min(...measurements)),
          max: Math.round(Math.max(...measurements)),
          last: Math.round(measurements[measurements.length - 1])
        };
      }
    }
    return stats;
  },
  
  /**
   * Get cache status
   */
  getCacheStatus() {
    const status = {
      entries: this._cache.size,
      users: []
    };
    
    for (const [uid, entry] of this._cache) {
      const age = Date.now() - entry.fetchedAt;
      status.users.push({
        uid,
        hasMetadata: !!entry.metadata,
        hasCourses: !!(entry.courses && entry.courses.length > 0),
        courseCount: entry.courses?.length || 0,
        ageMs: age,
        ageSeconds: Math.round(age / 1000),
        isStale: age > this._cacheTTL.courses
      });
    }
    
    return status;
  },
  
  /**
   * Copy over the getCanvasCredentials method from original service
   */
  getCanvasCredentials: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      const userData = userDoc.data();
      let credentials = null;

      // Check for credentials in both formats
      if (userData.canvas_credentials) {
        credentials = {
          canvasUrl: userData.canvas_credentials.canvas_url,
          canvasApiKey: userData.canvas_credentials.api_key
        };
      } else if (userData.canvasCredentials) {
        credentials = {
          canvasUrl: userData.canvasCredentials.url,
          canvasApiKey: userData.canvasCredentials.apiKey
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
  }
};

module.exports = firebaseServiceOptimized;