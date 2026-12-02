const express = require('express');
const router = express.Router();
const gradeImprovementController = require('../controllers/gradeImprovementController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// All grade improvement routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Get available courses for grade improvement analysis (no AI usage)
router.get('/available-courses', gradeImprovementController.getAvailableCourses);

// Get course performance data (no AI usage)
router.get('/course/:courseId/performance', gradeImprovementController.getCoursePerformanceData);

// Calculate grade targets - NEW endpoint (no AI usage, pure math)
router.get('/course/:courseId/grade-targets', gradeImprovementController.calculateGradeTargets);

// Generate improvement plan (heavy AI usage)
router.post('/generate-plan',
  validateJsonBody,
  validateRequiredFields(['courseId']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('GRADE_IMPROVEMENT'), // 2 tokens (deduct AFTER rate limit check)
  gradeImprovementController.generateImprovementPlan
);

// Generate specific grade roadmap (heavy AI usage)
router.post('/generate-grade-roadmap',
  validateJsonBody,
  validateRequiredFields(['courseId', 'targetGrade']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('GRADE_IMPROVEMENT'), // 2 tokens (deduct AFTER rate limit check)
  gradeImprovementController.generateSpecificGradeRoadmap
);

// Debug endpoint for course data inspection (no AI usage)
router.get('/debug-course/:courseId', gradeImprovementController.debugCourseData);

module.exports = router;
