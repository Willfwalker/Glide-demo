const express = require('express');
const router = express.Router();
const waitlistController = require('../controllers/waitlistController');
const authMiddleware = require('../middleware/auth');

/**
 * Waitlist Routes
 * Handles school expansion waitlist functionality
 */

// Add email to waitlist (no authentication required)
router.post('/add', waitlistController.addToWaitlist);

// Get waitlist for specific school (authentication required for admin access)
router.get('/school/:schoolId', authMiddleware, waitlistController.getWaitlistBySchool);

// Get all waitlist entries (authentication required for admin access)
router.get('/all', authMiddleware, waitlistController.getAllWaitlist);

module.exports = router;
