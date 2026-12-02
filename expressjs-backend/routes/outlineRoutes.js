const express = require('express');
const router = express.Router();
const outlineController = require('../controllers/outlineController');
const authMiddleware = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authMiddleware);

// POST /api/outline/improve - Improve outline with AI
router.post('/improve', outlineController.improveOutline);

// GET /api/outline/saved - Get saved outlines
router.get('/saved', outlineController.getSavedOutlines);

module.exports = router;
