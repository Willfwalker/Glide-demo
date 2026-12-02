const express = require('express');
const router = express.Router();
const resourceFinderController = require('../controllers/resourceFinderController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields } = require('../utils/requestValidator');

// All resource finder routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Generate search queries from user prompt (AI usage)
router.post('/generate-queries',
  validateJsonBody,
  validateRequiredFields(['prompt']),
  aiRateLimits.gemini,
  resourceFinderController.generateSearchQueries
);

// Search for academic resources (uses Academic APIs + Google Search)
router.post('/search',
  validateJsonBody,
  validateRequiredFields(['prompt']),
  aiRateLimits.academicAndSearch,
  resourceFinderController.searchResources
);

// Get search suggestions (no AI usage)
router.get('/suggestions', resourceFinderController.getSearchSuggestions);

// Test academic APIs (debug endpoint - uses Academic APIs)
router.post('/test-apis', aiRateLimits.academicAPIs, resourceFinderController.testAcademicAPIs);

module.exports = router;
