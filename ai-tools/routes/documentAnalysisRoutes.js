const express = require('express');
const router = express.Router();
const documentAnalysisController = require('../controllers/documentAnalysisController');
const authMiddleware = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// Apply authentication to all routes
router.use(authMiddleware);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

/**
 * GET /available-documents
 * Get available documents grouped by semester for document analysis
 * Uses unified document selection service
 */
router.get('/available-documents', documentAnalysisController.getAvailableDocuments);

/**
 * GET /available-courses
 * Get available courses for document analysis
 * Uses unified document selection service
 */
router.get('/available-courses', documentAnalysisController.getAvailableCourses);

/**
 * GET /course-documents/:courseId
 * Get documents for a specific course for document analysis
 * Uses unified document selection service
 */
router.get('/course-documents/:courseId', documentAnalysisController.getCourseDocuments);

/**
 * GET /document-content/:documentId
 * Get content for a specific document
 */
router.get('/document-content/:documentId', documentAnalysisController.getDocumentContent);

/**
 * POST /analyze
 * Analyze document content for structure, gaps, and flow
 * 
 * Body (JSON):
 * - documentId: Document ID (required)
 * - content: Document content to analyze (required)
 * 
 * Rate limit: Heavy AI usage (Gemini for document analysis)
 */
router.post('/analyze',
  validateJsonBody,
  validateRequiredFields(['documentId', 'content']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('DOCUMENT_ANALYSIS'), // 5 tokens (deduct AFTER rate limit check)
  documentAnalysisController.analyzeDocument
);

module.exports = router;
