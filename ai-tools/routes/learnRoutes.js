const express = require('express');
const router = express.Router();
const learnController = require('../controllers/learnController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All learn routes require authentication
router.use(auth);

// Apply rate limiting and usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Generate a lesson for a specific topic (heavy AI usage)
router.post('/generate-lesson',
  validateJsonBody,
  validateRequiredFields(['topic']),
  aiRateLimits.geminiHeavy,
  learnController.generateLesson
);

// Answer a question about a topic or lesson (medium AI usage)
router.post('/answer-question',
  validateJsonBody,
  validateRequiredFields(['question']),
  aiRateLimits.gemini,
  learnController.answerQuestion
);

// Generate a personalized learning path (heavy AI usage)
router.post('/generate-path',
  validateJsonBody,
  validateRequiredFields(['topic']),
  aiRateLimits.geminiHeavy,
  learnController.generateLearningPath
);

// Save a lesson
router.post('/save-lesson',
  validateJsonBody,
  validateRequiredFields(['lesson']),
  learnController.saveLesson
);

// Get saved lessons
router.get('/saved-lessons', learnController.getSavedLessons);

// Save a learning path
router.post('/save-path',
  validateJsonBody,
  validateRequiredFields(['learningPath']),
  learnController.saveLearningPath
);

// Get saved learning paths
router.get('/saved-paths', learnController.getSavedLearningPaths);

// Update lesson progress
router.put('/lesson/:lessonId/progress',
  validateJsonBody,
  validateRequiredFields(['progress']),
  learnController.updateLessonProgress
);

module.exports = router;
