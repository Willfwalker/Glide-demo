const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Public routes (no authentication required)
router.post('/register', authController.register);
router.post('/validate-canvas-credentials', authController.validateCanvasCredentials);

// Twilio phone verification routes (no authentication required)
router.post('/send-code', authController.sendVerificationCode);
router.post('/verify-code', authController.verifyPhoneCode);

// Protected routes (authentication required)
router.post('/canvas-credentials', authMiddleware, authController.storeCanvasCredentials);
router.post('/store-canvas-credentials', authMiddleware, authController.storeCanvasCredentialsForSetup);
router.get('/canvas-credentials', authMiddleware, authController.getCanvasCredentials);
router.get('/courses', authMiddleware, authController.getUserCourses);
router.post('/courses/refresh', authMiddleware, authController.refreshUserCourses);
router.post('/courses/update-status', authMiddleware, authController.updateCourseStatus);
router.post('/courses/ensure', authMiddleware, authController.ensureUserHasCourses);

// Legal consent routes
router.post('/consent', authMiddleware, authController.storeConsent);

// Setup completion routes
router.post('/user/setup-complete', authMiddleware, authController.markSetupComplete);

module.exports = router;
