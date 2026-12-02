const express = require('express');
const referralController = require('../controllers/referralController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * Referral Routes
 * Handles referral code generation, click tracking, validation, and stats
 */

// Protected routes (require authentication)
router.get('/code', authMiddleware, referralController.getReferralCode);
router.get('/stats', authMiddleware, referralController.getStats);
router.get('/history', authMiddleware, referralController.getHistory);

// Public routes (no auth required for click tracking and validation)
router.post('/track-click', referralController.trackClick);
router.post('/validate', referralController.validateCode);

module.exports = router;
