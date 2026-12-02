const express = require('express');
const router = express.Router();
const learningAssistantController = require('../controllers/learningAssistantController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');

/**
 * Learning Assistant Routes
 * Handles AI-powered learning assistance conversations
 */

// Health check
router.get('/health', learningAssistantController.healthCheck);

// Chat with learning assistant (streaming) - requires authentication
router.post('/chat/stream', auth, requireTokens('LEARNING_ASSISTANT'), learningAssistantController.chatStream); // 1 token

module.exports = router;
