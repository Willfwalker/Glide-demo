const express = require('express');
const router = express.Router();
const notesChatController = require('../controllers/notesChatController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields } = require('../utils/requestValidator');

// All notes chat routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Get available courses for notes chat (no AI usage)
router.get('/available-courses', notesChatController.getAvailableCourses);

// Get documents for a specific course (no AI usage)
router.get('/course-documents/:courseId', notesChatController.getCourseDocuments);

// Start a conversation about notes (heavy AI usage - document analysis + conversation)
router.post('/start-conversation',
  validateJsonBody,
  validateRequiredFields(['documentIds', 'initialMessage']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('NOTES_CHAT'), // 1 token (deduct AFTER rate limit check)
  notesChatController.startConversation
);

// Start a conversation with streaming response (heavy AI usage - document analysis + conversation)
router.post('/start-conversation-stream',
  validateJsonBody,
  validateRequiredFields(['documentIds', 'initialMessage']),
  aiRateLimits.geminiHeavy, // Rate limit check BEFORE token deduction
  requireTokens('NOTES_CHAT'), // 1 token (deduct AFTER rate limit check)
  notesChatController.startConversationStream
);

// Continue a conversation (AI usage for chat responses)
router.post('/conversation/:conversationId/continue',
  validateJsonBody,
  validateRequiredFields(['message']),
  aiRateLimits.gemini, // Rate limit check BEFORE token deduction
  requireTokens('NOTES_CHAT'), // 1 token (deduct AFTER rate limit check)
  notesChatController.continueConversation
);

// Continue a conversation with streaming response (AI usage for chat responses)
router.post('/conversation/:conversationId/continue-stream',
  validateJsonBody,
  validateRequiredFields(['message']),
  aiRateLimits.gemini, // Rate limit check BEFORE token deduction
  requireTokens('NOTES_CHAT'), // 1 token (deduct AFTER rate limit check)
  notesChatController.continueConversationStream
);

// Get conversation history (no AI usage)
router.get('/conversation/:conversationId', notesChatController.getConversation);

// Get all conversations for a user (no AI usage)
router.get('/conversations', notesChatController.getUserConversations);

// Delete a conversation (no AI usage)
router.delete('/conversation/:conversationId', notesChatController.deleteConversation);

module.exports = router;
