const express = require('express');
const router = express.Router();
const videoRecommenderController = require('../controllers/videoRecommenderController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields } = require('../utils/requestValidator');

// All video recommender routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Get video recommendations (uses both Gemini AI + YouTube API)
router.post('/search',
  validateJsonBody,
  validateRequiredFields(['topic']),
  aiRateLimits.geminiAndYoutube,
  videoRecommenderController.getVideoRecommendations
);
router.post('/recommend',
  validateJsonBody,
  validateRequiredFields(['topic']),
  aiRateLimits.geminiAndYoutube,
  videoRecommenderController.getVideoRecommendations
); // Legacy endpoint

// Get popular educational topics (no AI usage)
router.get('/topics', videoRecommenderController.getPopularTopics);

// Get search suggestions (no AI usage)
router.get('/suggestions', videoRecommenderController.getSearchSuggestions);

// Test video recommender functionality (debug endpoint - uses AI + YouTube)
router.post('/test', aiRateLimits.geminiAndYoutube, videoRecommenderController.testVideoRecommender);

module.exports = router;
