const express = require('express');
const courseDetailsController = require('../controllers/courseDetailsController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get course detail section (lazy loading support)
// Query param: section (home, people, modules, pages, files, syllabus, settings)
router.get('/courses/:courseId/details', authMiddleware, courseDetailsController.getCourseDetailSection);

// Mark a module item as done
router.put('/courses/:courseId/modules/:moduleId/items/:itemId/done', authMiddleware, courseDetailsController.markModuleItemDone);

module.exports = router;
