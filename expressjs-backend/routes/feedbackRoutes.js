const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');

/**
 * Feedback Routes
 * Handles user feedback submissions
 */

// Submit feedback (no authentication required, but will use auth if available)
router.post('/feedback', feedbackController.submitFeedback);

module.exports = router;

