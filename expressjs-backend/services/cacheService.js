const NodeCache = require('node-cache');

// TEST MODE: Disable all caching to prevent data conflicts between test accounts
const CACHE_DISABLED = true;

class CacheService {
  constructor() {
    // Different TTL for different data types
    this.userCache = new NodeCache({ stdTTL: 300 }); // 5 minutes for user data
    this.coursesCache = new NodeCache({ stdTTL: 600 }); // 10 minutes for courses
    this.assignmentsCache = new NodeCache({ stdTTL: 300 }); // 5 minutes for assignments
    this.announcementsCache = new NodeCache({ stdTTL: 300 }); // 5 minutes for announcements
    this.gradesCache = new NodeCache({ stdTTL: 300 }); // 5 minutes for grades
    this.submissionsCache = new NodeCache({ stdTTL: 180 }); // 3 minutes for submissions
    this.dashboardCache = new NodeCache({ stdTTL: 300 }); // 5 minutes for dashboard
    this.credentialsCache = new NodeCache({ stdTTL: 1800 }); // 30 minutes for credentials

    // Track cache statistics
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0
    };

    // Track endpoint calls and performance
    this.endpointStats = new Map();
    this.recentActivity = [];
    this.maxRecentActivity = 100; // Keep last 100 activities
  }

  /**
   * Get cached data or fetch from source function
   * @param {string} cacheType - Type of cache to use (user, courses, assignments, grades, submissions, dashboard)
   * @param {string} key - Cache key
   * @param {Function} fetchFunction - Async function to fetch data if not cached
   * @param {number} ttl - Optional TTL override in seconds
   * @returns {Promise<any>} - Cached or fetched data
   */
  async getCachedOrFetch(cacheType, key, fetchFunction, ttl = null, trackingInfo = null) {
    const startTime = Date.now();

    // TEST MODE: Skip cache entirely when disabled
    if (CACHE_DISABLED) {
      const data = await fetchFunction();
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, Date.now() - startTime, trackingInfo.userId);
      }
      return data;
    }

    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      const data = await fetchFunction();
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, Date.now() - startTime, trackingInfo.userId);
      }
      return data;
    }

    // Try to get from cache
    const cached = cache.get(key);

    if (cached !== undefined) {
      this.stats.hits++;
      const responseTime = Date.now() - startTime;
      
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, true, responseTime, trackingInfo.userId);
      }

      return cached;
    }

    // Cache miss - fetch data
    this.stats.misses++;
    
    try {
      const data = await fetchFunction();
      const responseTime = Date.now() - startTime;

      // Store in cache
      if (data !== null && data !== undefined) {
        const success = ttl ? cache.set(key, data, ttl) : cache.set(key, data);
        if (success) {
          this.stats.sets++;
                  }
      }

      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, responseTime, trackingInfo.userId);
      }

      return data;
    } catch (error) {
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, Date.now() - startTime, trackingInfo.userId);
      }
      throw error;
    }
  }

  /**
   * Get cached data or fetch from source function with metadata
   * @param {string} cacheType - Type of cache to use (user, courses, assignments, grades, submissions, dashboard)
   * @param {string} key - Cache key
   * @param {Function} fetchFunction - Async function to fetch data if not cached
   * @param {number} ttl - Optional TTL override in seconds
   * @returns {Promise<{data: any, cacheInfo: object}>} - Data with cache metadata
   */
  async getCachedOrFetchWithMeta(cacheType, key, fetchFunction, ttl = null, trackingInfo = null) {
    const startTime = Date.now();
    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      const data = await fetchFunction();
      const responseTime = Date.now() - startTime;
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, responseTime, trackingInfo.userId);
      }
      return {
        data,
        cacheInfo: {
          source: 'api',
          hit: false,
          timing: {
            totalTimeMs: responseTime,
            totalTimeSec: (responseTime / 1000).toFixed(2),
            formattedTime: this.formatTime(responseTime)
          }
        }
      };
    }

    // Try to get from cache
    const cached = cache.get(key);

    if (cached !== undefined) {
      this.stats.hits++;
      const responseTime = Date.now() - startTime;
      
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, true, responseTime, trackingInfo.userId);
      }

      return {
        data: cached,
        cacheInfo: {
          source: 'cache',
          hit: true,
          timing: {
            totalTimeMs: responseTime,
            totalTimeSec: (responseTime / 1000).toFixed(2),
            formattedTime: this.formatTime(responseTime)
          }
        }
      };
    }

    // Cache miss - fetch data
    this.stats.misses++;
    
    try {
      const data = await fetchFunction();
      const responseTime = Date.now() - startTime;

      // Store in cache
      if (data !== null && data !== undefined) {
        const success = ttl ? cache.set(key, data, ttl) : cache.set(key, data);
        if (success) {
          this.stats.sets++;
                  }
      }

      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, responseTime, trackingInfo.userId);
      }

      return {
        data,
        cacheInfo: {
          source: 'api',
          hit: false,
          timing: {
            totalTimeMs: responseTime,
            totalTimeSec: (responseTime / 1000).toFixed(2),
            formattedTime: this.formatTime(responseTime)
          }
        }
      };
    } catch (error) {
      console.error(`Error fetching data for ${cacheType}:${key}:`, error.message);
      if (trackingInfo) {
        this.trackEndpointCall(trackingInfo.endpoint, trackingInfo.method, false, Date.now() - startTime, trackingInfo.userId);
      }
      throw error;
    }
  }

  /**
   * Format time in a human-readable format
   * @param {number} ms - Time in milliseconds
   * @returns {string} - Formatted time string
   */
  formatTime(ms) {
    if (ms < 1000) {
      return `${ms}ms`;
    } else if (ms < 60000) {
      return `${(ms / 1000).toFixed(1)}s`;
    } else {
      const minutes = Math.floor(ms / 60000);
      const seconds = ((ms % 60000) / 1000).toFixed(1);
      return `${minutes}m ${seconds}s`;
    }
  }

  /**
   * Get cache by type
   * @param {string} type - Cache type
   * @returns {NodeCache|null} - Cache instance
   */
  getCacheByType(type) {
    const cacheMap = {
      'user': this.userCache,
      'courses': this.coursesCache,
      'assignments': this.assignmentsCache,
      'announcements': this.announcementsCache,
      'grades': this.gradesCache,
      'submissions': this.submissionsCache,
      'dashboard': this.dashboardCache,
      'credentials': this.credentialsCache
    };

    return cacheMap[type] || null;
  }

  /**
   * Invalidate all cache for a specific user
   * @param {string} uid - User ID
   */
  invalidateUserCache(uid) {
    let totalDeleted = 0;

    // Invalidate from all caches
    const caches = [
      this.userCache,
      this.coursesCache,
      this.assignmentsCache,
      this.announcementsCache,
      this.gradesCache,
      this.submissionsCache,
      this.dashboardCache,
      this.credentialsCache
    ];

    caches.forEach(cache => {
      const keys = cache.keys();
      keys.forEach(key => {
        if (key.includes(uid)) {
          cache.del(key);
          totalDeleted++;
        }
      });
    });

    this.stats.deletes += totalDeleted;
  }

  /**
   * Invalidate specific cache type for a user
   * @param {string} cacheType - Type of cache to invalidate
   * @param {string} uid - User ID
   */
  invalidateSpecificCache(cacheType, uid) {
    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      console.error(`Invalid cache type: ${cacheType}`);
      return;
    }

    const keys = cache.keys();
    let deleted = 0;

    keys.forEach(key => {
      if (key.includes(uid)) {
        cache.del(key);
        deleted++;
      }
    });

    this.stats.deletes += deleted;
  }

  /**
   * Invalidate a specific cache entry by key
   * @param {string} cacheType - Type of cache to invalidate
   * @param {string} key - Specific cache key to invalidate
   */
  invalidateCache(cacheType, key) {
    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      console.error(`Invalid cache type: ${cacheType}`);
      return;
    }

    const deleted = cache.del(key);
    if (deleted) {
      this.stats.deletes += 1;
    }
  }

  /**
   * Get a specific value from cache (without fetching)
   * @param {string} cacheType - Type of cache
   * @param {string} key - Cache key
   * @returns {any|undefined} - Cached value or undefined
   */
  get(cacheType, key) {
    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      console.error(`Invalid cache type: ${cacheType}`);
      return undefined;
    }

    const value = cache.get(key);

    if (value !== undefined) {
      this.stats.hits++;
          } else {
      this.stats.misses++;
    }

    return value;
  }

  /**
   * Set a value in cache
   * @param {string} cacheType - Type of cache
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Optional TTL in seconds
   * @returns {boolean} - Success status
   */
  set(cacheType, key, value, ttl = null) {
    const cache = this.getCacheByType(cacheType);

    if (!cache) {
      return false;
    }

    const success = ttl ? cache.set(key, value, ttl) : cache.set(key, value);

    if (success) {
      this.stats.sets++;
    }

    return success;
  }

  /**
   * Clear all caches
   */
  clearAll() {
    this.userCache.flushAll();
    this.coursesCache.flushAll();
    this.assignmentsCache.flushAll();
    this.gradesCache.flushAll();
    this.submissionsCache.flushAll();
    this.dashboardCache.flushAll();
    this.credentialsCache.flushAll();
  }

  /**
   * Get cache statistics
   * @returns {Object} - Cache statistics
   */
  getStats() {
    const hitRate = this.stats.hits + this.stats.misses > 0
      ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(2)
      : 0;

    return {
      ...this.stats,
      hitRate: `${hitRate}%`,
      totalEntries: this.getTotalEntries()
    };
  }

  /**
   * Get total number of cached entries across all caches
   * @returns {number} - Total cached entries
   */
  getTotalEntries() {
    return this.userCache.keys().length +
           this.coursesCache.keys().length +
           this.assignmentsCache.keys().length +
           this.gradesCache.keys().length +
           this.submissionsCache.keys().length +
           this.dashboardCache.keys().length +
           this.credentialsCache.keys().length;
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0
    };
    this.endpointStats.clear();
    this.recentActivity = [];
  }

  /**
   * Track endpoint call
   * @param {string} endpoint - Endpoint path
   * @param {string} method - HTTP method
   * @param {boolean} cacheHit - Whether it was a cache hit
   * @param {number} responseTime - Response time in ms
   * @param {string} userId - User ID (optional)
   */
  trackEndpointCall(endpoint, method, cacheHit, responseTime, userId = null) {
    const key = `${method} ${endpoint}`;

    if (!this.endpointStats.has(key)) {
      this.endpointStats.set(key, {
        endpoint,
        method,
        totalCalls: 0,
        cacheHits: 0,
        cacheMisses: 0,
        totalResponseTime: 0,
        avgResponseTime: 0,
        lastCalled: null
      });
    }

    const stats = this.endpointStats.get(key);
    stats.totalCalls++;
    stats.totalResponseTime += responseTime;
    stats.avgResponseTime = Math.round(stats.totalResponseTime / stats.totalCalls);
    stats.lastCalled = new Date().toISOString();

    if (cacheHit) {
      stats.cacheHits++;
    } else {
      stats.cacheMisses++;
    }

    // Add to recent activity
    this.recentActivity.unshift({
      timestamp: new Date().toISOString(),
      endpoint,
      method,
      cacheHit,
      responseTime,
      userId,
      id: Date.now() + Math.random() // Simple unique ID
    });

    // Keep only recent activities
    if (this.recentActivity.length > this.maxRecentActivity) {
      this.recentActivity = this.recentActivity.slice(0, this.maxRecentActivity);
    }
  }

  /**
   * Get endpoint statistics
   * @returns {Object} - Endpoint statistics
   */
  getEndpointStats() {
    const endpoints = Array.from(this.endpointStats.values())
      .sort((a, b) => new Date(b.lastCalled) - new Date(a.lastCalled));

    return {
      endpoints,
      totalEndpoints: endpoints.length,
      totalCalls: endpoints.reduce((sum, ep) => sum + ep.totalCalls, 0),
      totalCacheHits: endpoints.reduce((sum, ep) => sum + ep.cacheHits, 0),
      totalCacheMisses: endpoints.reduce((sum, ep) => sum + ep.cacheMisses, 0)
    };
  }

  /**
   * Get recent activity
   * @param {number} limit - Number of recent activities to return
   * @returns {Array} - Recent activities
   */
  getRecentActivity(limit = 20) {
    return this.recentActivity.slice(0, limit);
  }

  /**
   * Get comprehensive monitoring data
   * @returns {Object} - Complete monitoring data
   */
  getMonitoringData() {
    const endpointStats = this.getEndpointStats();
    const recentActivity = this.getRecentActivity(50);
    const overallHitRate = this.stats.hits + this.stats.misses > 0
      ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(2)
      : 0;

    return {
      timestamp: new Date().toISOString(),
      cacheStats: {
        ...this.stats,
        hitRate: `${overallHitRate}%`,
        totalEntries: this.getTotalEntries()
      },
      endpointStats,
      recentActivity,
      phase1Status: {
        enabled: true,
        optimizationsActive: 4,
        totalOptimizations: 4,
        version: '1.0.0',
        optimizations: [
          'In-Memory Caching (NodeCache)',
          'Batch Write Operations',
          'Delta Updates',
          'Controller Cache Integration'
        ]
      }
    };
  }
}

// Export singleton instance
module.exports = new CacheService();