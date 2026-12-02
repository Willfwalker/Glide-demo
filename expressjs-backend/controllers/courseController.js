const canvasService = require('../services/canvasService');
const cacheService = require('../services/cacheService');

/**
 * Course controller for handling course-related routes  
 * Note: Course listing is now handled by currentCoursesController for better caching
 */
const courseController = {

  /**
   * Get calendar events
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCalendarEvents: async (req, res) => {
    try {
      const cacheKey = `calendar_events_${req.user?.uid || 'anonymous'}`;

      const events = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          return await canvasService.getCalendarEvents();
        },
        600, // 10 minutes TTL
        {
          endpoint: '/api/calendar-events',
          method: 'GET',
          userId: req.user?.uid
        }
      );

      res.json(events);
    } catch (error) {
      console.error('Error fetching calendar events:', error.message);
      res.status(500).json({ error: 'Failed to fetch calendar events' });
    }
  }
};

module.exports = courseController;
