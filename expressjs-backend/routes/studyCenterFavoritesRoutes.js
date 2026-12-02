const express = require('express');
const studyCenterFavoritesController = require('../controllers/studyCenterFavoritesController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get user's study center favorites
router.get('/study-center-favorites', authMiddleware, studyCenterFavoritesController.getStudyCenterFavorites);

// Update user's study center favorites (replace entire list)
router.put('/study-center-favorites', authMiddleware, studyCenterFavoritesController.updateStudyCenterFavorites);

// Add a tool to favorites
router.post('/study-center-favorites/add', authMiddleware, studyCenterFavoritesController.addToFavorites);

// Remove a tool from favorites
router.post('/study-center-favorites/remove', authMiddleware, studyCenterFavoritesController.removeFromFavorites);

module.exports = router;
