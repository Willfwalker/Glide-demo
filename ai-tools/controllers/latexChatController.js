const latexChatService = require('../services/latexChatService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Controller for LaTeX document chat endpoints
 */
class LatexChatController {
  /**
   * Stream chat response about a LaTeX document
   * POST /api/latex-chat/stream
   */
  async streamChat(req, res) {
    const startTime = Date.now();

    try {
      const { message, documentContent, documentTitle, conversationId } = req.body;
      const uid = req.user?.uid || 'anonymous';

      // Validation
      if (!message || typeof message !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Message is required and must be a string'
        });
      }

      if (!documentContent || typeof documentContent !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Document content is required'
        });
      }

      const title = documentTitle || 'Untitled Document';

      console.log('[LatexChatController] Streaming chat:', {
        messageLength: message.length,
        contentLength: documentContent.length,
        title,
        conversationId
      });

      // Set up SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Send start event
      res.write(`data: ${JSON.stringify({ type: 'start' })}\n\n`);

      let fullContent = '';
      let newConversationId = conversationId;

      try {
        // Stream response from service
        const streamGenerator = latexChatService.streamChat(
          message,
          documentContent,
          title,
          conversationId
        );

        for await (const chunk of streamGenerator) {
          fullContent += chunk;

          // Send chunk to client
          res.write(`data: ${JSON.stringify({
            type: 'chunk',
            content: chunk
          })}\n\n`);
        }

        // Get conversation ID from service
        if (!conversationId) {
          // Generate new ID if this is a new conversation
          newConversationId = latexChatService.generateConversationId();
        }

        // Track successful chat
        const duration = Date.now() - startTime;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LATEX_CHAT,
          {
            success: true,
            duration,
            metadata: {
              messageLength: message.length,
              responseLength: fullContent.length
            }
          }
        ).catch(err => console.error('[LatexChatController] Analytics tracking error:', err));

        // Send completion event
        res.write(`data: ${JSON.stringify({
          type: 'complete',
          fullContent,
          conversationId: newConversationId
        })}\n\n`);

        res.end();

      } catch (streamError) {
        console.error('[LatexChatController] Streaming error:', streamError);

        // Track failure
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LATEX_CHAT,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: streamError.message
            }
          }
        ).catch(err => console.error('[LatexChatController] Analytics tracking error:', err));

        // Send error event
        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: streamError.message || 'Failed to stream response'
        })}\n\n`);

        res.end();
      }

    } catch (error) {
      console.error('[LatexChatController] Error in streamChat:', error);

      // If headers not sent yet, send JSON error
      if (!res.headersSent) {
        return res.status(500).json({
          success: false,
          error: error.message || 'Failed to process chat request'
        });
      }

      // Otherwise, send error event
      res.write(`data: ${JSON.stringify({
        type: 'error',
        error: error.message || 'Internal server error'
      })}\n\n`);

      res.end();
    }
  }

  /**
   * Clear conversation history
   * DELETE /api/latex-chat/conversation/:conversationId
   */
  async clearConversation(req, res) {
    try {
      const { conversationId } = req.params;

      if (!conversationId) {
        return res.status(400).json({
          success: false,
          error: 'Conversation ID is required'
        });
      }

      latexChatService.clearConversation(conversationId);

      return res.status(200).json({
        success: true,
        message: 'Conversation cleared successfully'
      });

    } catch (error) {
      console.error('[LatexChatController] Error clearing conversation:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to clear conversation'
      });
    }
  }
}

module.exports = new LatexChatController();
