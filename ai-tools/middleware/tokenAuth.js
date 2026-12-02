const axios = require('axios');
const env = require('../config/env');
const { getTokenCost } = require('../config/tokenCosts');

/**
 * Token Authentication Middleware
 * Verifies user has sufficient tokens and deducts them via Express backend API
 *
 * This middleware should be applied AFTER auth middleware (requires req.user)
 */

/**
 * Get the Express backend URL
 * @returns {string} Backend URL
 */
function getBackendUrl() {
  const url = env.BACKEND_API_URL;

  // CRITICAL: Validate that BACKEND_API_URL is set in production
  if (!url) {
    const error = 'CRITICAL ERROR: BACKEND_API_URL environment variable is not set. Token authentication will fail.';
    console.error(`[TOKEN_AUTH] ${error}`);

    // In production, fail fast rather than defaulting to localhost
    if (process.env.NODE_ENV === 'production') {
      throw new Error(error);
    }

    // In development, default to localhost with a warning
    console.warn('[TOKEN_AUTH] Defaulting to http://localhost:3001 for development');
    return 'http://localhost:3001';
  }

  console.log(`[TOKEN_AUTH] Using backend URL: ${url}`);
  return url;
}

/**
 * Middleware to require tokens for an AI operation
 * @param {string} toolName - Name of the AI tool (used to lookup cost from tokenCosts.js)
 * @returns {Function} Express middleware function
 */
function requireTokens(toolName) {
  return async (req, res, next) => {
    try {
      // Ensure user is authenticated (should be set by auth middleware)
      if (!req.user || !req.user.uid) {
        console.error('[TOKEN_AUTH] No authenticated user found');
        return res.status(401).json({
          error: 'Authentication required',
          code: 'UNAUTHORIZED'
        });
      }

      const { uid } = req.user;
      const cost = getTokenCost(toolName);

      console.log(`[TOKEN_AUTH] Checking tokens for user ${uid}, tool: ${toolName}, cost: ${cost}`);

      // Get Firebase ID token from request headers
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'UNAUTHORIZED'
        });
      }

      const firebaseToken = authHeader.split('Bearer ')[1];

      // Call Express backend to deduct tokens
      const backendUrl = getBackendUrl();

      try {
        const response = await axios.post(
          `${backendUrl}/api/tokens/deduct`,
          {
            cost: cost,
            toolName: toolName,
            metadata: {
              endpoint: req.path,
              method: req.method
            }
          },
          {
            headers: {
              'Authorization': `Bearer ${firebaseToken}`,
              'Content-Type': 'application/json',
              'X-Internal-Service': 'ai-tools'
            },
            timeout: 5000 // 5 second timeout
          }
        );

        // Attach token transaction info to request
        req.tokenTransaction = {
          cost: cost,
          toolName: toolName,
          newBalance: response.data.newBalance,
          monthlyBalance: response.data.monthlyBalance,
          addonBalance: response.data.addonBalance
        };

        console.log(`[TOKEN_AUTH] Tokens deducted successfully. New balance: ${response.data.newBalance}`);
        next();

      } catch (apiError) {
        // Handle token service errors
        if (apiError.response) {
          const status = apiError.response.status;
          const data = apiError.response.data;

          console.error(`[TOKEN_AUTH] Token deduction failed: ${status}`, data);

          // 402: Insufficient tokens
          if (status === 402) {
            return res.status(402).json({
              error: 'Insufficient tokens',
              code: 'INSUFFICIENT_TOKENS',
              message: data.message || `This operation requires ${cost} tokens`,
              required: cost,
              available: data.balance?.total || 0,
              balance: data.balance || {},
              toolName: toolName
            });
          }

          // 404: User not found
          if (status === 404) {
            return res.status(404).json({
              error: 'User not found',
              code: 'USER_NOT_FOUND'
            });
          }

          // Other errors from token service
          return res.status(status).json({
            error: data.error || 'Token verification failed',
            code: data.code || 'TOKEN_ERROR',
            message: data.message
          });
        }

        // Network or timeout errors
        if (apiError.code === 'ECONNREFUSED') {
          console.error('[TOKEN_AUTH] Cannot connect to Express backend');
          return res.status(503).json({
            error: 'Service temporarily unavailable',
            code: 'BACKEND_UNAVAILABLE',
            message: 'Token service is currently unavailable'
          });
        }

        if (apiError.code === 'ETIMEDOUT' || apiError.code === 'ECONNABORTED') {
          console.error('[TOKEN_AUTH] Token service timeout');
          return res.status(504).json({
            error: 'Service timeout',
            code: 'TOKEN_SERVICE_TIMEOUT',
            message: 'Token verification timed out'
          });
        }

        // Unknown error
        throw apiError;
      }

    } catch (error) {
      console.error('[TOKEN_AUTH] Unexpected error in token middleware:', error);
      return res.status(500).json({
        error: 'Failed to verify tokens',
        code: 'INTERNAL_ERROR',
        message: error.message
      });
    }
  };
}

/**
 * Middleware to check token balance without deducting
 * Use for pre-flight checks or UI display
 * @param {string} toolName - Name of the AI tool
 * @returns {Function} Express middleware function
 */
function checkTokenBalance(toolName) {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.uid) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'UNAUTHORIZED'
        });
      }

      const cost = getTokenCost(toolName);
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'UNAUTHORIZED'
        });
      }

      const firebaseToken = authHeader.split('Bearer ')[1];
      const backendUrl = getBackendUrl();

      try {
        const response = await axios.get(
          `${backendUrl}/api/tokens/check?cost=${cost}`,
          {
            headers: {
              'Authorization': `Bearer ${firebaseToken}`,
              'X-Internal-Service': 'ai-tools'
            },
            timeout: 5000
          }
        );

        // Attach balance info to request
        req.tokenBalance = {
          sufficient: response.data.sufficient,
          required: cost,
          available: response.data.available,
          monthly: response.data.monthly,
          addon: response.data.addon
        };

        next();

      } catch (apiError) {
        // For balance checks, we'll continue even if there's an error
        // but log it for debugging
        console.warn('[TOKEN_AUTH] Failed to check balance:', apiError.message);
        req.tokenBalance = {
          sufficient: false,
          error: true
        };
        next();
      }

    } catch (error) {
      console.error('[TOKEN_AUTH] Error in checkTokenBalance:', error);
      req.tokenBalance = {
        sufficient: false,
        error: true
      };
      next();
    }
  };
}

module.exports = {
  requireTokens,
  checkTokenBalance
};
