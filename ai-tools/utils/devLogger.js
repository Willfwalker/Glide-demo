/**
 * Development-only logging utility for AI Tools service
 * Logs performance indicators and debug info only in development mode
 */

const env = require('../config/env');
const isDevelopment = env.NODE_ENV === 'development';

const devLogger = {
  /**
   * Log performance metrics (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  perf: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[PERF] ${message}`, data);
    }
  },

  /**
   * Log debug information (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  debug: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[DEBUG] ${message}`, data);
    }
  },

  /**
   * Log general development info (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  info: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[DEV] ${message}`, data);
    }
  },

  /**
   * Log AI operations (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  ai: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[AI] ${message}`, data);
    }
  },

  /**
   * Log lecture notes operations (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  lectureNotes: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[LECTURE-NOTES] ${message}`, data);
    }
  },

  /**
   * Check if we should include debug info in API responses
   * @returns {boolean} True if in development mode
   */
  shouldIncludeDebugInfo: () => isDevelopment,

  /**
   * Add debug info to API response (only in development)
   * @param {Object} response - Response object to modify
   * @param {Object} debugInfo - Debug information
   * @returns {Object} Modified response or original response
   */
  addDebugInfo: (response, debugInfo = {}) => {
    if (isDevelopment && debugInfo) {
      return {
        ...response,
        debug: {
          ...debugInfo,
          timestamp: new Date().toISOString(),
          environment: 'development'
        }
      };
    }
    return response;
  }
};

module.exports = devLogger;
