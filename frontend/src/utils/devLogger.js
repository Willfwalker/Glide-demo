/**
 * Development-only logging utility
 * Logs performance indicators and debug info only in development mode
 */

const isDevelopment = process.env.NODE_ENV === 'development';

export const devLogger = {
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
   * Check if we should show debug UI elements
   * @returns {boolean} True if in development mode
   */
  shouldShowDebugUI: () => isDevelopment,

  /**
   * Conditionally render debug UI elements
   * @param {React.ReactNode} element - Element to render in development
   * @returns {React.ReactNode|null} Element or null based on environment
   */
  renderDebugUI: (element) => isDevelopment ? element : null
};

export default devLogger;
