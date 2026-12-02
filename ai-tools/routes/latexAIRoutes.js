const express = require('express');
const router = express.Router();
const latexAIController = require('../controllers/latexAIController');
const authMiddleware = require('../middleware/auth');

/**
 * LaTeX AI Routes
 * All routes require authentication
 */

// Convert natural language to LaTeX
router.post('/convert', authMiddleware, (req, res) => {
  latexAIController.convert(req, res);
});

// Fix LaTeX syntax errors
router.post('/fix-syntax', authMiddleware, (req, res) => {
  latexAIController.fixSyntax(req, res);
});

// Solve math problem
router.post('/solve-problem', authMiddleware, (req, res) => {
  latexAIController.solveProblem(req, res);
});

module.exports = router;
