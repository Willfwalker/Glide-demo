const ocrService = require('../services/ocrService');
const firebaseService = require('../services/firebase');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * OCR Controller for handling image upload and text extraction
 */
const ocrController = {
  /**
   * Process uploaded image and extract text using OCR
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  processImage: async (req, res) => {
    const startTime = Date.now();

    const uid = req.user?.uid;

    try {
      const { courseId, courseName } = req.body;

      console.log('OCR processing request:', {
        uid,
        courseId,
        courseName,
        hasFile: !!req.file,
        fileName: req.file?.originalname
      });

      // Validate required parameters
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No image file provided'
        });
      }

      // Process the image with OCR
      console.log('Starting OCR processing...');
      const ocrResult = await ocrService.processImageFile(req.file);

      // Check if OCR extracted meaningful text
      if (!ocrResult.text || ocrResult.text.length < 10) {
        return res.json({
          success: false,
          error: 'No readable text found in the image. Please ensure the image contains clear, readable text.',
          ocrResult: {
            confidence: ocrResult.confidence,
            characterCount: ocrResult.characterCount,
            wordCount: ocrResult.wordCount
          }
        });
      }

      console.log('OCR processing completed successfully');

      // Track successful OCR processing
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.OCR,
        {
          success: true,
          duration,
          metadata: {
            wordCount: ocrResult.wordCount,
            characterCount: ocrResult.characterCount,
            confidence: ocrResult.confidence,
            fileName: req.file?.originalname
          }
        }
      ).catch(err => console.error('[OCRController] Analytics tracking error:', err));

      // Return OCR result for frontend to handle
      res.json({
        success: true,
        ocrResult: {
          text: ocrResult.text,
          confidence: ocrResult.confidence,
          wordCount: ocrResult.wordCount,
          characterCount: ocrResult.characterCount,
          fileName: ocrResult.fileName,
          processedAt: ocrResult.processedAt
        },
        message: 'Text extracted successfully from image'
      });

    } catch (error) {
      console.error('Error processing OCR request:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.OCR,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[OCRController] Analytics tracking error:', err));
      
      // Handle specific OCR errors
      if (error.message.includes('Unsupported file format')) {
        return res.status(400).json({
          success: false,
          error: 'Unsupported image format. Please upload JPEG, PNG, WebP, TIFF, or BMP images.'
        });
      }

      if (error.message.includes('File too large')) {
        return res.status(400).json({
          success: false,
          error: 'Image file is too large. Maximum size is 10MB.'
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to process image',
        message: error.message
      });
    }
  },

  /**
   * Save OCR result to Google Drive
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  saveToGoogleDrive: async (req, res) => {
    try {
      const { uid } = req.user;
      const { extractedText, courseId, courseName, fileName, confidence } = req.body;

      console.log('Saving OCR result to Google Drive:', {
        uid,
        courseId,
        courseName,
        textLength: extractedText?.length,
        fileName,
        confidence
      });

      // Validate required parameters
      if (!extractedText || !courseId) {
        return res.status(400).json({
          success: false,
          error: 'Text content and course ID are required'
        });
      }

      // Get course data for proper folder organization
      // Use fallback logic - if course isn't found in Firebase, use provided courseName
      let courseData;
      try {
        const courses = await firebaseService.getUserCourses(uid);
        courseData = courses.find(c => String(c.id) === String(courseId));

        if (!courseData) {
          console.warn(`Course ${courseId} not found in Firebase, using provided courseName`);
          courseData = {
            id: courseId,
            name: courseName || 'Unknown Course'
          };
        }
      } catch (courseError) {
        console.error('Error fetching course data:', courseError);
        // Use fallback course data
        courseData = {
          id: courseId,
          name: courseName || 'Unknown Course'
        };
      }

      // Import Google service (dynamic import to avoid circular dependencies)
      const googleService = require('../../expressjs-backend/services/googleService');

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      // Create OCR document in Google Drive
      const result = await googleService.createOCRDocument(uid, {
        text: extractedText,
        originalFileName: fileName,
        confidence,
        extractedAt: new Date().toISOString()
      }, courseId, courseData);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'ocr_notes',
            courseId: courseId,
            originalFileName: fileName,
            confidence: confidence,
            wordCount: extractedText.split(/\s+/).filter(word => word.length > 0).length,
            characterCount: extractedText.length,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save OCR document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      console.log('OCR document saved successfully to Google Drive');

      res.json({
        success: true,
        result: result,
        message: 'OCR text saved to Google Drive successfully'
      });

    } catch (error) {
      console.error('Error saving OCR result to Google Drive:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        // Import Google service to get auth URL
        const googleService = require('../../expressjs-backend/services/googleService');
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to save OCR result to Google Drive',
        message: error.message
      });
    }
  },

  /**
   * Get available courses for OCR document organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting available courses for OCR for user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      if (!courses || courses.length === 0) {
        return res.json({
          success: true,
          courses: [],
          message: 'No courses found'
        });
      }

      // Filter and format courses for OCR selection
      const availableCourses = courses
        .filter(course => course.workflow_state === 'available') // Only active courses
        .map(course => ({
          id: course.id,
          name: course.name,
          course_code: course.course_code,
          term: course.term || 'Current Semester'
        }))
        .sort((a, b) => a.name.localeCompare(b.name)); // Sort alphabetically

      console.log(`Found ${availableCourses.length} available courses for OCR`);

      res.json({
        success: true,
        courses: availableCourses
      });

    } catch (error) {
      console.error('Error getting available courses for OCR:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses'
      });
    }
  }
};

module.exports = ocrController;
