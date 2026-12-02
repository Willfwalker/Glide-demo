const express = require('express');
const router = express.Router();
const citationController = require('../controllers/citationController');
const authMiddleware = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');

/**
 * Citation Routes
 * Handles citation generation using citation-js library
 */

// Generate a single citation from DOI, URL, or BibTeX
// POST /citation/generate
// Body: { input: string, style: string }
router.post('/generate', authMiddleware, requireTokens('CITATION_GENERATOR'), citationController.generateSingleCitation); // 1 token

// Generate multiple citations in batch
// POST /citation/generate-batch
// Body: { citations: [{ input: string, style: string }] }
router.post('/generate-batch', authMiddleware, requireTokens('CITATION_GENERATOR'), citationController.generateBatchCitations); // 1 token

// Get citation metadata without formatting
// POST /citation/metadata
// Body: { input: string }
router.post('/metadata', authMiddleware, citationController.getMetadata);

// Extract metadata from URL (for web scraping)
// POST /citation/extract-metadata
// Body: { url: string }
router.post('/extract-metadata', authMiddleware, citationController.extractMetadata);

// Save bibliography to Firebase
// POST /citation/save-bibliography
// Body: { bibliography: object }
router.post('/save-bibliography', authMiddleware, citationController.saveBibliography);

// Get saved bibliographies
// GET /citation/saved-bibliographies
router.get('/saved-bibliographies', authMiddleware, citationController.getSavedBibliographies);

module.exports = router;

