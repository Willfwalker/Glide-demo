const express = require('express');
const router = express.Router();
const citationController = require('../controllers/citationController');
const authMiddleware = require('../middleware/auth');

/**
 * Citation Routes
 * All routes require authentication
 */

// Extract metadata from URL
router.post('/extract-metadata', authMiddleware, citationController.extractMetadata);

// Generate citation in specified format
router.post('/generate', authMiddleware, citationController.generateCitation);

// Save bibliography to Firebase
router.post('/save', authMiddleware, citationController.saveBibliography);

// Get saved bibliographies
router.get('/saved', authMiddleware, citationController.getSavedBibliographies);

module.exports = router;
