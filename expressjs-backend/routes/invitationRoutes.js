const express = require('express');
const invitationController = require('../controllers/invitationController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get pending course invitations
router.get('/invitations', authMiddleware, invitationController.getInvitations);

// Accept a course invitation
router.post('/invitations/:courseId/:enrollmentId/accept', authMiddleware, invitationController.acceptInvitation);

// Decline a course invitation
router.post('/invitations/:courseId/:enrollmentId/decline', authMiddleware, invitationController.declineInvitation);

module.exports = router;
