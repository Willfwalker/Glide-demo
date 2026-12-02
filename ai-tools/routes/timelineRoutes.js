const express = require('express');
const router = express.Router();
const timelineController = require('../controllers/timelineController');
const auth = require('../middleware/auth');

/**
 * Timeline Routes
 * All routes require authentication via authMiddleware
 */

// Apply authentication to all timeline routes
router.use(auth);

// Save timeline to Firebase
router.post('/save', timelineController.saveTimeline);

// Get saved timelines
router.get('/saved', timelineController.getSavedTimelines);

// Delete a timeline
router.delete('/:timelineId', timelineController.deleteTimeline);

module.exports = router;

