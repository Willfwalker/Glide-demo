const express = require('express');
const router = express.Router();
const LoggingController = require('../controllers/loggingController');
const authMiddleware = require('../middleware/auth');

/**
 * Logging Routes
 * Provides endpoints for monitoring and testing the logging system
 */

/**
 * @route GET /api/logging/status
 * @desc Get logging system status and statistics
 * @access Private (requires authentication)
 */
router.get('/status', authMiddleware, LoggingController.getLoggingStatus);

/**
 * @route GET /api/logging/gemini-usage
 * @desc Get recent Gemini API usage summary
 * @access Private (requires authentication)
 * @query {number} hours - Number of hours to look back (default: 24, max: 168)
 */
router.get('/gemini-usage', authMiddleware, LoggingController.getGeminiUsageSummary);

/**
 * @route POST /api/logging/test
 * @desc Test the logging system
 * @access Private (requires authentication)
 * @body {string} testType - Type of test to run ('basic' or 'full')
 */
router.post('/test', authMiddleware, LoggingController.testLogging);

/**
 * @route GET /api/logging/config
 * @desc Get current logging configuration
 * @access Private (requires authentication)
 */
router.get('/config', authMiddleware, LoggingController.getLoggingConfig);

module.exports = router;
