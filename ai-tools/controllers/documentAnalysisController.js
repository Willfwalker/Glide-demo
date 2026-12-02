const firebaseService = require('../services/firebase');
const documentSelectionService = require('../services/documentSelectionService');
const documentAnalysisService = require('../services/documentAnalysisService');
const documentReaderService = require('../services/documentReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const documentAnalysisController = {
  /**
   * Get available courses grouped by semester for document analysis
   * Uses unified document selection service
   */
  getAvailableDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available documents for document analysis, user:', uid);

      const result = await documentSelectionService.getAvailableDocuments(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available documents for document analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents for document analysis',
        details: error.message
      });
    }
  },

  /**
   * Get available courses for document analysis (unified endpoint)
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for document analysis, user:', uid);

      const result = await documentSelectionService.getAvailableCourses(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available courses for document analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses for document analysis',
        details: error.message
      });
    }
  },

  /**
   * Get course documents for document analysis (unified endpoint)
   */
  getCourseDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;
      console.log(`Getting course documents for document analysis, user: ${uid}, course: ${courseId}`);

      const result = await documentSelectionService.getCourseDocuments(uid, courseId);
      res.json(result);
    } catch (error) {
      console.error(`Error getting course documents for document analysis for course ${courseId}:`, error);
      res.status(500).json({
        success: false,
        error: 'Failed to get course documents for document analysis',
        details: error.message
      });
    }
  },

  /**
   * Get document content for analysis using centralized document reader service
   */
  getDocumentContent: async (req, res) => {
    try {
      const { uid } = req.user;
      const { documentId } = req.params;

      console.log(`🔍 [DocumentAnalysisController] Getting document content for analysis, user: ${uid}, document: ${documentId}`);

      const authToken = req.headers.authorization?.split(' ')[1];

      if (!authToken) {
        return res.status(401).json({
          success: false,
          error: 'Authentication token is required to fetch document content'
        });
      }

      try {
        // Use centralized document reader service to read the document
        console.log(`🔍 [DocumentAnalysisController] Reading document using centralized service`);
        const documentContents = await documentReaderService.readDocuments(uid, [documentId], authToken);

        if (!documentContents || documentContents.length === 0) {
          return res.status(404).json({
            success: false,
            error: `Document with ID "${documentId}" not found or not accessible`
          });
        }

        const document = documentContents[0];

        if (!document.content || document.content.trim().length === 0) {
          return res.status(400).json({
            success: false,
            error: 'Document content is empty or could not be retrieved'
          });
        }

        console.log(`🔍 [DocumentAnalysisController] Successfully retrieved ${document.content.length} characters for document: ${document.name}`);

        res.json({
          success: true,
          content: document.content,
          documentId: documentId,
          documentName: document.name,
          documentType: document.type
        });

      } catch (fetchError) {
        console.error(`🔍 [DocumentAnalysisController] Error reading document ${documentId}:`, fetchError.message);
        res.status(500).json({
          success: false,
          error: fetchError.message || 'Failed to fetch document content'
        });
      }
    } catch (error) {
      console.error('🔍 [DocumentAnalysisController] Error in getDocumentContent:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get document content',
        details: error.message
      });
    }
  },

  /**
   * Analyze document content for structure, gaps, and flow
   */
  analyzeDocument: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { documentId, content } = req.body;

      console.log('Analyzing document for user:', uid, 'document:', documentId);

      if (!content || content.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Document content is required for analysis'
        });
      }

      // Use document analysis service to analyze the document
      const analysis = await documentAnalysisService.analyzeDocumentContent(content);

      console.log('Document analysis completed for document:', documentId);

      // Track successful analysis
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.DOCUMENT_ANALYSIS,
        {
          success: true,
          duration,
          metadata: {
            documentId,
            contentLength: content.length
          }
        }
      ).catch(err => console.error('[DocumentAnalysisController] Analytics tracking error:', err));

      res.json({
        success: true,
        analysis: analysis
      });

    } catch (error) {
      console.error('Error analyzing document:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.DOCUMENT_ANALYSIS,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[DocumentAnalysisController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to analyze document',
        details: error.message
      });
    }
  }
};

module.exports = documentAnalysisController;
