const { db } = require('../config/firebase');
const cacheService = require('../services/cacheService');

/**
 * Controller for favorite courses
 */
const favoriteCoursesController = {
  /**
   * Get user's favorite courses
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getFavoriteCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      const cacheKey = `favorite_courses_${uid}`;
      const cachedFavorites = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          // Get favorite courses from Firestore
          const favoritesSnapshot = await db.collection('users').doc(uid).collection('favorites').get();

          if (favoritesSnapshot.empty) {
            return [];
          }

          // Convert to array of favorite courses with the expected format
          // Frontend expects objects with 'id' property, not 'courseId'
          const favorites = favoritesSnapshot.docs.map(doc => ({
            id: parseInt(doc.id, 10),
            color: doc.data().color || null,
            displayName: doc.data().displayName || null,
            ...doc.data()
          }));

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
      console.error('Error getting favorite courses:', error);
      res.status(500).json({ error: 'Failed to get favorite courses', details: error.message });
    }
  },

  /**
   * Add a course to favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  addFavoriteCourse: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId, color } = req.body;

      if (!courseId) {
        return res.status(400).json({ error: 'Course ID is required' });
      }


      // Remove from removed_courses if it exists (user is re-adding)
      const removedRef = db.collection('users').doc(uid).collection('removed_courses').doc(courseId.toString());
      await removedRef.delete();

      // Add to favorites in Firestore
      const favoriteRef = db.collection('users').doc(uid).collection('favorites').doc(courseId.toString());

      await favoriteRef.set({
        color: color || null,
        addedAt: new Date()
      });

      // Invalidate cache after successful update
      await cacheService.invalidateCache('courses', `favorite_courses_${uid}`);
      await cacheService.invalidateCache('courses', `removed_courses_${uid}`);

      // Return in the format expected by the frontend
      return res.json({
        success: true,
        id: parseInt(courseId, 10),
        color: color || null
      });
    } catch (error) {
      console.error('Error adding course to favorites:', error);
      res.status(500).json({ error: 'Failed to add course to favorites', details: error.message });
    }
  },

  /**
   * Remove a course from favorites
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  removeFavoriteCourse: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      if (!courseId) {
        return res.status(400).json({ error: 'Course ID is required' });
      }


      // Remove from favorites in Firestore
      const favoriteRef = db.collection('users').doc(uid).collection('favorites').doc(courseId.toString());
      await favoriteRef.delete();

      // Track this as an explicitly removed course to prevent auto-re-adding
      const removedRef = db.collection('users').doc(uid).collection('removed_courses').doc(courseId.toString());
      
      await removedRef.set({
        removedAt: new Date()
      });

      // Invalidate cache after successful update
      await cacheService.invalidateCache('courses', `favorite_courses_${uid}`);
      await cacheService.invalidateCache('courses', `removed_courses_${uid}`);

      // Return in the format expected by the frontend
      return res.json({
        success: true,
        id: parseInt(courseId, 10)
      });
    } catch (error) {
      console.error('Error removing course from favorites:', error);
      res.status(500).json({ error: 'Failed to remove course from favorites', details: error.message });
    }
  },

  /**
   * Update a favorite course's color
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateFavoriteCourseColor: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;
      const { color } = req.body;

      if (!courseId) {
        return res.status(400).json({ error: 'Course ID is required' });
      }

      if (!color) {
        return res.status(400).json({ error: 'Color is required' });
      }


      // Update color in Firestore
      const favoriteRef = db.collection('users').doc(uid).collection('favorites').doc(courseId.toString());

      await favoriteRef.update({
        color,
        updatedAt: new Date()
      });

      // Invalidate cache after successful update
      await cacheService.invalidateCache('courses', `favorite_courses_${uid}`);

      // Return in the format expected by the frontend
      return res.json({
        success: true,
        id: parseInt(courseId, 10),
        color
      });
    } catch (error) {
      console.error('Error updating favorite course color:', error);
      res.status(500).json({ error: 'Failed to update favorite course color', details: error.message });
    }
  },

  /**
   * Update a favorite course's display name
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateFavoriteCourseDisplayName: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;
      const { displayName } = req.body;

      if (!courseId) {
        return res.status(400).json({ error: 'Course ID is required' });
      }

      if (!displayName) {
        return res.status(400).json({ error: 'Display name is required' });
      }


      // Update display name in Firestore
      const favoriteRef = db.collection('users').doc(uid).collection('favorites').doc(courseId.toString());

      await favoriteRef.update({
        displayName,
        updatedAt: new Date()
      });

      // Invalidate cache after successful update
      await cacheService.invalidateCache('courses', `favorite_courses_${uid}`);

      // Return in the format expected by the frontend
      return res.json({
        success: true,
        id: parseInt(courseId, 10),
        displayName
      });
    } catch (error) {
      console.error('Error updating favorite course display name:', error);
      res.status(500).json({ error: 'Failed to update favorite course display name', details: error.message });
    }
  },

  /**
   * Get user's explicitly removed courses
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getRemovedCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      const cacheKey = `removed_courses_${uid}`;
      const cachedRemovedCourses = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          // Get removed courses from Firestore
          const removedSnapshot = await db.collection('users').doc(uid).collection('removed_courses').get();

          if (removedSnapshot.empty) {
            return [];
          }

          // Convert to array of removed course IDs
          const removedCourseIds = removedSnapshot.docs.map(doc => {
            return parseInt(doc.id, 10);
          });

          return removedCourseIds;
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: req.user.uid
        }
      );

      return res.json(cachedRemovedCourses);
    } catch (error) {
      console.error('Error getting removed courses:', error);
      res.status(500).json({ error: 'Failed to get removed courses', details: error.message });
    }
  },

  /**
   * Clear user's explicitly removed courses list
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  clearRemovedCourses: async (req, res) => {
    try {
      const { uid } = req.user;


      // Get all removed courses documents
      const removedSnapshot = await db.collection('users').doc(uid).collection('removed_courses').get();

      // Delete all documents in the removed_courses collection
      const batch = db.batch();
      removedSnapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
      });

      await batch.commit();

      // Invalidate cache after successful clear
      await cacheService.invalidateCache('courses', `removed_courses_${uid}`);

      return res.json({
        success: true,
        message: 'Removed courses list cleared successfully',
        cleared: removedSnapshot.docs.length
      });
    } catch (error) {
      console.error('Error clearing removed courses:', error);
      res.status(500).json({ error: 'Failed to clear removed courses', details: error.message });
    }
  }
};

module.exports = favoriteCoursesController;
