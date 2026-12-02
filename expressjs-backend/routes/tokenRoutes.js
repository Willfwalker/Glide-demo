const express = require('express');
const tokenController = require('../controllers/tokenController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * Token Routes
 * All routes require authentication via Firebase JWT
 */

// Get current token balance
router.get('/balance', authMiddleware, tokenController.getBalance);

// Get token transaction history
router.get('/history', authMiddleware, tokenController.getHistory);

// Create Stripe Checkout Session for token purchase
router.post('/purchase', authMiddleware, tokenController.purchaseTokens);

// Check if user has sufficient tokens for a cost
router.get('/check', authMiddleware, tokenController.checkSufficient);

// Deduct tokens for an AI operation (called by AI Tools backend)
router.post('/deduct', authMiddleware, tokenController.deductTokens);

// Refund tokens for failed operations (called by AI Tools backend)
router.post('/refund', authMiddleware, tokenController.refundTokens);

module.exports = router;
