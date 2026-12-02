/**
 * Environment utility functions
 * Used to determine if the application is running in development or production
 */

/**
 * Check if the application is running in production environment
 * Production is determined by:
 * - NODE_ENV is 'production'
 * - OR hostname is 'glide.study' (production domain)
 * - OR VERCEL environment variable is set
 *
 * @returns {boolean} true if in production, false if in development
 */
export const isProduction = () => {
  // Server-side check
  if (typeof process !== 'undefined' && process.env) {
    if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
      return true;
    }
  }

  // Client-side check
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    // Check if hostname is the production domain
    if (hostname === 'glide.study') {
      return true;
    }
  }

  return false;
};

/**
 * Check if the application is running in development environment
 * @returns {boolean} true if in development, false if in production
 */
export const isDevelopment = () => {
  return !isProduction();
};

/**
 * Check if running on localhost
 * @returns {boolean} true if hostname is localhost or 127.0.0.1
 */
export const isLocalhost = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  }
  return false;
};