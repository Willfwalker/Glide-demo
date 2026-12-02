const express = require('express');
// Use the optimized controller for better performance
const currentCoursesController = require('../controllers/currentCoursesControllerOptimized');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get current courses with optimized database-first approach (Phase 2 OPTIMIZED)
router.get('/courses/current', authMiddleware, currentCoursesController.getCurrentCourses);

// Debug endpoint to check performance metrics and cache status
router.get('/courses/debug/performance', authMiddleware, currentCoursesController.debugPerformance);

// Cache management endpoint for testing
router.post('/courses/cache/clear', authMiddleware, currentCoursesController.clearCache);

module.exports = router;
