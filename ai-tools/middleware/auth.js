const { auth } = require('../config/firebase');

/**
 * Authentication middleware to verify Firebase ID tokens
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const authMiddleware = async (req, res, next) => {
  try {
    // Skip authentication for OPTIONS requests (CORS preflight)
    if (req.method === 'OPTIONS') {
      return next();
    }

    console.log(`[AUTH] ${req.method} ${req.path} - Starting authentication`);

    // Get authorization header
    const authHeader = req.headers.authorization;
    console.log(`[AUTH] Authorization header present: ${!!authHeader}`);

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log(`[AUTH] Invalid authorization header format: ${authHeader}`);
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    // Extract token from header
    const token = authHeader.split('Bearer ')[1];
    console.log(`[AUTH] Token extracted, length: ${token?.length}, preview: ${token?.substring(0, 20)}...`);

    if (!token) {
      console.log(`[AUTH] Token extraction failed`);
      return res.status(401).json({ error: 'Unauthorized: Invalid token format' });
    }
    
    try {
      // Verify token with Firebase
      const decodedToken = await auth.verifyIdToken(token);

      // Add user data to request object
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        emailVerified: decodedToken.email_verified
      };

      console.log(`Authentication successful for user: ${decodedToken.uid}`);
      next();
    } catch (error) {
      console.error('Error verifying token:', error.message);
      console.error('Token verification failed for token:', token.substring(0, 20) + '...');

      // Provide more specific error messages
      if (error.code === 'auth/id-token-expired') {
        return res.status(401).json({ error: 'Unauthorized: Token expired' });
      } else if (error.code === 'auth/argument-error') {
        return res.status(401).json({ error: 'Unauthorized: Invalid token format' });
      } else {
        return res.status(401).json({ error: 'Unauthorized: Invalid token' });
      }
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({ error: 'Internal server error during authentication' });
  }
};

module.exports = authMiddleware;
