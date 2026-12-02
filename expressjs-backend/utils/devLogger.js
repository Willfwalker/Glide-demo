/**
 * Development-only logging utility for Express.js backend
 * Logs performance indicators and debug info only in development mode
 */

const isDevelopment = process.env.NODE_ENV === 'development';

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
   * Log sync operations (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  sync: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[SYNC] ${message}`, data);
    }
  },

  /**
   * Log dashboard operations (only in development)
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   */
  dashboard: (message, data = {}) => {
    if (isDevelopment) {
      console.log(`[Dashboard] ${message}`, data);
    }
  },

  /**
   * Check if we should include debug info in API responses
   * @returns {boolean} True if in development mode
   */
  shouldIncludeDebugInfo: () => isDevelopment,

  /**
   * Add debug timing info to API response (only in development)
   * @param {Object} response - Response object to modify
   * @param {Object} timing - Timing information
   * @returns {Object} Modified response or original response
   */
  addDebugTiming: (response, timing = {}) => {
    if (isDevelopment && timing) {
      return {
        ...response,
        debug: {
          timing,
          timestamp: new Date().toISOString(),
          environment: 'development'
        }
      };
    }
    return response;
  }
};

module.exports = devLogger;
