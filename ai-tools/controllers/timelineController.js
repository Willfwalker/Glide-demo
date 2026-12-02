const timelineService = require('../services/timelineService');

/**
 * Timeline Controller
 * Handles timeline-related operations
 */
const timelineController = {
  /**
   * Save timeline to Firebase
   * Endpoint: POST /timeline/save
   */
  saveTimeline: async (req, res) => {
    try {
      const { uid } = req.user;
      const { timeline, courseId } = req.body;

      if (!timeline || !courseId) {
        return res.status(400).json({
          success: false,
          error: 'Timeline data and course ID are required'
        });
      }

      if (!timeline.title) {
        return res.status(400).json({
          success: false,
          error: 'Timeline must have a title'
        });
      }

      if (!timeline.events || timeline.events.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Timeline must have at least one event'
        });
      }

      console.log(`Saving timeline for user ${uid}, course ${courseId}`);

      const result = await timelineService.saveTimeline(uid, timeline, courseId);

      res.json(result);
    } catch (error) {
      console.error('Error saving timeline:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save timeline',
        details: error.message
      });
    }
  },

  /**
   * Get saved timelines for a user
   * Endpoint: GET /timeline/saved
   */
  getSavedTimelines: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.query;

      console.log(`Getting saved timelines for user ${uid}${courseId ? `, course ${courseId}` : ''}`);

      const result = await timelineService.getSavedTimelines(uid, courseId);

      res.json(result);
    } catch (error) {
      console.error('Error getting saved timelines:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get saved timelines',
        details: error.message
      });
    }
  },

  /**
   * Delete a saved timeline
   * Endpoint: DELETE /timeline/:timelineId
   */
  deleteTimeline: async (req, res) => {
    try {
      const { uid } = req.user;
      const { timelineId } = req.params;

      if (!timelineId) {
        return res.status(400).json({
          success: false,
          error: 'Timeline ID is required'
        });
      }

      console.log(`Deleting timeline ${timelineId} for user ${uid}`);

      const result = await timelineService.deleteTimeline(uid, timelineId);

      res.json(result);
    } catch (error) {
      console.error('Error deleting timeline:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete timeline',
        details: error.message
      });
    }
  }
};

module.exports = timelineController;

