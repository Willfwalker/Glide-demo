const multer = require('multer');

/**
 * Audio Upload Middleware
 * Specialized multer configuration for lecture audio file uploads
 */

// Configure multer for memory storage (files stored in memory as Buffer)
const storage = multer.memoryStorage();

// Audio file filter with comprehensive format support
const audioFilter = (req, file, cb) => {
  console.log('Audio file upload attempt:', {
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size
  });

  // Supported audio MIME types for lecture recordings
  const allowedTypes = [
    'audio/mpeg',        // MP3
    'audio/mp3',         // MP3 (alternative)
    'audio/wav',         // WAV
    'audio/wave',        // WAV (alternative)
    'audio/x-wav',       // WAV (alternative)
    'audio/mp4',         // M4A/MP4 audio
    'audio/m4a',         // M4A
    'audio/x-m4a',       // M4A (alternative)
    'audio/flac',        // FLAC
    'audio/x-flac',      // FLAC (alternative)
    'audio/ogg',         // OGG
    'audio/vorbis',      // OGG Vorbis
    'audio/aac',         // AAC
    'audio/x-aac',       // AAC (alternative)
    'audio/x-ms-wma',    // WMA
    'audio/wma'          // WMA (alternative)
  ];

  // Also check file extension as backup validation
  const fileExtension = file.originalname.toLowerCase().split('.').pop();
  const allowedExtensions = ['mp3', 'wav', 'wave', 'm4a', 'mp4', 'flac', 'ogg', 'aac', 'wma'];

  const isValidMimeType = allowedTypes.includes(file.mimetype);
  const isValidExtension = allowedExtensions.includes(fileExtension);

  if (isValidMimeType || isValidExtension) {
    console.log('Audio file accepted:', file.originalname);
    cb(null, true);
  } else {
    console.log('Audio file rejected:', {
      mimetype: file.mimetype,
      extension: fileExtension
    });
    cb(new Error(`Unsupported audio format. Supported formats: MP3, WAV, M4A, FLAC, OGG, AAC, WMA. Received: ${file.mimetype}`), false);
  }
};

// Configure multer with audio-specific settings
const audioUpload = multer({
  storage: storage,
  fileFilter: audioFilter,
  limits: {
    fileSize: 500 * 1024 * 1024, // Increased to 500MB to allow large files for splitting
    files: 1 // Only allow single file upload for lectures
  }
});

/**
 * Error handler for multer upload errors
 * @param {Error} error - Multer error
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next function
 */
const handleUploadError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    console.error('Multer upload error:', error);
    
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(413).json({
          success: false,
          error: 'File too large',
          message: 'Audio file must be smaller than 500MB',
          maxSize: '500MB'
        });
      
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          success: false,
          error: 'Too many files',
          message: 'Only one audio file can be uploaded at a time'
        });
      
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          success: false,
          error: 'Unexpected file field',
          message: 'Audio file must be uploaded in the "audio" field'
        });
      
      default:
        return res.status(400).json({
          success: false,
          error: 'Upload error',
          message: error.message
        });
    }
  } else if (error.message.includes('Unsupported audio format')) {
    return res.status(400).json({
      success: false,
      error: 'Unsupported format',
      message: error.message,
      supportedFormats: ['MP3', 'WAV', 'M4A', 'FLAC', 'OGG', 'AAC', 'WMA']
    });
  }
  
  // Pass other errors to the next error handler
  next(error);
};

/**
 * Middleware to validate uploaded audio file after multer processing
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next function
 */
const validateAudioFile = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'No audio file provided',
      message: 'Please upload an audio file'
    });
  }

  // Additional validation
  const file = req.file;
  
  // Check if buffer exists and has content
  if (!file.buffer || file.buffer.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Empty file',
      message: 'The uploaded audio file appears to be empty'
    });
  }

  // Log successful upload for debugging
  console.log('Audio file validated successfully:', {
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    bufferLength: file.buffer.length
  });

  next();
};

/**
 * Get file size in human readable format
 * @param {number} bytes - File size in bytes
 * @returns {string} Human readable size
 */
const getReadableFileSize = (bytes) => {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
};

module.exports = {
  // Single audio file upload
  single: audioUpload.single('audio'),
  
  // Error handler
  handleUploadError,
  
  // File validation middleware
  validateAudioFile,
  
  // Utility function
  getReadableFileSize,
  
  // Raw multer instance for custom configurations
  audioUpload
};
