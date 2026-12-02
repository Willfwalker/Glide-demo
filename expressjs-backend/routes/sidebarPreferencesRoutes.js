const express = require('express');
const sidebarPreferencesController = require('../controllers/sidebarPreferencesController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get user's sidebar preferences
router.get('/sidebar-preferences', authMiddleware, sidebarPreferencesController.getSidebarPreferences);

// Update user's sidebar preferences
router.put('/sidebar-preferences', authMiddleware, sidebarPreferencesController.updateSidebarPreferences);

// Reset user's sidebar preferences to default
router.delete('/sidebar-preferences', authMiddleware, sidebarPreferencesController.resetSidebarPreferences);

module.exports = router;
