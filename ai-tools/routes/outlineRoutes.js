const express = require('express');
const router = express.Router();
const outlineController = require('../controllers/outlineController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All outline routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Improve outline with AI suggestions (uses Gemini AI)
router.post('/improve',
  validateJsonBody,
  validateRequiredFields(['outlineText']),
  aiRateLimits.gemini,
  outlineController.improveOutline
);

module.exports = router;

