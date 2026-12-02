const firebaseService = require('./firebase');

/**
 * Timeline Service
 * Handles timeline-related business logic
 */
const timelineService = {
  /**
   * Save timeline to Firebase
   * @param {string} uid - User ID
   * @param {Object} timeline - Timeline data
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Save result
   */
  saveTimeline: async (uid, timeline, courseId) => {
    try {
      const timelineData = {
        id: `timeline_${Date.now()}`,
        title: timeline.title,
        description: timeline.description || '',
        events: timeline.events,
        courseId: courseId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Save to Firebase
      await firebaseService.saveTimeline(uid, timelineData);

      return {
        success: true,
        message: 'Timeline saved successfully',
        timeline: timelineData
      };
    } catch (error) {
      console.error('Error in timelineService.saveTimeline:', error);
      throw error;
    }
  },

  /**
   * Get saved timelines for a user
   * @param {string} uid - User ID
   * @param {string} courseId - Optional course ID to filter by
   * @returns {Promise<Object>} Saved timelines
   */
  getSavedTimelines: async (uid, courseId = null) => {
    try {
      const timelines = await firebaseService.getSavedTimelines(uid, courseId);

      return {
        success: true,
        timelines: timelines || []
      };
    } catch (error) {
      console.error('Error in timelineService.getSavedTimelines:', error);
      throw error;
    }
  },

  /**
   * Delete a saved timeline
   * @param {string} uid - User ID
   * @param {string} timelineId - Timeline ID
   * @returns {Promise<Object>} Delete result
   */
  deleteTimeline: async (uid, timelineId) => {
    try {
      await firebaseService.deleteTimeline(uid, timelineId);

      return {
        success: true,
        message: 'Timeline deleted successfully'
      };
    } catch (error) {
      console.error('Error in timelineService.deleteTimeline:', error);
      throw error;
    }
  }
};

module.exports = timelineService;

