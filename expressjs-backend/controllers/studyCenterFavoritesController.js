const { db } = require('../config/firebase');
const cacheService = require('../services/cacheService');

/**
 * Controller for managing user study center favorites
 */
const studyCenterFavoritesController = {
  /**
   * Get user's study center favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getStudyCenterFavorites: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Getting study center favorites for user ${uid}`);

      const cacheKey = `study_center_favorites_${uid}`;
      const cachedFavorites = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          // Get favorites from Firestore
          const favoritesRef = db.collection('users').doc(uid).collection('study_center_favorites').doc('config');
          const favoritesDoc = await favoritesRef.get();

          if (!favoritesDoc.exists) {
            // Return empty favorites if no preferences exist
            const defaultFavorites = {
              favoriteToolIds: [],
              createdAt: new Date(),
              updatedAt: new Date()
            };

            console.log(`No favorites found for user ${uid}, returning empty list`);
            return defaultFavorites;
          }

          const favorites = favoritesDoc.data();
          console.log(`Found favorites for user ${uid}:`, favorites.favoriteToolIds);

          return favorites;
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: req.user.uid
        }
      );

      return res.json(cachedFavorites);
    } catch (error) {
      console.error('Error getting study center favorites:', error);
      res.status(500).json({ error: 'Failed to get study center favorites', details: error.message });
    }
  },

  /**
   * Update user's study center favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateStudyCenterFavorites: async (req, res) => {
    try {
      const { uid } = req.user;
      const { favoriteToolIds } = req.body;

      if (!Array.isArray(favoriteToolIds)) {
        return res.status(400).json({ error: 'favoriteToolIds array is required' });
      }

      console.log(`Updating study center favorites for user ${uid}:`, favoriteToolIds);

      // Validate that all tool IDs are strings
      for (const toolId of favoriteToolIds) {
        if (typeof toolId !== 'string' || toolId.trim() === '') {
          return res.status(400).json({ error: 'All tool IDs must be non-empty strings' });
        }
      }

      // Update favorites in Firestore
      const favoritesRef = db.collection('users').doc(uid).collection('study_center_favorites').doc('config');
      
      const favorites = {
        favoriteToolIds,
        updatedAt: new Date()
      };

      // Check if document exists to determine if we should merge or set
      const existingDoc = await favoritesRef.get();
      if (existingDoc.exists) {
        await favoritesRef.update(favorites);
      } else {
        await favoritesRef.set({
          ...favorites,
          createdAt: new Date()
        });
      }

      console.log(`Successfully updated study center favorites for user ${uid}`);

      // Invalidate cache after successful update
      await cacheService.invalidateCache('user', `study_center_favorites_${uid}`);

      return res.json({
        success: true,
        favorites: {
          ...favorites,
          createdAt: existingDoc.exists ? existingDoc.data().createdAt : new Date()
        }
      });
    } catch (error) {
      console.error('Error updating study center favorites:', error);
      res.status(500).json({ error: 'Failed to update study center favorites', details: error.message });
    }
  },

  /**
   * Add a tool to user's favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  addToFavorites: async (req, res) => {
    try {
      const { uid } = req.user;
      const { toolId } = req.body;

      if (!toolId || typeof toolId !== 'string' || toolId.trim() === '') {
        return res.status(400).json({ error: 'toolId is required and must be a non-empty string' });
      }

      console.log(`Adding tool ${toolId} to favorites for user ${uid}`);

      const favoritesRef = db.collection('users').doc(uid).collection('study_center_favorites').doc('config');
      const favoritesDoc = await favoritesRef.get();

      let currentFavorites = [];
      if (favoritesDoc.exists) {
        currentFavorites = favoritesDoc.data().favoriteToolIds || [];
      }

      // Add tool if not already in favorites
      if (!currentFavorites.includes(toolId)) {
        currentFavorites.push(toolId);

        const favorites = {
          favoriteToolIds: currentFavorites,
          updatedAt: new Date()
        };

        if (favoritesDoc.exists) {
          await favoritesRef.update(favorites);
        } else {
          await favoritesRef.set({
            ...favorites,
            createdAt: new Date()
          });
        }

        console.log(`Successfully added tool ${toolId} to favorites for user ${uid}`);
      } else {
        console.log(`Tool ${toolId} already in favorites for user ${uid}`);
      }

      // Invalidate cache after successful update
      await cacheService.invalidateCache('user', `study_center_favorites_${uid}`);

      return res.json({
        success: true,
        favorites: {
          favoriteToolIds: currentFavorites,
          updatedAt: new Date(),
          createdAt: favoritesDoc.exists ? favoritesDoc.data().createdAt : new Date()
        }
      });
    } catch (error) {
      console.error('Error adding to study center favorites:', error);
      res.status(500).json({ error: 'Failed to add to study center favorites', details: error.message });
    }
  },

  /**
   * Remove a tool from user's favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  removeFromFavorites: async (req, res) => {
    try {
      const { uid } = req.user;
      const { toolId } = req.body;

      if (!toolId || typeof toolId !== 'string' || toolId.trim() === '') {
        return res.status(400).json({ error: 'toolId is required and must be a non-empty string' });
      }

      console.log(`Removing tool ${toolId} from favorites for user ${uid}`);

      const favoritesRef = db.collection('users').doc(uid).collection('study_center_favorites').doc('config');
      const favoritesDoc = await favoritesRef.get();

      let currentFavorites = [];
      if (favoritesDoc.exists) {
        currentFavorites = favoritesDoc.data().favoriteToolIds || [];
      }

      // Remove tool from favorites
      const updatedFavorites = currentFavorites.filter(id => id !== toolId);

      const favorites = {
        favoriteToolIds: updatedFavorites,
        updatedAt: new Date()
      };

      if (favoritesDoc.exists) {
        await favoritesRef.update(favorites);
      } else {
        await favoritesRef.set({
          ...favorites,
          createdAt: new Date()
        });
      }

      console.log(`Successfully removed tool ${toolId} from favorites for user ${uid}`);

      // Invalidate cache after successful update
      await cacheService.invalidateCache('user', `study_center_favorites_${uid}`);

      return res.json({
        success: true,
        favorites: {
          ...favorites,
          createdAt: favoritesDoc.exists ? favoritesDoc.data().createdAt : new Date()
        }
      });
    } catch (error) {
      console.error('Error removing from study center favorites:', error);
      res.status(500).json({ error: 'Failed to remove from study center favorites', details: error.message });
    }
  }
};

module.exports = studyCenterFavoritesController;
