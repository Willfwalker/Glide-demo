const express = require('express');
const router = express.Router();
const freeTrialController = require('../controllers/freeTrialController');
const authMiddleware = require('../middleware/auth');

/**
 * Free Trial Routes
 * All routes require authentication
 */

// Initialize free trial for authenticated user
router.post('/initialize', authMiddleware, freeTrialController.initializeFreeTrial);

// Check trial status
router.get('/status', authMiddleware, freeTrialController.checkTrialStatus);

module.exports = router;
