const express = require('express');
const router = express.Router();
const practiceQuizController = require('../controllers/practiceQuizController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All practice quiz routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Get available documents for quiz generation (no AI usage)
router.get('/available-documents', practiceQuizController.getAvailableDocuments);

// Get available documents (legacy endpoint) (no AI usage)
router.get('/available-documents-legacy', practiceQuizController.getAvailableDocumentsLegacy);

// Get available courses (no AI usage)
router.get('/available-courses', practiceQuizController.getAvailableCourses);

// Get documents for a specific course (no AI usage)
router.get('/course-documents/:courseId', practiceQuizController.getCourseDocuments);

// Generate practice quiz from documents (heavy AI usage)
router.post('/generate',
  validateJsonBody,
  validateRequiredFields(['documentIds']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('PRACTICE_QUIZ'), // 3 tokens (deduct AFTER rate limit check)
  practiceQuizController.generatePracticeQuiz
);

// Save practice quiz (no AI usage)
router.post('/save',
  validateJsonBody,
  validateRequiredFields(['practiceQuiz']),
  practiceQuizController.savePracticeQuiz
);

// Grade individual question (AI usage for written questions only)
router.post('/grade-question',
  validateJsonBody,
  validateRequiredFields(['question', 'userAnswer']),
  aiRateLimits.gemini,
  practiceQuizController.gradeQuestion
);

// Generate quiz feedback (AI usage for feedback analysis)
router.post('/feedback',
  validateJsonBody,
  validateRequiredFields(['practiceQuiz', 'userAnswers']),
  aiRateLimits.gemini,
  practiceQuizController.generateQuizFeedback
);

// Get saved practice quizzes (no AI usage)
router.get('/saved', practiceQuizController.getSavedPracticeQuizzes);

module.exports = router;
