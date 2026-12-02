const express = require('express');
const router = express.Router();
const calendarSearchController = require('../controllers/calendarSearchController');
const authMiddleware = require('../middleware/auth');

/**
 * Calendar Search Routes
 * Handles comprehensive class schedule search across multiple sources
 */

/**
 * @route POST /api/calendar-search/comprehensive
 * @desc Search for class schedules across all sources (Canvas, syllabus, class files)
 * @access Private
 * @body {Object} options - Search options
 * @body {boolean} options.includeSourceDetails - Include detailed source data in response
 * @body {Array} options.courseIds - Specific course IDs to search (optional)
 * @body {string} options.semester - Specific semester to search (optional)
 */
router.post('/comprehensive', authMiddleware, calendarSearchController.searchClassSchedules);

/**
 * @route POST /api/calendar-search/canvas
 * @desc Search Canvas specifically for class schedules
 * @access Private
 * @body {Object} options - Search options
 * @body {Array} options.courseIds - Specific course IDs to search (optional)
 * @body {boolean} options.includeInactive - Include inactive courses (optional)
 */
router.post('/canvas', authMiddleware, calendarSearchController.searchCanvasSchedules);

/**
 * @route POST /api/calendar-search/syllabus
 * @desc Search syllabus documents for class schedules
 * @access Private
 * @body {Object} options - Search options
 * @body {Array} options.courseIds - Specific course IDs to search (optional)
 * @body {Array} options.keywords - Additional keywords to search for (optional)
 */
router.post('/syllabus', authMiddleware, calendarSearchController.searchSyllabusSchedules);

/**
 * @route POST /api/calendar-search/class-files
 * @desc Search Canvas course files (uploaded by teachers) for schedules
 * @access Private
 * @body {Object} options - Search options
 * @body {Array} options.courseIds - Specific course IDs to search (optional)
 * @body {Array} options.fileTypes - Types of files to search (pdf, doc, txt, etc.)
 */
router.post('/class-files', authMiddleware, calendarSearchController.searchClassFileSchedules);

/**
 * @route GET /api/calendar-search/capabilities
 * @desc Get search capabilities and available sources for the user
 * @access Private
 */
router.get('/capabilities', authMiddleware, calendarSearchController.getSearchCapabilities);

module.exports = router;
