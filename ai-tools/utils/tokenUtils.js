const axios = require('axios');
const env = require('../config/env');
const { calculateLectureNotesTokenCost } = require('../config/tokenCosts');

/**
 * Token Utilities
 * Helper functions for token operations without using middleware
 */

/**
 * Get the Express backend URL
 * @returns {string} Backend URL
 */
function getBackendUrl() {
  const url = env.BACKEND_API_URL;

  if (!url) {
    const error = 'CRITICAL ERROR: BACKEND_API_URL environment variable is not set. Token authentication will fail.';
    console.error(`[TOKEN_UTILS] ${error}`);

    if (process.env.NODE_ENV === 'production') {
      throw new Error(error);
    }

    console.warn('[TOKEN_UTILS] Defaulting to http://localhost:3001 for development');
    return 'http://localhost:3001';
  }

  return url;
}

/**
 * Deduct tokens from user's balance for lecture notes based on audio duration
 * @param {string} uid - User ID
 * @param {string} firebaseToken - Firebase authentication token
 * @param {number} durationInSeconds - Audio duration in seconds
 * @param {Object} metadata - Additional metadata for tracking
 * @returns {Promise<Object>} Token deduction result
 * @throws {Error} If token deduction fails
 */
async function deductLectureNotesTokens(uid, firebaseToken, durationInSeconds, metadata = {}) {
  const cost = calculateLectureNotesTokenCost(durationInSeconds);

  console.log(`[TOKEN_UTILS] Deducting lecture notes tokens for user ${uid}: ${cost} tokens (${durationInSeconds}s = ${(durationInSeconds / 60).toFixed(1)} minutes)`);

  const backendUrl = getBackendUrl();

  try {
    const response = await axios.post(
      `${backendUrl}/api/tokens/deduct`,
      {
        cost: cost,
        toolName: 'LECTURE_NOTES',
        metadata: {
          ...metadata,
          durationInSeconds,
          durationInMinutes: (durationInSeconds / 60).toFixed(2),
          calculationFormula: '1 token per 6 minutes'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${firebaseToken}`,
          'Content-Type': 'application/json',
          'X-Internal-Service': 'ai-tools'
        },
        timeout: 5000
      }
    );

    console.log(`[TOKEN_UTILS] Tokens deducted successfully. New balance: ${response.data.newBalance}`);

    return {
      success: true,
      cost: cost,
      newBalance: response.data.newBalance,
      monthlyBalance: response.data.monthlyBalance,
      addonBalance: response.data.addonBalance
    };

  } catch (apiError) {
    // Handle token service errors
    if (apiError.response) {
      const status = apiError.response.status;
      const data = apiError.response.data;

      console.error(`[TOKEN_UTILS] Token deduction failed: ${status}`, data);

      // 402: Insufficient tokens
      if (status === 402) {
        const error = new Error(`Insufficient tokens. This lecture requires ${cost} tokens`);
        error.code = 'INSUFFICIENT_TOKENS';
        error.status = 402;
        error.required = cost;
        error.available = data.balance?.total || 0;
        error.balance = data.balance || {};
        throw error;
      }

      // 404: User not found
      if (status === 404) {
        const error = new Error('User not found');
        error.code = 'USER_NOT_FOUND';
        error.status = 404;
        throw error;
      }

      // Other errors
      const error = new Error(data.message || 'Token verification failed');
      error.code = data.code || 'TOKEN_ERROR';
      error.status = status;
      throw error;
    }

    // Network or timeout errors
    if (apiError.code === 'ECONNREFUSED') {
      console.error('[TOKEN_UTILS] Cannot connect to Express backend');
      const error = new Error('Token service is currently unavailable');
      error.code = 'BACKEND_UNAVAILABLE';
      error.status = 503;
      throw error;
    }

    if (apiError.code === 'ETIMEDOUT' || apiError.code === 'ECONNABORTED') {
      console.error('[TOKEN_UTILS] Token service timeout');
      const error = new Error('Token verification timed out');
      error.code = 'TOKEN_SERVICE_TIMEOUT';
      error.status = 504;
      throw error;
    }

    // Unknown error
    throw apiError;
  }
}

module.exports = {
  deductLectureNotesTokens,
  calculateLectureNotesTokenCost
};
