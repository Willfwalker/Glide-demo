const aiRateLimiter = require('../services/aiRateLimiter');

/**
 * AI Rate Limiting Middleware
 * Applies rate limits to AI API endpoints
 */

/**
 * Creates rate limiting middleware for specific API type
 * @param {string} apiType - Type of API (gemini, youtube, google_search, academic_apis)
 * @param {number} cost - Request cost (default: 1)
 * @returns {Function} Express middleware function
 */
function createAIRateLimit(apiType, cost = 1) {
  return async (req, res, next) => {
    try {
      const userId = req.user?.uid || null;
      const userAgent = req.get('User-Agent') || 'unknown';
      const ip = req.ip || req.connection.remoteAddress;

      console.log(`[AI Rate Limit] Checking ${apiType} limit for user: ${userId || 'anonymous'}, IP: ${ip}`);

      // Check rate limits
      const result = await aiRateLimiter.checkRateLimit(apiType, userId, cost);

      // Add rate limit headers
      res.set({
        'X-RateLimit-API': apiType,
        'X-RateLimit-Cost': cost.toString()
      });

      if (result.userLimit) {
        res.set({
          'X-RateLimit-Limit': result.userLimit.limit?.toString() || 'unknown',
          'X-RateLimit-Remaining': result.userLimit.remaining?.toString() || 'unknown',
          'X-RateLimit-Reset': result.userLimit.resetTime || 'unknown'
        });
      }

      if (!result.allowed) {
        console.warn(`[AI Rate Limit] Rate limit exceeded for ${apiType}, user: ${userId || 'anonymous'}`);
        
        // Add retry-after header
        if (result.retryAfter) {
          res.set('Retry-After', result.retryAfter.toString());
        }

        return res.status(429).json({
          error: 'Rate limit exceeded',
          message: `Too many ${apiType} API requests. Please try again later.`,
          retryAfter: result.retryAfter,
          apiType: apiType,
          details: {
            globalLimit: result.globalLimit,
            userLimit: result.userLimit
          }
        });
      }

      // Store rate limit info in request for later use
      req.rateLimitInfo = {
        apiType,
        cost,
        userId,
        result
      };

      console.log(`[AI Rate Limit] ${apiType} request allowed for user: ${userId || 'anonymous'}`);
      next();

    } catch (error) {
      console.error(`[AI Rate Limit] Error checking rate limit for ${apiType}:`, error);
      
      // Fail open - allow request if rate limiter fails
      req.rateLimitInfo = {
        apiType,
        cost,
        userId: req.user?.uid || null,
        error: error.message
      };
      
      next();
    }
  };
}

/**
 * Middleware to record API usage after successful request
 * Should be used after the main request handler
 */
function recordAIUsage() {
  return async (req, res, next) => {
    // Store original res.json to intercept successful responses
    const originalJson = res.json;

    res.json = function(data) {
      // Only record usage for successful responses (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 300 && req.rateLimitInfo) {
        if (req.rateLimitInfo.combined) {
          // Handle combined rate limits
          const { apiConfigs, userId } = req.rateLimitInfo;

          apiConfigs.forEach(config => {
            aiRateLimiter.recordUsage(config.apiType, userId, config.cost)
              .then(() => {
                console.log(`[AI Rate Limit] Recorded ${config.apiType} usage for user: ${userId || 'anonymous'}, cost: ${config.cost}`);
              })
              .catch(error => {
                console.error(`[AI Rate Limit] Failed to record ${config.apiType} usage:`, error);
              });
          });
        } else {
          // Handle single rate limit
          const { apiType, cost, userId } = req.rateLimitInfo;

          // Record usage asynchronously (don't wait)
          aiRateLimiter.recordUsage(apiType, userId, cost)
            .then(() => {
              console.log(`[AI Rate Limit] Recorded ${apiType} usage for user: ${userId || 'anonymous'}, cost: ${cost}`);
            })
            .catch(error => {
              console.error(`[AI Rate Limit] Failed to record ${apiType} usage:`, error);
            });
        }
      }

      // Call original json method
      return originalJson.call(this, data);
    };

    next();
  };
}

/**
 * Create combined rate limiting middleware for multiple APIs
 * @param {Array} apiConfigs - Array of {apiType, cost} objects
 * @returns {Function} Express middleware function
 */
function createCombinedAIRateLimit(apiConfigs) {
  return async (req, res, next) => {
    try {
      const userId = req.user?.uid || null;
      const combinedResults = [];

      // Check all rate limits
      for (const config of apiConfigs) {
        const result = await aiRateLimiter.checkRateLimit(config.apiType, userId, config.cost);
        combinedResults.push({ ...result, apiType: config.apiType, cost: config.cost });

        if (!result.allowed) {
          console.warn(`[AI Rate Limit] Combined rate limit exceeded for ${config.apiType}, user: ${userId || 'anonymous'}`);

          if (result.retryAfter) {
            res.set('Retry-After', result.retryAfter.toString());
          }

          return res.status(429).json({
            error: 'Rate limit exceeded',
            message: `Too many ${config.apiType} API requests. Please try again later.`,
            retryAfter: result.retryAfter,
            apiType: config.apiType,
            details: result
          });
        }
      }

      // Store all rate limit info for later usage recording
      req.rateLimitInfo = {
        combined: true,
        apiConfigs,
        userId,
        results: combinedResults
      };

      console.log(`[AI Rate Limit] Combined request allowed for user: ${userId || 'anonymous'}, APIs: ${apiConfigs.map(c => c.apiType).join(', ')}`);
      next();

    } catch (error) {
      console.error(`[AI Rate Limit] Error checking combined rate limits:`, error);

      // Fail open
      req.rateLimitInfo = {
        combined: true,
        apiConfigs,
        userId: req.user?.uid || null,
        error: error.message
      };

      next();
    }
  };
}

/**
 * Predefined middleware for common AI services
 */
const aiRateLimits = {
  // Gemini AI endpoints (high cost)
  gemini: createAIRateLimit('gemini', 1),
  geminiHeavy: createAIRateLimit('gemini', 2), // For complex operations like document analysis

  // YouTube API endpoints
  youtube: createAIRateLimit('youtube', 1),

  // Google Search API endpoints
  googleSearch: createAIRateLimit('google_search', 1),

  // Academic APIs (arXiv, CrossRef, etc.)
  academicAPIs: createAIRateLimit('academic_apis', 1),

  // Combined rate limits for services that use multiple APIs
  geminiAndYoutube: createCombinedAIRateLimit([
    { apiType: 'gemini', cost: 1 },
    { apiType: 'youtube', cost: 1 }
  ]),

  academicAndSearch: createCombinedAIRateLimit([
    { apiType: 'academic_apis', cost: 1 },
    { apiType: 'google_search', cost: 1 }
  ]),

  // Usage recording middleware
  recordUsage: recordAIUsage()
};

/**
 * Get rate limit status for debugging
 */
async function getRateLimitStatus(req, res) {
  try {
    const userId = req.user?.uid || null;
    const apiType = req.query.apiType || 'gemini';
    
    const stats = await aiRateLimiter.getUsageStats(apiType, userId);
    
    res.json({
      success: true,
      apiType,
      userId: userId || 'anonymous',
      stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting rate limit status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get rate limit status',
      details: error.message
    });
  }
}

module.exports = {
  createAIRateLimit,
  createCombinedAIRateLimit,
  recordAIUsage,
  aiRateLimits,
  getRateLimitStatus
};
