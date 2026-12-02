const express = require('express');
const documentAnalyzerController = require('../controllers/documentAnalyzerController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get available courses for document analysis (lazy loading)
router.get('/courses', authMiddleware, documentAnalyzerController.getAvailableCourses);

// Get documents for a specific course for document analysis
router.get('/courses/:courseId/documents', authMiddleware, documentAnalyzerController.getCourseDocuments);

// Get content for a specific document
router.get('/documents/:documentId/content', authMiddleware, documentAnalyzerController.getDocumentContent);

// Analyze document content
router.post('/analyze', authMiddleware, documentAnalyzerController.analyzeDocument);

module.exports = router;
