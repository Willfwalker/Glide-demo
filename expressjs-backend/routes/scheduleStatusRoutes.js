const express = require('express');
const router = express.Router();
const scheduleStatusController = require('../controllers/scheduleStatusController');
const authMiddleware = require('../middleware/auth');

/**
 * @route GET /api/schedule-status
 * @desc Get user's current schedule status (red/yellow/green)
 * @access Private
 */
router.get('/', authMiddleware, scheduleStatusController.getScheduleStatus);

module.exports = router;
