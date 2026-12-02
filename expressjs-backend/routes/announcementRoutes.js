const express = require('express');
const announcementController = require('../controllers/announcementController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Debug endpoint to force-refresh announcements data
router.get('/courses/:courseId/announcements/debug/force-refresh', authMiddleware, (req, res) => {
  const { uid } = req.user;
  
  // First clear the user's announcements metadata
  const firebase = require('../config/firebase');
  const db = firebase.db;
  
  db.collection('users').doc(uid).collection('announcements').doc('_metadata').delete()
    .then(() => {
      // Now call the normal endpoint which will fetch fresh data
      return announcementController.getCourseAnnouncements(req, res);
    })
    .catch(() => {
      // Still try to get announcements even if metadata deletion failed
      return announcementController.getCourseAnnouncements(req, res);
    });
});

// Unified announcements endpoint (protected)
router.get('/announcements', authMiddleware, announcementController.getAnnouncements);

// Legacy compatibility endpoints - redirect to unified endpoint
router.get('/announcements/recent', authMiddleware, (req, res) => {
  req.query.status = 'recent';
  req.query.limit = req.query.limit || '10';
  announcementController.getAnnouncements(req, res);
});

router.get('/announcements/all', authMiddleware, (req, res) => {
  req.query.status = 'all';
  req.query.limit = req.query.limit || '500';
  announcementController.getAnnouncements(req, res);
});

// Get announcements for a specific course (protected)
router.get('/courses/:courseId/announcements', authMiddleware, announcementController.getCourseAnnouncements);

// Debug database state for announcements
router.get('/courses/:courseId/announcements/debug/database-state', authMiddleware, announcementController.debugDatabaseState);


module.exports = router;
