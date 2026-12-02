const googleService = require('../services/googleService');
const firebaseService = require('../services/firebaseService');

const isGoogleAuthError = (error) => {
  const message = typeof error === 'string' ? error : error?.message || '';
  return message.includes('GOOGLE_AUTH_EXPIRED') || message.includes('invalid_grant');
};

/**
 * File Upload Controller
 * Handles uploading various file types to Google Drive
 */

/**
 * Upload file to Google Drive in course folder
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
exports.uploadFileToCourse = async (req, res) => {
  try {
    const { uid } = req.user;
    const { courseId, courseName } = req.body;
    const file = req.file;

    console.log('Uploading file to course:', {
      uid,
      courseId,
      courseName,
      fileName: file?.originalname,
      fileSize: file?.size,
      mimeType: file?.mimetype
    });

    // Validate required parameters
    if (!file) {
      return res.status(400).json({
        success: false,
        error: 'No file provided'
      });
    }

    if (!courseId) {
      return res.status(400).json({
        success: false,
        error: 'Course ID is required'
      });
    }

    // Validate file type
    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp'
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid file type. Supported types: PDF, DOC, DOCX, TXT, JPG, PNG, GIF, WEBP'
      });
    }

    // Validate file size (100MB limit)
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
      return res.status(400).json({
        success: false,
        error: 'File size exceeds 100MB limit'
      });
    }

    // Get course data from Firebase or use provided courseName
    let courseData;
    try {
      const courses = await firebaseService.getUserCourses(uid);
      // Try to find course by ID (convert both to strings for comparison)
      courseData = courses.find(c => String(c.id) === String(courseId));

      if (!courseData) {
        console.warn(`Course ${courseId} not found in Firebase, using provided courseName`);
        // Use provided courseName as fallback instead of returning error
        courseData = {
          id: courseId,
          name: courseName || 'Unknown Course'
        };
      }
    } catch (error) {
      console.error('Error fetching course data:', error);
      // Use provided courseName as fallback
      courseData = {
        id: courseId,
        name: courseName || 'Unknown Course'
      };
    }

    // Upload file to Google Drive
    const uploadResult = await googleService.uploadFileToCourseMaterials(uid, {
      buffer: file.buffer,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size
    }, courseId, courseData);

    if (!uploadResult.success) {
      if (isGoogleAuthError(uploadResult.error)) {
        const authUrl = googleService.getAuthUrl();
        return res.status(401).json({
          success: false,
          error: 'Your Google authentication has expired. Please re-authenticate with Google.',
          requiresAuth: true,
          authUrl: authUrl
        });
      }
      return res.status(500).json({
        success: false,
        error: uploadResult.error || 'Failed to upload file to Google Drive'
      });
    }

    // Save file metadata to Firebase
    try {
      await firebaseService.saveUploadedFileMetadata(uid, {
        fileId: uploadResult.fileId,
        fileName: uploadResult.fileName,
        mimeType: uploadResult.mimeType,
        size: uploadResult.size,
        publicUrl: uploadResult.publicUrl,
        type: 'note', // User-uploaded files are categorized as notes
        courseId: courseId,
        courseName: courseData.name,
        createdAt: new Date().toISOString()
      });
    } catch (saveError) {
      console.warn('Failed to save file metadata to Firebase:', saveError);
      // Don't fail the request if metadata save fails
    }

    console.log('File uploaded successfully:', uploadResult.fileId);

    res.json({
      success: true,
      file: {
        id: uploadResult.fileId,
        name: uploadResult.fileName,
        type: 'note', // User-uploaded files are categorized as notes (My Drive Notes)
        courseId: courseId,
        courseName: courseData.name,
        url: uploadResult.publicUrl,
        size: uploadResult.size,
        mimeType: uploadResult.mimeType,
        createdDate: new Date().toISOString()
      },
      message: 'File uploaded successfully to Google Drive'
    });

  } catch (error) {
    console.error('Error uploading file to course:', error);

    if (isGoogleAuthError(error)) {
      const authUrl = googleService.getAuthUrl();
      return res.status(401).json({
        success: false,
        error: 'Your Google authentication has expired. Please re-authenticate with Google.',
        requiresAuth: true,
        authUrl: authUrl
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload file'
    });
  }
};

/**
 * Upload multiple files to Google Drive in course folder
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
exports.uploadMultipleFilesToCourse = async (req, res) => {
  try {
    const { uid } = req.user;
    const { courseId, courseName } = req.body;
    const files = req.files;

    console.log('Uploading multiple files to course:', {
      uid,
      courseId,
      courseName,
      fileCount: files?.length
    });

    // Validate required parameters
    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No files provided'
      });
    }

    if (!courseId) {
      return res.status(400).json({
        success: false,
        error: 'Course ID is required'
      });
    }

    // Get course data from Firebase or use provided courseName
    let courseData;
    try {
      const courses = await firebaseService.getUserCourses(uid);
      // Try to find course by ID (convert both to strings for comparison)
      courseData = courses.find(c => String(c.id) === String(courseId));

      if (!courseData) {
        console.warn(`Course ${courseId} not found in Firebase, using provided courseName`);
        // Use provided courseName as fallback instead of returning error
        courseData = {
          id: courseId,
          name: courseName || 'Unknown Course'
        };
      }
    } catch (error) {
      console.error('Error fetching course data:', error);
      // Use provided courseName as fallback
      courseData = {
        id: courseId,
        name: courseName || 'Unknown Course'
      };
    }

    // Upload all files
    const uploadResults = [];
    const errors = [];

    for (const file of files) {
      try {
        const uploadResult = await googleService.uploadFileToCourseMaterials(uid, {
          buffer: file.buffer,
          originalname: file.originalname,
          mimetype: file.mimetype,
          size: file.size
        }, courseId, courseData);

        if (uploadResult.success) {
          uploadResults.push({
            id: uploadResult.fileId,
            name: uploadResult.fileName,
            type: 'note', // User-uploaded files are categorized as notes (My Drive Notes)
            courseId: courseId,
            courseName: courseData.name,
            url: uploadResult.publicUrl,
            size: uploadResult.size,
            mimeType: uploadResult.mimeType,
            createdDate: new Date().toISOString()
          });

          // Save metadata to Firebase
          try {
            await firebaseService.saveUploadedFileMetadata(uid, {
              fileId: uploadResult.fileId,
              fileName: uploadResult.fileName,
              mimeType: uploadResult.mimeType,
              size: uploadResult.size,
              publicUrl: uploadResult.publicUrl,
              type: 'note', // User-uploaded files are categorized as notes
              courseId: courseId,
              courseName: courseData.name,
              createdAt: new Date().toISOString()
            });
          } catch (saveError) {
            console.warn('Failed to save file metadata:', saveError);
          }
        } else {
          if (isGoogleAuthError(uploadResult.error)) {
            const authUrl = googleService.getAuthUrl();
            return res.status(401).json({
              success: false,
              error: 'Your Google authentication has expired. Please re-authenticate with Google.',
              requiresAuth: true,
              authUrl: authUrl
            });
          }
          errors.push({
            fileName: file.originalname,
            error: uploadResult.error || 'Upload failed'
          });
        }
      } catch (error) {
        console.error(`Error uploading file ${file.originalname}:`, error);
        if (isGoogleAuthError(error)) {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        }
        errors.push({
          fileName: file.originalname,
          error: error.message
        });
      }
    }

    console.log(`Uploaded ${uploadResults.length} of ${files.length} files successfully`);

    res.json({
      success: true,
      files: uploadResults,
      errors: errors.length > 0 ? errors : undefined,
      message: `Successfully uploaded ${uploadResults.length} of ${files.length} file(s)`
    });

  } catch (error) {
    console.error('Error uploading multiple files:', error);

    if (isGoogleAuthError(error)) {
      const authUrl = googleService.getAuthUrl();
      return res.status(401).json({
        success: false,
        error: 'Your Google authentication has expired. Please re-authenticate with Google.',
        requiresAuth: true,
        authUrl: authUrl
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload files'
    });
  }
};
