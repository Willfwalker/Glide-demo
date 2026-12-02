const express = require('express');
const materialsController = require('../controllers/materialsController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get materials for a specific class (protected route)
router.get('/classes/:classId/materials', authMiddleware, materialsController.getClassMaterials);

// Get folder contents (protected route) - more specific route first
router.get('/classes/:classId/materials/folders/:folderId/contents', authMiddleware, materialsController.getFolderContents);

// Get Canvas page content (protected route)
router.get('/classes/:classId/pages/:pageUrl', authMiddleware, materialsController.getPageContent);

// Get preview URL for office documents (supports token query param for iframe access)
router.get('/classes/:classId/materials/:materialId/preview-url', (req, res, next) => {
  if (req.query.token) {
    return materialsController.getPreviewUrl(req, res);
  }
  authMiddleware(req, res, next);
}, materialsController.getPreviewUrl);

// Download a material file (protected route)
router.get('/classes/:classId/materials/:materialId/download', authMiddleware, materialsController.downloadMaterialFile);

// View a material file in browser (supports both auth middleware and token query param)
router.get('/classes/:classId/materials/:materialId/view', (req, res, next) => {
  // If token is provided in query, skip auth middleware
  if (req.query.token) {
    return materialsController.viewMaterialFile(req, res);
  }
  // Otherwise use auth middleware
  authMiddleware(req, res, next);
}, materialsController.viewMaterialFile);

// Get material metadata by ID (protected route) - more generic route last
router.get('/classes/:classId/materials/:materialId', authMiddleware, materialsController.getMaterialById);

// View syllabus content (supports both auth middleware and token query param)
router.get('/classes/:classId/syllabus/view', (req, res, next) => {
  // If token is provided in query, skip auth middleware
  if (req.query.token) {
    return materialsController.viewSyllabus(req, res);
  }
  // Otherwise use auth middleware
  authMiddleware(req, res, next);
}, materialsController.viewSyllabus);

module.exports = router;
