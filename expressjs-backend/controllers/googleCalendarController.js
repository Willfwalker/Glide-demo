const googleCalendarService = require('../services/googleCalendarService');
const firebaseService = require('../services/firebaseService');

/**
 * Google Calendar Controller
 * Handles API endpoints for Google Calendar integration
 */
const googleCalendarController = {
  /**
   * Get Google Calendar events for a date range
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getEvents: async (req, res) => {
    try {
      const { uid } = req.user;
      const { startDate, endDate, calendarId = 'primary' } = req.body;

      if (!startDate || !endDate) {
        return res.status(400).json({ 
          error: 'Start date and end date are required' 
        });
      }

      console.log(`Fetching Google Calendar events for user ${uid} from ${startDate} to ${endDate}`);

      const events = await googleCalendarService.getEvents(uid, startDate, endDate, calendarId);

      res.json({
        success: true,
        events: events,
        count: events.length
      });
    } catch (error) {
      console.error('Error fetching Google Calendar events:', error);
      
      if (error.message.includes('access token expired')) {
        return res.status(401).json({ 
          error: 'Google Calendar access expired. Please re-authenticate.',
          code: 'TOKEN_EXPIRED'
        });
      }
      
      res.status(500).json({ 
        error: 'Failed to fetch Google Calendar events',
        details: error.message 
      });
    }
  },

  /**
   * Get Google Calendar events for a specific day
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getEventsForDay: async (req, res) => {
    try {
      const { uid } = req.user;
      const { date, calendarId = 'primary' } = req.body;

      if (!date) {
        return res.status(400).json({ 
          error: 'Date is required' 
        });
      }

      console.log(`Fetching Google Calendar events for user ${uid} on ${date}`);

      const events = await googleCalendarService.getEventsForDay(uid, date, calendarId);

      res.json({
        success: true,
        events: events,
        count: events.length,
        date: date
      });
    } catch (error) {
      console.error('Error fetching Google Calendar events for day:', error);
      
      if (error.message.includes('access token expired')) {
        return res.status(401).json({ 
          error: 'Google Calendar access expired. Please re-authenticate.',
          code: 'TOKEN_EXPIRED'
        });
      }
      
      res.status(500).json({ 
        error: 'Failed to fetch Google Calendar events for day',
        details: error.message 
      });
    }
  },

  /**
   * Create a new event in Google Calendar
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createEvent: async (req, res) => {
    try {
      const { uid } = req.user;
      const { eventData, calendarId = 'primary' } = req.body;

      if (!eventData) {
        return res.status(400).json({ 
          error: 'Event data is required' 
        });
      }

      console.log(`Creating Google Calendar event for user ${uid}:`, eventData.title);

      const createdEvent = await googleCalendarService.createEvent(uid, eventData, calendarId);

      res.json({
        success: true,
        event: createdEvent,
        googleEventId: createdEvent.extendedProps?.googleEventId
      });
    } catch (error) {
      console.error('Error creating Google Calendar event:', error);
      
      if (error.message.includes('access token expired')) {
        return res.status(401).json({ 
          error: 'Google Calendar access expired. Please re-authenticate.',
          code: 'TOKEN_EXPIRED'
        });
      }
      
      res.status(500).json({ 
        error: 'Failed to create Google Calendar event',
        details: error.message 
      });
    }
  },

  /**
   * Update an existing event in Google Calendar
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateEvent: async (req, res) => {
    try {
      const { uid } = req.user;
      const { googleEventId } = req.params;
      const { eventData, calendarId = 'primary' } = req.body;

      if (!googleEventId) {
        return res.status(400).json({ 
          error: 'Google event ID is required' 
        });
      }

      if (!eventData) {
        return res.status(400).json({ 
          error: 'Event data is required' 
        });
      }

      console.log(`Updating Google Calendar event ${googleEventId} for user ${uid}`);

      const updatedEvent = await googleCalendarService.updateEvent(uid, googleEventId, eventData, calendarId);

      res.json({
        success: true,
        event: updatedEvent,
        googleEventId: updatedEvent.extendedProps?.googleEventId
      });
    } catch (error) {
      console.error('Error updating Google Calendar event:', error);
      
      if (error.message.includes('access token expired')) {
        return res.status(401).json({ 
          error: 'Google Calendar access expired. Please re-authenticate.',
          code: 'TOKEN_EXPIRED'
        });
      }
      
      res.status(500).json({ 
        error: 'Failed to update Google Calendar event',
        details: error.message 
      });
    }
  },

  /**
   * Delete an event from Google Calendar
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  deleteEvent: async (req, res) => {
    try {
      const { uid } = req.user;
      const { googleEventId } = req.params;

      // Ensure request body exists and extract calendarId with default
      const requestBody = req.body || {};
      const { calendarId = 'primary' } = requestBody;

      if (!googleEventId) {
        return res.status(400).json({
          error: 'Google event ID is required'
        });
      }

      const result = await googleCalendarService.deleteEvent(uid, googleEventId, calendarId);

      // Check if this was a "not found" case vs actual deletion
      const message = result.alreadyDeleted
        ? 'Event was already deleted from Google Calendar'
        : 'Event deleted successfully from Google Calendar';

      res.json({
        success: true,
        message: message,
        alreadyDeleted: result.alreadyDeleted || false
      });
    } catch (error) {
      console.error('Error deleting Google Calendar event:', error);

      if (error.message.includes('access token expired')) {
        return res.status(401).json({
          error: 'Google Calendar access expired. Please re-authenticate.',
          code: 'TOKEN_EXPIRED'
        });
      }

      res.status(500).json({
        error: 'Failed to delete Google Calendar event',
        details: error.message
      });
    }
  },

  /**
   * Check if user has Google Calendar access
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  checkAccess: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Checking Google Calendar access for user ${uid}`);

      const hasAccess = await googleCalendarService.hasCalendarAccess(uid);

      res.json({
        success: true,
        hasAccess: hasAccess
      });
    } catch (error) {
      console.error('Error checking Google Calendar access:', error);
      
      res.status(500).json({ 
        error: 'Failed to check Google Calendar access',
        details: error.message 
      });
    }
  },

  /**
   * Sync all events with Google Calendar
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  syncEvents: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Starting Google Calendar sync for user ${uid}`);

      // This is a placeholder for a more comprehensive sync implementation
      // For now, we'll just return a success message
      res.json({
        success: true,
        message: 'Calendar sync initiated',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error syncing Google Calendar events:', error);
      
      res.status(500).json({
        error: 'Failed to sync Google Calendar events',
        details: error.message
      });
    }
  },


};

module.exports = googleCalendarController;
