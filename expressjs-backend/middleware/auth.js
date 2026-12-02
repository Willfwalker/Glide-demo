const { auth } = require('../config/firebase');

/**
 * Test Mode Configuration
 *
 * TEST_MODE_ENABLED is controlled by the TEST_MODE_ENABLED environment variable.
 * - .env.dev: TEST_MODE_ENABLED=true (for local development)
 * - .env.prod: TEST_MODE_ENABLED=false (for production)
 *
 * See TEST_MODE.md for more details on switching between modes.
 */
const NODE_ENV = process.env.NODE_ENV || 'development';
let TEST_MODE_ENABLED = process.env.TEST_MODE_ENABLED === 'true';

// SECURITY: Prevent test mode in production
if (TEST_MODE_ENABLED && NODE_ENV === 'production') {
  console.error('🚨 CRITICAL SECURITY ERROR: TEST_MODE_ENABLED is true in production environment!');
  console.error('🚨 This allows authentication bypass. Disabling test mode for security.');
  TEST_MODE_ENABLED = false;
}

// Log test mode status on startup
if (TEST_MODE_ENABLED && NODE_ENV !== 'production') {
  console.warn('⚠️ [Auth Middleware] TEST MODE IS ENABLED - Firebase auth can be bypassed. Do not use in production!');
}

const TEST_USER_BASE = {
  email: 'test@glide.dev',
  emailVerified: true,
};

/**
 * Generate a unique test user ID based on the Canvas URL
 * This ensures each test school has its own cache/database space
 */
function getTestUserId(canvasUrl) {
  if (!canvasUrl) return 'test-user-unknown';
  // Use a sanitized version of the hostname as the user ID
  // e.g., "https://belhaven.instructure.com" -> "test-user-belhaven-instructure-com"
  // e.g., "https://canvas.msstate.edu" -> "test-user-canvas-msstate-edu"
  try {
    const url = new URL(canvasUrl);
    const sanitizedHost = url.hostname.replace(/\./g, '-');
    return `test-user-${sanitizedHost}`;
  } catch {
    return 'test-user-unknown';
  }
}

/**
 * Authentication middleware to verify Firebase ID tokens
 * Supports test mode for development/testing with x-test-mode header
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const authMiddleware = async (req, res, next) => {
  try {
    // TEST MODE: Check for test mode header
    const testModeHeader = req.headers['x-test-mode'];
    if (TEST_MODE_ENABLED && testModeHeader === 'true') {
      // Parse test credentials from headers
      const testCanvasUrl = req.headers['x-test-canvas-url'];
      const testApiKey = req.headers['x-test-api-key'];

      // Generate unique UID per school to prevent cache conflicts
      const testUid = getTestUserId(testCanvasUrl);
      console.log(`[Auth] TEST MODE - Bypassing Firebase auth (uid: ${testUid})`);

      req.user = {
        ...TEST_USER_BASE,
        uid: testUid,
        isTestMode: true,
        testCanvasUrl,
        testApiKey,
      };
      return next();
    }

    // Get authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    // Extract token from header
    const token = authHeader.split('Bearer ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: Invalid token format' });
    }

    // Check if this is an internal service call from ai-tools or lecture-notetaker
    const internalServiceHeader = req.headers['x-internal-service'];
    const isInternalService = internalServiceHeader === 'ai-tools' || internalServiceHeader === 'lecture-notetaker';

    try {
      if (isInternalService) {
        // For internal service calls, the token is still a Firebase ID token
        // We need to verify it and extract the uid
        console.log(`Internal service call from ${internalServiceHeader}, verifying token...`);
        const decodedToken = await auth.verifyIdToken(token);

        req.user = {
          uid: decodedToken.uid,
          email: decodedToken.email,
          emailVerified: decodedToken.email_verified,
          isInternalService: true
        };
        console.log(`Internal service call authenticated for user: ${decodedToken.uid}`);
        next();
      } else {
        // Verify token with Firebase for regular client calls
        const decodedToken = await auth.verifyIdToken(token);

        // Add user data to request object
        req.user = {
          uid: decodedToken.uid,
          email: decodedToken.email,
          emailVerified: decodedToken.email_verified,
          isInternalService: false
        };

        next();
      }
    } catch (error) {
      console.error('Error verifying token:', error);
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({ error: 'Internal server error during authentication' });
  }
};

module.exports = authMiddleware;
