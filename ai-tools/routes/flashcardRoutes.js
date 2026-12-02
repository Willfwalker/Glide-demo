const express = require('express');
const router = express.Router();
const flashcardController = require('../controllers/flashcardController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');

// All flashcard routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Get available courses for flashcard generation (lazy loading, no AI usage)
router.get('/available-courses', flashcardController.getAvailableCourses);

// Get available documents for flashcard generation (no AI usage)
router.get('/available-documents', flashcardController.getAvailableDocuments);

// Get documents for a specific course (no AI usage)
router.get('/course-documents/:courseId', flashcardController.getCourseDocuments);

// Generate flashcards from selected documents (AI usage)
router.post('/generate',
  aiRateLimits.gemini, // Rate limit check BEFORE token deduction
  requireTokens('FLASHCARD_GENERATION'), // 2 tokens (deduct AFTER rate limit check)
  flashcardController.generateFlashcards
);

// Save starred flashcards
router.post('/save', flashcardController.saveFlashcards);

// Create manual flashcards
router.post('/create-manual', flashcardController.createManualFlashcards);

// Get saved flashcards
router.get('/saved', flashcardController.getSavedFlashcards);

// Delete saved flashcards
router.delete('/saved/:flashcardId', flashcardController.deleteFlashcard);

// Debug endpoint
router.get('/debug/documents', flashcardController.debugDocuments);

module.exports = router;
