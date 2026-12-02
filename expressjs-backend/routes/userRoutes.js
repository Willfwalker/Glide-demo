const express = require('express');
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Protected routes (authentication required)
router.get('/user', authMiddleware, userController.getCurrentUser);
router.get('/todo', authMiddleware, userController.getTodoItems);
router.get('/user/name', authMiddleware, userController.getUserName);
router.post('/user/name', authMiddleware, userController.storeUserName);
router.get('/user/status', authMiddleware, userController.getUserStatus);

module.exports = router;
