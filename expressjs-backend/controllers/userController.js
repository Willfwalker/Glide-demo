const canvasService = require('../services/canvasService');
const cacheService = require('../services/cacheService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');

/**
 * User controller for handling user-related routes
 */
const userController = {
  /**
   * Get current user info
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCurrentUser: async (req, res) => {
    try {
      const { uid } = req.user;
      const cacheKey = `user_info_${uid}`;

      const userData = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          try {
            // Try to get user's Canvas credentials
            const credentials = await getCanvasCredentialsFromRequest(req);
            // Get user info from Canvas if credentials exist
            return await canvasService.getUserInfo(credentials);
          } catch (credentialsError) {
            // If Canvas credentials don't exist, return basic user info
            if (credentialsError.message === 'Canvas credentials not found' ||
                credentialsError.message === 'User not found') {
              console.log(`[NEW USER] User ${uid} has no Canvas credentials - returning basic user info for setup`);

              // Get user's name from Firebase settings if available
              const userName = await firebaseService.getUserName(uid);

              return {
                setupRequired: true,
                hasCanvasCredentials: false,
                name: userName || null,
                message: 'Canvas setup required'
              };
            }
            // Re-throw other errors
            throw credentialsError;
          }
        },
        300, // 5 minutes TTL
        {
          endpoint: '/api/user/current',
          method: 'GET',
          userId: uid
        }
      );

      res.json(userData);
    } catch (error) {
      console.error('Error fetching user data:', error.message);

      // Handle specific Canvas credential errors gracefully
      if (error.message === 'Canvas credentials not found' ||
          error.message === 'User not found') {
        res.status(200).json({
          setupRequired: true,
          hasCanvasCredentials: false,
          name: null,
          message: 'Canvas setup required'
        });
      } else {
        res.status(500).json({ error: 'Failed to fetch user data' });
      }
    }
  },

  /**
   * Get user's todo items
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getTodoItems: async (req, res) => {
    try {
      const { uid } = req.user;
      const cacheKey = `todo_items_${uid}`;

      const todo = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          // Get user's Canvas credentials
          const credentials = await getCanvasCredentialsFromRequest(req);
          // Get todo items from Canvas
          return await canvasService.getTodoItems(credentials);
        },
        180, // 3 minutes TTL (shorter for todo items as they change frequently)
        {
          endpoint: '/api/user/todo',
          method: 'GET',
          userId: uid
        }
      );

      res.json(todo);
    } catch (error) {
      console.error('Error fetching todo items:', error.message);
      res.status(500).json({ error: 'Failed to fetch todo items' });
    }
  },

  /**
   * Get user's name
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUserName: async (req, res) => {
    try {
      const { uid } = req.user;
      const cacheKey = `user_name_${uid}`;

      const userNameData = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          const userName = await firebaseService.getUserName(uid);
          return { name: userName };
        },
        1800, // 30 minutes TTL (user names change infrequently)
        {
          endpoint: '/api/user/name',
          method: 'GET',
          userId: uid
        }
      );

      res.json(userNameData);
    } catch (error) {
      console.error('Error fetching user name:', error.message);
      res.status(500).json({ error: 'Failed to fetch user name' });
    }
  },

  /**
   * Store user's name, email, and phone number
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  storeUserName: async (req, res) => {
    try {
      const { uid } = req.user;
      const { name, email, phoneNumber } = req.body;

      if (!name || typeof name !== 'string' || name.trim() === '') {
        return res.status(400).json({ error: 'Name is required and must be a non-empty string' });
      }

      // Email and phone number are optional - only validate if provided
      const trimmedEmail = email && typeof email === 'string' ? email.trim() : null;
      const trimmedPhoneNumber = phoneNumber && typeof phoneNumber === 'string' ? phoneNumber.trim() : null;

      await firebaseService.storeUserName(uid, name.trim(), trimmedEmail, trimmedPhoneNumber);

      // Invalidate the user name cache since it was updated
      const cacheKey = `user_name_${uid}`;
      cacheService.invalidateSpecificCache('user', uid);
      console.log(`[Cache] Invalidated user cache for ${uid} after name update`);

      res.json({ success: true, message: 'User data stored successfully' });
    } catch (error) {
      console.error('Error storing user data:', error.message);
      res.status(500).json({ error: 'Failed to store user data' });
    }
  },

  /**
   * Get user status (for debugging new user issues)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUserStatus: async (req, res) => {
    try {
      const { uid } = req.user;

      // Check if user has Canvas credentials
      let hasCanvasCredentials = false;
      try {
        await getCanvasCredentialsFromRequest(req);
        hasCanvasCredentials = true;
      } catch (error) {
        // User doesn't have Canvas credentials
        hasCanvasCredentials = false;
      }

      // Get user's name
      const userName = await firebaseService.getUserName(uid);

      // Get user consent data
      let consentData = null;
      try {
        consentData = await firebaseService.getUserConsent(uid);
      } catch (error) {
        // User doesn't have consent data
        consentData = null;
      }

      const status = {
        uid,
        hasCanvasCredentials,
        hasUserName: !!userName,
        userName: userName || null,
        hasConsentData: !!consentData,
        setupRequired: !hasCanvasCredentials,
        isNewUser: !hasCanvasCredentials && !userName && !consentData
      };

      res.json(status);
    } catch (error) {
      console.error('Error getting user status:', error.message);
      res.status(500).json({ error: 'Failed to get user status' });
    }
  }
};

module.exports = userController;
