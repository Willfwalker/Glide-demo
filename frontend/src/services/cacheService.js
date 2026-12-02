'use client';

/**
 * Centralized caching service for calendar and assignment data
 * Provides intelligent caching with TTL and automatic invalidation
 */
class CacheService {
  constructor() {
    this.cache = new Map();
    this.defaultTTL = 5 * 60 * 1000; // 5 minutes
    this.listeners = new Map(); // Event listeners for cache invalidation
  }

  /**
   * Generate cache key from parameters
   */
  generateKey(prefix, params = {}) {
    const paramString = Object.keys(params)
      .sort()
      .map(key => `${key}:${params[key]}`)
      .join('|');
    return `${prefix}${paramString ? `_${paramString}` : ''}`;
  }

  /**
   * Set cache entry with TTL
   */
  set(key, data, ttl = this.defaultTTL) {
    const entry = {
      data,
      timestamp: Date.now(),
      ttl,
      expires: Date.now() + ttl
    };
    
    this.cache.set(key, entry);
    
    // Auto-cleanup expired entry
    setTimeout(() => {
      this.delete(key);
    }, ttl);

    return entry;
  }

  /**
   * Get cache entry if not expired
   */
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  /**
   * Check if cache entry exists and is valid
   */
  has(key) {
    return this.get(key) !== null;
  }

  /**
   * Delete cache entry
   */
  delete(key) {
    const deleted = this.cache.delete(key);
    if (deleted) {
    }
    return deleted;
  }

  /**
   * Clear cache entries matching pattern
   */
  clear(pattern = null) {
    if (!pattern) {
      const size = this.cache.size;
      this.cache.clear();
      return size;
    }

    const keysToDelete = [];
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.delete(key));
    return keysToDelete.length;
  }



  /**
   * Get or set cached data with automatic fetching
   */
  async getOrSet(key, fetchFn, ttl = this.defaultTTL) {
    // Try to get from cache first
    const cached = this.get(key);
    if (cached !== null) {
      return cached;
    }

    
    try {
      // Fetch fresh data
      const data = await fetchFn();
      
      // Cache the result
      this.set(key, data, ttl);
      
      return data;
    } catch (error) {
      console.error(`[CACHE] Fetch error for ${key}:`, error);
      throw error;
    }
  }

  /**
   * Invalidate cache entries for a user when data changes
   */
  invalidateUser(userId) {
    this.clear(`assignments_${userId}`);
    this.clear(`events_${userId}`);
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const stats = {
      totalEntries: this.cache.size,
      entries: {},
      memoryUsage: 0
    };

    for (const [key, entry] of this.cache.entries()) {
      stats.entries[key] = {
        age: Date.now() - entry.timestamp,
        ttl: entry.ttl,
        expires: new Date(entry.expires),
        size: JSON.stringify(entry.data).length
      };
      stats.memoryUsage += stats.entries[key].size;
    }

    return stats;
  }

  /**
   * Add event listener for cache events
   */
  addEventListener(event, listener) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(listener);
  }

  /**
   * Emit cache event to listeners
   */
  emit(event, data) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`[CACHE] Error in event listener:`, error);
        }
      });
    }
  }
}

// Create singleton instance
export const cacheService = new CacheService();

// Helper functions for common cache operations
export const cacheKeys = {
  assignments: (userId, options = {}) =>
    cacheService.generateKey(`assignments_${userId}`, options),
  events: (userId, options = {}) =>
    cacheService.generateKey(`events_${userId}`, options),
  courses: (userId, options = {}) =>
    cacheService.generateKey(`courses_${userId}`, options)
};

export default cacheService;