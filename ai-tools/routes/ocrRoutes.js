const express = require('express');
const router = express.Router();
const multer = require('multer');
const ocrController = require('../controllers/ocrController');
const authMiddleware = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// Configure multer for image uploads
const storage = multer.memoryStorage();

// File filter for images only
const imageFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/tiff', 'image/bmp', 'image/heic', 'image/heif'];

  // Check MIME type or fall back to file extension for HEIC (browsers may not set MIME correctly)
  const ext = file.originalname?.toLowerCase() || '';
  if (allowedTypes.includes(file.mimetype) || ext.endsWith('.heic') || ext.endsWith('.heif')) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, WebP, TIFF, BMP, and HEIC images are allowed.'), false);
  }
};

// Configure multer with image-specific settings
const upload = multer({
  storage: storage,
  fileFilter: imageFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit for images
    files: 1 // Only allow single file upload
  }
});

/**
 * OCR Routes
 */

// Get available courses for OCR document organization
router.get('/courses', authMiddleware, ocrController.getAvailableCourses);

// Process image and extract text using OCR
router.post('/process-image', authMiddleware, upload.single('image'), requireTokens('OCR'), ocrController.processImage); // 5 tokens

// Save OCR result to Google Drive
router.post('/save-to-drive',
  authMiddleware,
  validateJsonBody,
  validateRequiredFields(['extractedText', 'courseId', 'courseName']),
  ocrController.saveToGoogleDrive
);

// Error handling middleware for multer errors
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 100MB.'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: 'Too many files. Only one image can be uploaded at a time.'
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        error: 'Unexpected file field. Please use "image" as the field name.'
      });
    }
  }
  
  if (error.message.includes('Invalid file type')) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }
  
  // Pass other errors to the default error handler
  next(error);
});

module.exports = router;
