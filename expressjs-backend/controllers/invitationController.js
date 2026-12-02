const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const { fetchAllPages, fetchCanvasAPI } = require('../utils/canvasAPI');

const invitationController = {
  /**
   * Get pending course invitations from Canvas
   *
   * Two-step approach:
   * 1. Fetch user's invited enrollments (has enrollment IDs needed for accept/reject)
   * 2. Fetch the corresponding course details for display info
   */
  getInvitations: async (req, res) => {
    try {
      const credentials = await getCanvasCredentialsFromRequest(req);

      // Step 1: Get the user's invited enrollments — these have the enrollment ID
      const enrollments = await fetchAllPages(
        '/api/v1/users/self/enrollments?state[]=invited&per_page=50',
        {
          canvasUrl: credentials.canvasUrl,
          canvasApiKey: credentials.canvasApiKey,
          maxPages: 5,
          logTiming: false,
          silentErrors: true
        }
      );

      const enrollmentList = Array.isArray(enrollments) ? enrollments : [];

      if (enrollmentList.length === 0) {
        return res.json({ status: 'success', invitations: [], count: 0 });
      }

      // Step 2: Fetch course details for each enrolled course
      const courseIds = [...new Set(enrollmentList.map(e => e.course_id))];
      const courseDetails = await Promise.all(
        courseIds.map(async (courseId) => {
          try {
            return await fetchCanvasAPI(
              `/api/v1/courses/${courseId}?include[]=term&include[]=teachers&include[]=total_students`,
              { method: 'GET' },
              credentials
            );
          } catch {
            return null;
          }
        })
      );

      const courseMap = {};
      for (const course of courseDetails) {
        if (course && course.id) courseMap[course.id] = course;
      }

      // Merge: course display data + enrollment_id from enrollments
      const invitedCourses = enrollmentList
        .filter(e => courseMap[e.course_id])
        .map(enrollment => ({
          ...courseMap[enrollment.course_id],
          enrollment_id: enrollment.id
        }));

      res.json({
        status: 'success',
        invitations: invitedCourses,
        count: invitedCourses.length
      });
    } catch (error) {
      console.error('Error fetching invitations:', error);

      if (error.code === 'CANVAS_API_KEY_EXPIRED') {
        return res.status(401).json({ error: 'Canvas API key expired', code: 'CANVAS_API_KEY_EXPIRED' });
      }

      res.status(500).json({ error: 'Failed to fetch invitations' });
    }
  },

  /**
   * Accept a course invitation
   */
  acceptInvitation: async (req, res) => {
    try {
      const { courseId, enrollmentId } = req.params;
      const credentials = await getCanvasCredentialsFromRequest(req);

      const result = await fetchCanvasAPI(
        `/api/v1/courses/${courseId}/enrollments/${enrollmentId}/accept`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' } },
        credentials
      );

      res.json({ status: 'success', data: result });
    } catch (error) {
      console.error('Error accepting invitation:', error);

      if (error.code === 'CANVAS_API_KEY_EXPIRED') {
        return res.status(401).json({ error: 'Canvas API key expired', code: 'CANVAS_API_KEY_EXPIRED' });
      }

      res.status(500).json({ error: 'Failed to accept invitation' });
    }
  },

  /**
   * Decline a course invitation
   */
  declineInvitation: async (req, res) => {
    try {
      const { courseId, enrollmentId } = req.params;
      const credentials = await getCanvasCredentialsFromRequest(req);

      const result = await fetchCanvasAPI(
        `/api/v1/courses/${courseId}/enrollments/${enrollmentId}/reject`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' } },
        credentials
      );

      res.json({ status: 'success', data: result });
    } catch (error) {
      console.error('Error declining invitation:', error);

      if (error.code === 'CANVAS_API_KEY_EXPIRED') {
        return res.status(401).json({ error: 'Canvas API key expired', code: 'CANVAS_API_KEY_EXPIRED' });
      }

      res.status(500).json({ error: 'Failed to decline invitation' });
    }
  }
};

module.exports = invitationController;
