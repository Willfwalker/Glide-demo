const express = require('express');
const router = express.Router();
const notesController = require('../controllers/notesController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');

// All notes routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

/**
 * GET /course/:courseId
 * Get all notes for a specific course
 * 
 * This aggregates different types of notes:
 * - Lecture notes saved to Google Drive
 * - Other document notes
 * 
 * Params:
 * - courseId: Course ID to get notes for
 * 
 * Rate limit: Light (no AI usage)
 */
router.get('/course/:courseId', notesController.getCourseNotes);

/**
 * GET /all
 * Get all notes for the user across all courses
 * 
 * Query params:
 * - limit: Maximum number of notes to return (default: 50)
 * 
 * Rate limit: Light (no AI usage)
 */
router.get('/all', notesController.getAllNotes);

module.exports = router;
