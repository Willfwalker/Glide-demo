const { db } = require('../config/firebase');
const cacheService = require('../services/cacheService');

/**
 * Controller for managing user sidebar preferences
 */
const sidebarPreferencesController = {
  /**
   * Get user's sidebar preferences
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getSidebarPreferences: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Getting sidebar preferences for user ${uid}`);

      const cacheKey = `sidebar_preferences_${uid}`;
      const cachedPreferences = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          // Get sidebar preferences from Firestore
          const preferencesRef = db.collection('users').doc(uid).collection('sidebar_preferences').doc('config');
          const preferencesDoc = await preferencesRef.get();

          if (!preferencesDoc.exists) {
            // Return default configuration if no preferences exist
            const defaultPreferences = {
              mainItems: [
                { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
                { id: 'study-center', href: '/study-center', label: 'Study Center', icon: 'GraduationCap' },
                { id: 'calendar', href: '/calendar', label: 'Calendar', icon: 'Calendar' },
                { id: 'todo', href: '/todo', label: 'Planning', icon: 'CheckCircle' }
              ],
              moreItems: [
                { id: 'courses', href: '/courses', label: 'Courses', icon: 'BookOpen' },
                { id: 'assignments', href: '/assignments', label: 'Assignments', icon: 'Briefcase' },
                { id: 'announcements', href: '/announcements', label: 'Announcements', icon: 'MessageSquare' }
              ],
              createdAt: new Date(),
              updatedAt: new Date()
            };

            console.log(`No preferences found for user ${uid}, returning defaults`);
            return defaultPreferences;
          }

          const preferences = preferencesDoc.data();
          console.log(`Found preferences for user ${uid}`);

          return preferences;
        },
        1800, // 30 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: req.user.uid
        }
      );

      return res.json(cachedPreferences);
    } catch (error) {
      console.error('Error getting sidebar preferences:', error);
      res.status(500).json({ error: 'Failed to get sidebar preferences', details: error.message });
    }
  },

  /**
   * Update user's sidebar preferences
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateSidebarPreferences: async (req, res) => {
    try {
      const { uid } = req.user;
      const { mainItems, moreItems } = req.body;

      if (!mainItems || !Array.isArray(mainItems)) {
        return res.status(400).json({ error: 'mainItems array is required' });
      }

      if (!moreItems || !Array.isArray(moreItems)) {
        return res.status(400).json({ error: 'moreItems array is required' });
      }

      console.log(`Updating sidebar preferences for user ${uid}`);

      // Validate that all required fields are present for each item
      const validateItems = (items, itemType) => {
        for (const item of items) {
          if (!item.id || !item.href || !item.label || !item.icon) {
            throw new Error(`Invalid ${itemType} item: missing required fields (id, href, label, icon)`);
          }
        }
      };

      validateItems(mainItems, 'main');
      validateItems(moreItems, 'more');

      // Update preferences in Firestore
      const preferencesRef = db.collection('users').doc(uid).collection('sidebar_preferences').doc('config');
      
      const preferences = {
        mainItems,
        moreItems,
        updatedAt: new Date()
      };

      // Check if document exists to determine if we should merge or set
      const existingDoc = await preferencesRef.get();
      if (existingDoc.exists) {
        await preferencesRef.update(preferences);
      } else {
        await preferencesRef.set({
          ...preferences,
          createdAt: new Date()
        });
      }

      console.log(`Successfully updated sidebar preferences for user ${uid}`);

      // Invalidate cache after successful update
      await cacheService.invalidateCache('user', `sidebar_preferences_${uid}`);

      return res.json({
        success: true,
        preferences: {
          ...preferences,
          createdAt: existingDoc.exists ? existingDoc.data().createdAt : new Date()
        }
      });
    } catch (error) {
      console.error('Error updating sidebar preferences:', error);
      res.status(500).json({ error: 'Failed to update sidebar preferences', details: error.message });
    }
  },

  /**
   * Reset user's sidebar preferences to default
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  resetSidebarPreferences: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Resetting sidebar preferences for user ${uid}`);

      // Delete existing preferences
      const preferencesRef = db.collection('users').doc(uid).collection('sidebar_preferences').doc('config');
      await preferencesRef.delete();

      console.log(`Successfully reset sidebar preferences for user ${uid}`);

      // Invalidate cache after successful reset
      await cacheService.invalidateCache('user', `sidebar_preferences_${uid}`);

      return res.json({
        success: true,
        message: 'Sidebar preferences reset to default'
      });
    } catch (error) {
      console.error('Error resetting sidebar preferences:', error);
      res.status(500).json({ error: 'Failed to reset sidebar preferences', details: error.message });
    }
  }
};

module.exports = sidebarPreferencesController;
