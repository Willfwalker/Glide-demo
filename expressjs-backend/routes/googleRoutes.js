const express = require('express');
const path = require('path');
const googleController = require('../controllers/googleController');
const fileUploadController = require('../controllers/fileUploadController');
const authMiddleware = require('../middleware/auth');
const { single, multiple } = require('../middleware/upload');

const router = express.Router();

/**
 * Google OAuth Routes
 */

// Get Google OAuth URL
router.get('/google/auth-url', authMiddleware, googleController.getAuthUrl);

// Serve OAuth callback page
router.get('/auth/google/callback', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/auth-callback.html'));
});

// Handle Google OAuth callback
router.post('/google/oauth-callback', authMiddleware, googleController.handleOAuthCallback);

// Check Google OAuth status
router.get('/google/oauth-status', authMiddleware, googleController.checkOAuthStatus);

// Clear Google OAuth tokens
router.delete('/google/oauth-tokens', authMiddleware, googleController.clearOAuthTokens);

// Store Firebase OAuth tokens (from Firebase signInWithPopup)
router.post('/google/store-firebase-tokens', authMiddleware, googleController.storeFirebaseTokens);

/**
 * Google Docs Routes
 */

// Create assignment document
router.post('/google/docs/assignment', authMiddleware, googleController.createAssignmentDoc);

// Create class notes document
router.post('/google/docs/notes', authMiddleware, googleController.createClassNotesDoc);

// Create guided notes document
router.post('/google/docs/guided-notes', authMiddleware, googleController.createGuidedNotesDoc);

// Create math notes document
router.post('/google/docs/math-notes', authMiddleware, googleController.createMathNotesDoc);

// Upload file for math notes
router.post('/google/math-notes/upload-file', authMiddleware, single('file'), googleController.uploadMathNotesFile);

// Create outline document
router.post('/google/docs/outline', authMiddleware, googleController.createOutlineDoc);

// Create timeline document
router.post('/google/docs/timeline', authMiddleware, googleController.createTimelineDoc);

// Create study guide document
router.post('/google/docs/study-guide', authMiddleware, googleController.createStudyGuideDoc);

// Create lecture notes document
router.post('/google/docs/lecture-notes', authMiddleware, googleController.createLectureNotesDoc);

// Create generic document
router.post('/google/docs/generic', authMiddleware, googleController.createGenericDocument);

// Get course notes
router.get('/google/docs/notes', authMiddleware, googleController.getCourseNotes);

// Get assignment drafts
router.get('/google/docs/drafts/:assignmentId', authMiddleware, googleController.getAssignmentDrafts);

/**
 * Google Drive Routes
 */

// Get user's Google Drive folders
router.get('/google/drive/folders', authMiddleware, googleController.getDriveFolders);

// Get user's class notes folders
router.get('/google/drive/notes-folders', authMiddleware, googleController.getClassNotesFolders);

// Upload single file to course folder
router.post('/google/upload-file', authMiddleware, single('file'), fileUploadController.uploadFileToCourse);

// Upload multiple files to course folder
router.post('/google/upload-files', authMiddleware, multiple('files', 10), fileUploadController.uploadMultipleFilesToCourse);

/**
 * User Profile Routes
 */

// Get user's name
router.get('/google/user/name', authMiddleware, googleController.getUserName);

// Set user's name
router.post('/google/user/name', authMiddleware, googleController.setUserName);

// Test endpoint for OAuth flow
router.post('/google/docs/assignment-test', authMiddleware, googleController.createAssignmentDoc);

module.exports = router;
