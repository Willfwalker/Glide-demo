/**
 * Development Mode Middleware
 * Bypasses ALL auth and subscription checks when enabled
 * Toggle with DEV_MODE=true in .env
 *
 * SECURITY: Only works in development environment (NODE_ENV !== 'production')
 */

const isDevelopment = process.env.NODE_ENV !== 'production';
const DEV_MODE = isDevelopment && process.env.DEV_MODE === 'true';

// Safety check: warn if someone tries to enable DEV_MODE in production
if (process.env.DEV_MODE === 'true' && !isDevelopment) {
  console.error('🚨 SECURITY WARNING: DEV_MODE=true is ignored in production environment!');
}

/**
 * Log dev mode status on startup
 */
function logDevModeStatus() {
  if (DEV_MODE) {
    console.warn('');
    console.warn('🧪 ========================================');
    console.warn('🧪   DEVELOPMENT MODE ENABLED  ');
    console.warn('🧪 ========================================');
    console.warn('🧪  ⚠️  ALL AUTH CHECKS DISABLED');
    console.warn('🧪  ⚠️  ALL SUBSCRIPTION CHECKS DISABLED');
    console.warn('🧪  ');
    console.warn('🧪  You can test free trial flow freely!');
    console.warn('🧪 ========================================');
    console.warn('');
  }
}

module.exports = {
  DEV_MODE,
  logDevModeStatus
};
