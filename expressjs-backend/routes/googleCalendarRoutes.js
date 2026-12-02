const express = require('express');
const googleCalendarController = require('../controllers/googleCalendarController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * Google Calendar API Routes
 * All routes require authentication
 */

/**
 * @route POST /api/calendar/google/events
 * @desc Get Google Calendar events for a date range or create a new event
 * @access Private
 * @body {string} startDate - Start date in ISO format (for GET)
 * @body {string} endDate - End date in ISO format (for GET)
 * @body {Object} eventData - Event data (for POST)
 * @body {string} calendarId - Calendar ID (optional, defaults to 'primary')
 */
router.post('/events', authMiddleware, (req, res) => {
  // If eventData is provided, create an event; otherwise, get events
  if (req.body.eventData) {
    googleCalendarController.createEvent(req, res);
  } else {
    googleCalendarController.getEvents(req, res);
  }
});

/**
 * @route POST /api/calendar/google/events/day
 * @desc Get Google Calendar events for a specific day
 * @access Private
 * @body {string} date - Date in YYYY-MM-DD format
 * @body {string} calendarId - Calendar ID (optional, defaults to 'primary')
 */
router.post('/events/day', authMiddleware, googleCalendarController.getEventsForDay);

/**
 * @route PUT /api/calendar/google/events/:googleEventId
 * @desc Update an existing event in Google Calendar
 * @access Private
 * @param {string} googleEventId - Google Calendar event ID
 * @body {Object} eventData - Updated event data
 * @body {string} calendarId - Calendar ID (optional, defaults to 'primary')
 */
router.put('/events/:googleEventId', authMiddleware, googleCalendarController.updateEvent);

/**
 * @route DELETE /api/calendar/google/events/:googleEventId
 * @desc Delete an event from Google Calendar
 * @access Private
 * @param {string} googleEventId - Google Calendar event ID
 * @body {string} calendarId - Calendar ID (optional, defaults to 'primary')
 */
router.delete('/events/:googleEventId', authMiddleware, googleCalendarController.deleteEvent);



/**
 * @route GET /api/calendar/google/access
 * @desc Check if user has Google Calendar access
 * @access Private
 */
router.get('/access', authMiddleware, googleCalendarController.checkAccess);

/**
 * @route POST /api/calendar/google/sync
 * @desc Trigger a manual sync of all events with Google Calendar
 * @access Private
 */
router.post('/sync', authMiddleware, googleCalendarController.syncEvents);

module.exports = router;
