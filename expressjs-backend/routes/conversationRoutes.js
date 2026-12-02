const express = require('express');
const router = express.Router();
const canvasService = require('../services/canvasService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/upload');

/**
 * GET /conversations/unread_count
 * Must be before :conversationId param route
 */
router.get('/conversations/unread_count', authMiddleware, async (req, res) => {
  try {
    const credentials = await getCanvasCredentialsFromRequest(req);
    const result = await canvasService.getUnreadConversationCount(credentials);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /conversations/upload_file
 * Upload a file for use in a conversation message
 */
router.post('/conversations/upload_file', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file provided' });
    }
    const credentials = await getCanvasCredentialsFromRequest(req);
    const fileData = {
      name: req.file.originalname,
      size: req.file.size,
      content_type: req.file.mimetype,
      buffer: req.file.buffer
    };
    const result = await canvasService.uploadConversationFile(fileData, credentials);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error uploading conversation file:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /conversations
 * List conversations with optional scope and filter
 */
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const { scope, filter } = req.query;
    const credentials = await getCanvasCredentialsFromRequest(req);
    const conversations = await canvasService.getConversations({
      ...credentials,
      scope,
      filter
    });
    res.json({ success: true, data: conversations });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /conversations/:conversationId
 * Get single conversation with messages
 */
router.get('/conversations/:conversationId', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const credentials = await getCanvasCredentialsFromRequest(req);
    const conversation = await canvasService.getConversation(conversationId, credentials);
    res.json({ success: true, data: conversation });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /conversations
 * Create a new conversation
 */
router.post('/conversations', authMiddleware, async (req, res) => {
  try {
    const credentials = await getCanvasCredentialsFromRequest(req);
    const result = await canvasService.createConversation(req.body, credentials);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Error creating conversation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /conversations/:conversationId/add_message
 * Reply to a conversation
 */
router.post('/conversations/:conversationId/add_message', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const credentials = await getCanvasCredentialsFromRequest(req);
    const result = await canvasService.addMessage(conversationId, req.body, credentials);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error adding message:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /conversations/:conversationId
 * Update conversation state (read/archived/starred)
 */
router.put('/conversations/:conversationId', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const credentials = await getCanvasCredentialsFromRequest(req);
    const result = await canvasService.updateConversation(conversationId, req.body, credentials);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error updating conversation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /search/recipients
 * Search for message recipients
 */
router.get('/search/recipients', authMiddleware, async (req, res) => {
  try {
    const { search, context, type } = req.query;
    const credentials = await getCanvasCredentialsFromRequest(req);
    const results = await canvasService.searchRecipients(search, {
      ...credentials,
      context,
      type
    });
    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error searching recipients:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
