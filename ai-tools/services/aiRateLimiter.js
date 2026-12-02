const redisConfig = require('../config/redis');

/**
 * AI API Rate Limiter Service
 * Implements sliding window rate limiting for AI API calls
 */
class AIRateLimiter {
  constructor() {
    this.redis = null;
    this.fallbackMemoryStore = new Map();
    
    // Rate limit configurations
    this.limits = {
      // Global limits (across all users)
      global: {
        gemini: {
          requests: 1000,      // 1000 requests
          window: 60 * 1000,  // per minute
          burst: 10           // max 10 concurrent
        },
        youtube: {
          requests: 1000,       // 1000 requests  
          window: 60 * 1000,  // per minute
          burst: 5            // max 5 concurrent
        },
        google_search: {
          requests: 1000,      // 100 requests
          window: 60 * 1000, // per minute
          burst: 3            // max 3 concurrent
        },
        academic_apis: {
          requests: 1000,      // 200 requests
          window: 60 * 1000, // per hour
          burst: 5            // max 5 concurrent
        }
      },
      
      // Per-user limits
      user: {
        gemini: {
          requests: 20,       // 20 requests
          window: 60 * 1000,  // per minute
          burst: 3            // max 3 concurrent
        },
        youtube: {
          requests: 10,       // 10 requests
          window: 60 * 1000,  // per minute
          burst: 2            // max 2 concurrent
        },
        google_search: {
          requests: 50,       // 50 requests
          window: 24 * 60 * 60 * 1000, // per day
          burst: 2            // max 2 concurrent
        },
        academic_apis: {
          requests: 30,       // 30 requests
          window: 60 * 60 * 1000, // per hour
          burst: 2            // max 2 concurrent
        }
      }
    };

    this.initializeRedis();
  }

  async initializeRedis() {
    try {
      if (redisConfig.isRedisConnected()) {
        this.redis = redisConfig.getClient();
        console.log('AI Rate Limiter: Redis connected');
      } else {
        console.warn('AI Rate Limiter: Redis not available, using memory fallback');
      }
    } catch (error) {
      console.error('AI Rate Limiter: Redis initialization failed:', error);
    }
  }

  /**
   * Check if request is allowed under rate limits
   * @param {string} apiType - Type of API (gemini, youtube, google_search, academic_apis)
   * @param {string} userId - User ID (optional for global limits)
   * @param {number} cost - Request cost (default: 1)
   * @returns {Promise<Object>} Rate limit result
   */
  async checkRateLimit(apiType, userId = null, cost = 1) {
    try {
      const results = {
        allowed: true,
        globalLimit: null,
        userLimit: null,
        retryAfter: null,
        remaining: null
      };

      // Check global limits
      const globalResult = await this.checkLimit('global', apiType, 'global', cost);
      results.globalLimit = globalResult;

      if (!globalResult.allowed) {
        results.allowed = false;
        results.retryAfter = globalResult.retryAfter;
        return results;
      }

      // Check user limits if userId provided
      if (userId) {
        const userResult = await this.checkLimit('user', apiType, userId, cost);
        results.userLimit = userResult;

        if (!userResult.allowed) {
          results.allowed = false;
          results.retryAfter = userResult.retryAfter;
          return results;
        }

        results.remaining = userResult.remaining;
      }

      return results;
    } catch (error) {
      console.error('Rate limit check failed:', error);
      // Fail open - allow request if rate limiter fails
      return { allowed: true, error: error.message };
    }
  }

  /**
   * Record API usage after successful request
   * @param {string} apiType - Type of API
   * @param {string} userId - User ID (optional)
   * @param {number} cost - Request cost
   */
  async recordUsage(apiType, userId = null, cost = 1) {
    try {
      // Record global usage
      await this.recordUsageForScope('global', apiType, 'global', cost);

      // Record user usage if userId provided
      if (userId) {
        await this.recordUsageForScope('user', apiType, userId, cost);
      }
    } catch (error) {
      console.error('Failed to record API usage:', error);
      // Don't throw - this is non-critical
    }
  }

  /**
   * Check rate limit for specific scope
   * @private
   */
  async checkLimit(scope, apiType, identifier, cost) {
    const config = this.limits[scope][apiType];
    if (!config) {
      return { allowed: true, remaining: null };
    }

    const key = `rate_limit:${scope}:${apiType}:${identifier}`;
    const now = Date.now();
    const windowStart = now - config.window;

    if (this.redis) {
      return await this.checkLimitRedis(key, config, now, windowStart, cost);
    } else {
      return await this.checkLimitMemory(key, config, now, windowStart, cost);
    }
  }

  /**
   * Check rate limit using Redis
   * @private
   */
  async checkLimitRedis(key, config, now, windowStart, cost) {
    const pipeline = this.redis.pipeline();
    
    // Remove expired entries
    pipeline.zremrangebyscore(key, 0, windowStart);
    
    // Count current requests in window
    pipeline.zcard(key);
    
    // Set expiry
    pipeline.expire(key, Math.ceil(config.window / 1000));
    
    const results = await pipeline.exec();
    const currentCount = results[1][1];

    if (currentCount + cost > config.requests) {
      const oldestEntry = await this.redis.zrange(key, 0, 0, 'WITHSCORES');
      const retryAfter = oldestEntry.length > 0 
        ? Math.ceil((parseInt(oldestEntry[1]) + config.window - now) / 1000)
        : Math.ceil(config.window / 1000);

      return {
        allowed: false,
        remaining: Math.max(0, config.requests - currentCount),
        retryAfter
      };
    }

    return {
      allowed: true,
      remaining: config.requests - currentCount - cost
    };
  }

  /**
   * Check rate limit using memory fallback
   * @private
   */
  async checkLimitMemory(key, config, now, windowStart, cost) {
    if (!this.fallbackMemoryStore.has(key)) {
      this.fallbackMemoryStore.set(key, []);
    }

    const requests = this.fallbackMemoryStore.get(key);
    
    // Remove expired entries
    const validRequests = requests.filter(timestamp => timestamp > windowStart);
    this.fallbackMemoryStore.set(key, validRequests);

    if (validRequests.length + cost > config.requests) {
      const retryAfter = validRequests.length > 0
        ? Math.ceil((validRequests[0] + config.window - now) / 1000)
        : Math.ceil(config.window / 1000);

      return {
        allowed: false,
        remaining: Math.max(0, config.requests - validRequests.length),
        retryAfter
      };
    }

    return {
      allowed: true,
      remaining: config.requests - validRequests.length - cost
    };
  }

  /**
   * Record usage for specific scope
   * @private
   */
  async recordUsageForScope(scope, apiType, identifier, cost) {
    const key = `rate_limit:${scope}:${apiType}:${identifier}`;
    const now = Date.now();

    if (this.redis) {
      // Add timestamps for each unit of cost
      const pipeline = this.redis.pipeline();
      for (let i = 0; i < cost; i++) {
        pipeline.zadd(key, now + i, `${now}_${i}`);
      }
      await pipeline.exec();
    } else {
      // Memory fallback
      if (!this.fallbackMemoryStore.has(key)) {
        this.fallbackMemoryStore.set(key, []);
      }
      const requests = this.fallbackMemoryStore.get(key);
      for (let i = 0; i < cost; i++) {
        requests.push(now + i);
      }
    }
  }

  /**
   * Get current usage statistics
   * @param {string} apiType - Type of API
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Object>} Usage statistics
   */
  async getUsageStats(apiType, userId = null) {
    try {
      const stats = {
        global: await this.getScopeStats('global', apiType, 'global'),
        user: userId ? await this.getScopeStats('user', apiType, userId) : null
      };
      return stats;
    } catch (error) {
      console.error('Failed to get usage stats:', error);
      return { error: error.message };
    }
  }

  /**
   * Get usage statistics for specific scope
   * @private
   */
  async getScopeStats(scope, apiType, identifier) {
    const config = this.limits[scope][apiType];
    if (!config) return null;

    const key = `rate_limit:${scope}:${apiType}:${identifier}`;
    const now = Date.now();
    const windowStart = now - config.window;

    let currentCount = 0;

    if (this.redis) {
      await this.redis.zremrangebyscore(key, 0, windowStart);
      currentCount = await this.redis.zcard(key);
    } else {
      if (this.fallbackMemoryStore.has(key)) {
        const requests = this.fallbackMemoryStore.get(key);
        const validRequests = requests.filter(timestamp => timestamp > windowStart);
        this.fallbackMemoryStore.set(key, validRequests);
        currentCount = validRequests.length;
      }
    }

    return {
      used: currentCount,
      limit: config.requests,
      remaining: Math.max(0, config.requests - currentCount),
      resetTime: new Date(now + config.window).toISOString(),
      windowMs: config.window
    };
  }
}

// Export singleton instance
module.exports = new AIRateLimiter();
