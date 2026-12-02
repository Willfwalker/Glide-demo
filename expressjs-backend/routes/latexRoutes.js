const express = require('express');
const latexController = require('../controllers/latexController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * LaTeX Compilation Routes
 */

// Compile LaTeX to PDF
router.post('/latex/compile', authMiddleware, latexController.compileToPDF);

// Check LaTeX compiler availability (for health checks)
router.get('/latex/availability', authMiddleware, latexController.checkAvailability);

module.exports = router;
