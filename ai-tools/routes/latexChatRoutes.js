const express = require('express');
const router = express.Router();
const latexChatController = require('../controllers/latexChatController');
const authMiddleware = require('../middleware/auth');

/**
 * LaTeX chat routes
 * All routes require authentication
 */

// Stream chat about LaTeX document
router.post('/stream', authMiddleware, (req, res) => {
  latexChatController.streamChat(req, res);
});

// Clear conversation history
router.delete('/conversation/:conversationId', authMiddleware, (req, res) => {
  latexChatController.clearConversation(req, res);
});

module.exports = router;
