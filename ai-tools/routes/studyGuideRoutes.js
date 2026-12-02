const express = require('express');
const router = express.Router();
const studyGuideController = require('../controllers/studyGuideController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All study guide routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Get available documents for study guide generation (no AI usage)
router.get('/available-documents', studyGuideController.getAvailableDocuments);

// Get available documents (legacy endpoint) (no AI usage)
router.get('/available-documents-legacy', studyGuideController.getAvailableDocumentsLegacy);

// Get available courses (no AI usage)
router.get('/available-courses', studyGuideController.getAvailableCourses);

// Get documents for a specific course (no AI usage)
router.get('/course-documents/:courseId', studyGuideController.getCourseDocuments);

// Validate documents before generation (no AI usage)
router.post('/validate-documents',
  validateJsonBody,
  validateRequiredFields(['documentIds']),
  studyGuideController.validateDocuments
);

// Generate study guide from documents (heavy AI usage)
router.post('/generate',
  validateJsonBody,
  validateRequiredFields(['documentIds']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('STUDY_GUIDE'), // 3 tokens (deduct AFTER rate limit check)
  studyGuideController.generateStudyGuide
);

// Save study guide (no AI usage)
router.post('/save',
  validateJsonBody,
  validateRequiredFields(['studyGuide']),
  studyGuideController.saveStudyGuide
);

// Get saved study guides (no AI usage)
router.get('/saved', studyGuideController.getSavedStudyGuides);

// Debug endpoint to test authentication
router.get('/auth-test', (req, res) => {
  res.json({
    success: true,
    message: 'Authentication successful',
    user: req.user,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
