const express = require('express');
const router = express.Router();
const schoolCheckController = require('../controllers/schoolCheckController');
const authMiddleware = require('../middleware/auth');

/**
 * School Check Routes
 * Handles checking if user's school is supported
 */

// Check if user's school is Belhaven (requires authentication)
router.get('/check-access', authMiddleware, schoolCheckController.checkSchoolAccess);

module.exports = router;
