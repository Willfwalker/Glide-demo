const documentSelectionService = require('../services/documentSelectionService');
const googleDocsService = require('../services/googleDocsService');

/**
 * Unified Document Selection Controller
 * Provides consistent endpoints for all AI tools
 * Replaces duplicated logic across individual tool controllers
 */

const documentSelectionController = {
  /**
   * Get available courses grouped by semester for document selection
   * Endpoint: GET /document-selection/available-documents
   */
  getAvailableDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available documents for user:', uid);

      const result = await documentSelectionService.getAvailableDocuments(uid);
      
      res.json(result);
    } catch (error) {
      console.error('Error getting available documents:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents',
        details: error.message
      });
    }
  },

  /**
   * Get available courses (without documents) for quick loading
   * Endpoint: GET /document-selection/available-courses
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for user:', uid);

      const result = await documentSelectionService.getAvailableCourses(uid);
      
      res.json(result);
    } catch (error) {
      console.error('Error getting available courses:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses',
        details: error.message
      });
    }
  },

  /**
   * Get documents for a specific course
   * Endpoint: GET /document-selection/course-documents/:courseId
   */
  getCourseDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      console.log(`Getting documents for course ${courseId}, user: ${uid}`);

      const result = await documentSelectionService.getCourseDocuments(uid, courseId);
      
      res.json(result);
    } catch (error) {
      console.error(`Error getting documents for course ${req.params.courseId}:`, error);
      res.status(500).json({
        success: false,
        error: 'Failed to get course documents',
        details: error.message
      });
    }
  },

  /**
   * Create a new Google Document
   * Endpoint: POST /document-selection/create-document
   */
  createDocument: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId, title } = req.body;

      if (!courseId || !title) {
        return res.status(400).json({
          success: false,
          error: 'Course ID and title are required'
        });
      }

      console.log(`Creating document for course ${courseId}, title: ${title}, user: ${uid}`);

      // Get Firebase ID token from request headers
      const firebaseIdToken = req.headers.authorization?.replace('Bearer ', '');
      if (!firebaseIdToken) {
        return res.status(401).json({
          success: false,
          error: 'Authentication token is required'
        });
      }

      const result = await googleDocsService.createDocument(uid, courseId, title, firebaseIdToken);

      res.json(result);
    } catch (error) {
      console.error('Error creating document:', error);

      if (error.message.includes('Google OAuth required')) {
        return res.status(403).json({
          success: false,
          error: 'Google OAuth required',
          requiresAuth: true,
          details: error.message
        });
      }

      if (error.message.includes('Authentication required')) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required',
          details: error.message
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create document',
        details: error.message
      });
    }
  },

  /**
   * Health check endpoint for document selection service
   * Endpoint: GET /document-selection/health
   */
  healthCheck: async (req, res) => {
    try {
      res.json({
        success: true,
        service: 'Document Selection Service',
        status: 'healthy',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Health check failed:', error);
      res.status(500).json({
        success: false,
        error: 'Health check failed',
        details: error.message
      });
    }
  }
};

module.exports = documentSelectionController;
