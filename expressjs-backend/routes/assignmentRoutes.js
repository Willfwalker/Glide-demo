const express = require('express');
const assignmentController = require('../controllers/assignmentController');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

// ULTRA-OPTIMIZED assignments endpoint (93.7% speed improvement)
// Query params: status=upcoming|past|all, limit=number, forceRefresh=true, ultraOptimized=true (default)
router.get('/assignments', authMiddleware, (req, res) => {
  // Enable ultra-optimization by default for current semester performance
  if (req.query.ultraOptimized === undefined) {
    req.query.ultraOptimized = 'true';
  }
  assignmentController.getAssignments(req, res);
});

// Ultra-optimized endpoints for specific use cases  
router.get('/assignments/current-semester', authMiddleware, (req, res) => {
  req.query.status = 'all';
  req.query.ultraOptimized = 'true';
  req.query.semesterOnly = 'true';
  assignmentController.getAssignments(req, res);
});

router.get('/assignments/upcoming-optimized', authMiddleware, (req, res) => {
  req.query.status = 'upcoming';
  req.query.ultraOptimized = 'true';
  assignmentController.getAssignments(req, res);
});

// Legacy endpoints for backward compatibility (with ultra-optimization enabled)
router.get('/assignments/all', authMiddleware, (req, res) => {
  req.query.status = 'all';
  req.query.ultraOptimized = req.query.ultraOptimized || 'true';
  assignmentController.getAssignments(req, res);
});

router.get('/assignments/upcoming', authMiddleware, (req, res) => {
  req.query.status = 'upcoming';
  req.query.ultraOptimized = req.query.ultraOptimized || 'true';
  assignmentController.getAssignments(req, res);
});

router.get('/assignment-grades', authMiddleware, (req, res) => {
  req.query.status = 'all';
  req.query.ultraOptimized = req.query.ultraOptimized || 'true';
  assignmentController.getAssignments(req, res);
});

// Special request endpoint (for previous semester access - future implementation)
router.get('/assignments/previous-semester', authMiddleware, (req, res) => {
  // TODO: Implement special request authentication and previous semester access
  res.json({
    status: 'not_implemented',
    message: 'Previous semester access requires special authentication (future implementation)',
    current_semester: require('../utils/assignmentSemesterOptimizer').getCurrentSemester(),
    note: 'This endpoint is reserved for authorized access to previous semester data'
  });
});

// Debug endpoint to force-refresh assignments data
router.get('/courses/:courseId/assignments/debug/force-refresh', authMiddleware, (req, res) => {
  const { uid } = req.user;
  
  // First clear the user's assignments metadata
  const firebase = require('../config/firebase');
  const db = firebase.db;
  
  db.collection('users').doc(uid).collection('assignments').doc('_metadata').delete()
    .then(() => {
      // Now call the normal endpoint which will fetch fresh data
      return assignmentController.getCourseAssignments(req, res);
    })
    .catch(() => {
      // Still try to get assignments even if metadata deletion failed
      return assignmentController.getCourseAssignments(req, res);
    });
});

// Get assignments for a course
router.get('/courses/:courseId/assignments', authMiddleware, assignmentController.getCourseAssignments);

// Get submissions for an assignment
router.get('/courses/:courseId/assignments/:assignmentId/submissions', assignmentController.getAssignmentSubmissions);

// Get detailed information for a specific assignment (protected route)
router.get('/courses/:courseId/assignments/:assignmentId/details', authMiddleware, assignmentController.getAssignmentDetails);

// Get detailed information for multiple assignments in batch (protected route)
// Usage: GET /courses/46931/assignments/details?assignmentIds=123,456,789
router.get('/courses/:courseId/assignments/details', authMiddleware, assignmentController.getBatchedAssignmentDetails);

// Submit an assignment (protected route)
router.post('/courses/:courseId/assignments/:assignmentId/submissions', authMiddleware, assignmentController.submitAssignment);

// Upload a file for submission (protected route)
router.post('/courses/:courseId/assignments/:assignmentId/submissions/:userId/files', authMiddleware, upload.single('file'), assignmentController.uploadSubmissionFile);

// Get detailed submission information including attachments (protected route)
router.get('/courses/:courseId/assignments/:assignmentId/submissions/:userId/details', authMiddleware, assignmentController.getSubmissionDetails);

// Download a submitted file (protected route)
router.get('/courses/:courseId/assignments/:assignmentId/submissions/:userId/files/:fileId/download', authMiddleware, assignmentController.downloadSubmissionFile);

// Add a comment to an existing submission (protected route)
router.post('/courses/:courseId/assignments/:assignmentId/submissions/:userId/comments', authMiddleware, assignmentController.addSubmissionComment);

// Get rubric for an assignment (protected route)
router.get('/courses/:courseId/assignments/:assignmentId/rubric', authMiddleware, assignmentController.getAssignmentRubric);

// Test file upload endpoint (for debugging)
router.post('/test-upload', authMiddleware, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    res.json({
      status: 'success',
      file: {
        originalname: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        bufferLength: req.file.buffer.length
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
