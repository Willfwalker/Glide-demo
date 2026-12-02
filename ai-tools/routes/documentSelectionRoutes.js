const express = require('express');
const router = express.Router();
const documentSelectionController = require('../controllers/documentSelectionController');
const auth = require('../middleware/auth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields } = require('../utils/requestValidator');

// All document selection routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Health check endpoint (no AI usage)
router.get('/health', documentSelectionController.healthCheck);

// Get available documents grouped by semester (no AI usage)
router.get('/available-documents', documentSelectionController.getAvailableDocuments);

// Get available courses without documents (no AI usage)
router.get('/available-courses', documentSelectionController.getAvailableCourses);

// Get documents for a specific course (no AI usage)
router.get('/course-documents/:courseId', documentSelectionController.getCourseDocuments);

// Create a new Google Document (no AI usage, but creates external resource)
router.post('/create-document',
  validateJsonBody,
  validateRequiredFields(['courseId', 'title']),
  documentSelectionController.createDocument
);

module.exports = router;
