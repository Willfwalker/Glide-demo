const express = require('express');
const accountController = require('../controllers/accountController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * DELETE /api/account
 * Delete user account and all associated data
 * Requires authentication
 * Body: { confirmEmail: string } (optional)
 */
router.delete('/account', authMiddleware, accountController.deleteAccount);

module.exports = router;

