const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All analytics routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Generate comprehensive academic analytics (heavy AI usage)
router.post('/generate',
  validateJsonBody,
  aiRateLimits.geminiHeavy,
  analyticsController.generateAnalytics
);

// Get latest analytics for user (no AI usage)
router.get('/latest', analyticsController.getLatestAnalytics);

// Get analytics history for user (no AI usage)
router.get('/history', analyticsController.getAnalyticsHistory);

module.exports = router;
