const latexService = require('../services/latexService');

/**
 * LaTeX Compilation Controllers
 */
const latexController = {
  /**
   * Compile LaTeX to PDF
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  compileToPDF: async (req, res) => {
    try {
      const { latexContent, filename } = req.body;
      const { uid } = req.user;

      if (!latexContent) {
        return res.status(400).json({
          success: false,
          error: 'LaTeX content is required'
        });
      }

      if (!uid) {
        return res.status(401).json({
          success: false,
          error: 'User authentication required'
        });
      }

      console.log(`[LaTeX Compile] User ${uid} compiling document: ${filename || 'untitled'}`);

      // Check if pdflatex is available
      const isAvailable = await latexService.isPdflatexAvailable();
      if (!isAvailable) {
        console.error('[LaTeX Compile] pdflatex not available on system');
        return res.status(500).json({
          success: false,
          error: 'LaTeX compiler not available on server. Please contact support.'
        });
      }

      // Ensure content is a full LaTeX document
      const fullDocument = latexService.ensureFullDocument(latexContent);

      // Compile to PDF
      const pdfBuffer = await latexService.compileToPDF(
        fullDocument,
        filename || 'document'
      );

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename || 'document'}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);

      // Send PDF buffer
      res.send(pdfBuffer);

      console.log(`[LaTeX Compile] Successfully compiled PDF for user ${uid}`);
    } catch (error) {
      console.error('[LaTeX Compile] Error:', error);

      // Send user-friendly error message
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to compile LaTeX to PDF',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  },

  /**
   * Check LaTeX compiler availability
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  checkAvailability: async (req, res) => {
    try {
      const isAvailable = await latexService.isPdflatexAvailable();

      res.json({
        success: true,
        available: isAvailable
      });
    } catch (error) {
      console.error('[LaTeX Check] Error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to check LaTeX compiler availability'
      });
    }
  }
};

module.exports = latexController;
