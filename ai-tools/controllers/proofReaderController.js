const proofReaderService = require('../services/proofReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const proofReaderController = {
  /**
   * Extract text from an uploaded document file
   * Accepts PDF, DOCX, TXT via multipart form data (field name: "document")
   */
  extractText: async (req, res) => {
    try {
      const { uid } = req.user;

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No document file provided'
        });
      }

      const file = req.file;
      const fileName = file.originalname.toLowerCase();
      const mimeType = file.mimetype;
      let extractedText = '';

      console.log(`[ProofReader] Extracting text from ${file.originalname} (${mimeType}), size: ${file.size} bytes, user: ${uid}`);

      if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
        const pdf = require('pdf-parse');
        const data = await pdf(file.buffer);
        extractedText = data.text;

      } else if (
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mimeType === 'application/msword' ||
        fileName.endsWith('.docx') || fileName.endsWith('.doc')
      ) {
        const mammoth = require('mammoth');
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = result.value;

      } else if (mimeType === 'text/plain' || fileName.endsWith('.txt')) {
        extractedText = file.buffer.toString('utf-8');

      } else {
        return res.status(400).json({
          success: false,
          error: 'Unsupported file type. Please upload a PDF, DOCX, or TXT file.'
        });
      }

      if (!extractedText || extractedText.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No text content could be extracted from this document. The file may be empty or contain only images.'
        });
      }

      const wordCount = extractedText.split(/\s+/).filter(w => w.length > 0).length;

      console.log(`[ProofReader] Extracted ${extractedText.length} chars, ${wordCount} words from ${file.originalname}`);

      const extractResponse = {
        success: true,
        text: extractedText,
        fileName: file.originalname,
        wordCount,
        characterCount: extractedText.length
      };
      res.json(extractResponse);

    } catch (error) {
      console.error('[ProofReader] Text extraction error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to extract text from document',
        details: error.message
      });
    }
  },

  /**
   * Proofread essay content with AI
   * Body: { text: string, context?: string }
   */
  proofread: async (req, res) => {
    const startTime = Date.now();
    const uid = req.user?.uid;

    try {
      const { text, context } = req.body;

      if (!text || text.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Essay text is required for proofreading'
        });
      }

      console.log(`[ProofReader] Starting proofreading for user ${uid}, text length: ${text.length}, hasContext: ${!!context}`);

      const result = await proofReaderService.proofreadEssay(text, context || '');

      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.PROOF_READER,
        {
          success: true,
          duration,
          metadata: {
            contentLength: text.length,
            hasContext: !!context,
            critiqueCount: result.critiques?.length || 0,
            gradeScore: result.grade?.score || 0
          }
        }
      ).catch(err => console.error('[ProofReader] Analytics tracking error:', err));

      res.json({ success: true, result });

    } catch (error) {
      console.error('[ProofReader] Proofreading error:', error);

      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.PROOF_READER,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: { error: error.message }
        }
      ).catch(err => console.error('[ProofReader] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to proofread document',
        details: error.message
      });
    }
  }
};

module.exports = proofReaderController;
