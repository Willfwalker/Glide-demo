const express = require('express');
const userSettingsController = require('../controllers/userSettingsController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get user's settings
router.get('/user-settings', authMiddleware, userSettingsController.getUserSettings);

// Update user's settings
router.put('/user-settings', authMiddleware, userSettingsController.updateUserSettings);

// Reset user's settings to default
router.delete('/user-settings', authMiddleware, userSettingsController.resetUserSettings);

module.exports = router;
