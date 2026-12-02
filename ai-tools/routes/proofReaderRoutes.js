const express = require('express');
const router = express.Router();
const multer = require('multer');
const proofReaderController = require('../controllers/proofReaderController');
const authMiddleware = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

// Configure multer for document uploads (memory storage)
const storage = multer.memoryStorage();
const documentFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ];
  const fileName = file.originalname.toLowerCase();
  const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt'];
  const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

  if (allowedTypes.includes(file.mimetype) || hasValidExtension) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, DOCX, and TXT files are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter: documentFilter,
  limits: { fileSize: 50 * 1024 * 1024, files: 1 } // 50MB limit, 1 file
});

// Apply authentication to all routes
router.use(authMiddleware);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging
router.use(logRequestDetails);

/**
 * POST /extract-text
 * Upload a document and extract its text content
 * No token cost — extraction is free; only the AI proofreading costs tokens
 */
router.post('/extract-text',
  upload.single('document'),
  proofReaderController.extractText
);

/**
 * POST /proofread
 * Proofread extracted essay text with AI
 *
 * Body (JSON):
 * - text: Essay text content (required)
 * - context: Optional context like essay prompt or rubric
 *
 * Rate limit: Heavy AI usage (Gemini for proofreading)
 * Token cost: PROOF_READER (5 tokens)
 */
router.post('/proofread',
  validateJsonBody,
  validateRequiredFields(['text']),
  aiRateLimits.geminiHeavy,
  requireTokens('PROOF_READER'),
  proofReaderController.proofread
);

// Multer error handling
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, error: 'File too large. Maximum size is 50MB.' });
    }
    return res.status(400).json({ success: false, error: error.message });
  }
  if (error.message?.includes('Invalid file type')) {
    return res.status(400).json({ success: false, error: error.message });
  }
  next(error);
});

module.exports = router;
