const express = require('express');
const courseController = require('../controllers/courseController');

const router = express.Router();

// Note: Course listing is now handled by /api/courses/current for better performance
// with database-first approach and semester filtering

// Get calendar events
router.get('/calendar_events', courseController.getCalendarEvents);

module.exports = router;
