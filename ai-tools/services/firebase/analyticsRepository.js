const { db } = require('../../config/firebase');

/**
 * Repository for analytics operations
 * Handles storage and retrieval of user analytics data
 */
const analyticsRepository = {
  /**
   * Store analytics for a user
   * @param {string} uid - User ID
   * @param {Object} analytics - Analytics data
   * @returns {Promise<Object>} Result of operation
   */
  storeAnalytics: async (uid, analytics) => {
    try {
      if (!uid || !analytics) {
        console.warn('Invalid parameters for storeAnalytics');
        return { success: false, error: 'Invalid parameters' };
      }

      const now = new Date();
      const analyticsRef = db.collection('users').doc(uid).collection('analytics');

      const analyticsDocument = {
        ...analytics,
        userId: uid,
        createdAt: now,
        updatedAt: now
      };

      // Add the analytics document
      const docRef = await analyticsRef.add(analyticsDocument);

      console.log('Analytics stored successfully with ID:', docRef.id);

      return {
        success: true,
        analyticsId: docRef.id
      };
    } catch (error) {
      console.error('Error storing analytics:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Get the latest analytics for a user
   * @param {string} uid - User ID
   * @returns {Promise<Object|null>} Latest analytics or null
   */
  getLatestAnalytics: async (uid) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getLatestAnalytics');
        return null;
      }

      const analyticsRef = db.collection('users').doc(uid).collection('analytics');
      const snapshot = await analyticsRef
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get();

      if (snapshot.empty) {
        console.log('No analytics found for user:', uid);
        return null;
      }

      const doc = snapshot.docs[0];
      const analytics = {
        id: doc.id,
        ...doc.data()
      };

      console.log('Latest analytics retrieved for user:', uid);
      return analytics;
    } catch (error) {
      console.error('Error getting latest analytics:', error);
      return null;
    }
  },

  /**
   * Get analytics history for a user
   * @param {string} uid - User ID
   * @param {number} limit - Number of analytics to retrieve
   * @returns {Promise<Array>} Array of analytics
   */
  getAnalyticsHistory: async (uid, limit = 10) => {
    try {
      if (!uid) {
        console.warn('Invalid parameters for getAnalyticsHistory');
        return [];
      }

      const analyticsRef = db.collection('users').doc(uid).collection('analytics');
      const snapshot = await analyticsRef
        .orderBy('createdAt', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        console.log('No analytics history found for user:', uid);
        return [];
      }

      const history = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log(`Retrieved ${history.length} analytics records for user:`, uid);
      return history;
    } catch (error) {
      console.error('Error getting analytics history:', error);
      return [];
    }
  }
};

module.exports = analyticsRepository;
