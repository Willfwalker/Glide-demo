const learningAssistantService = require('../services/learningAssistantService');
const chatbotContextUtils = require('../utils/chatbotContextUtils');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const learningAssistantController = {
  /**
   * Chat with the learning assistant (streaming response)
   */
  chatStream: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { message, conversationHistory, images } = req.body;

      console.log('🤖 Learning Assistant chat stream request:', {
        uid,
        messageLength: message?.length,
        historyLength: conversationHistory?.length || 0,
        hasImages: !!images && images.length > 0,
        imageCount: images?.length || 0
      });

      // Validate input - allow empty message if images are provided
      if ((!message || message.trim().length === 0) && (!images || images.length === 0)) {
        return res.status(400).json({
          success: false,
          error: 'Message or images are required'
        });
      }

      // Set up Server-Sent Events
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      // Generate message ID
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Send start event
      res.write(`data: ${JSON.stringify({
        type: 'start',
        messageId
      })}\n\n`);

      try {
        // Fetch student context (assignments and courses)
        console.log(`💬 [LearningAssistant] Fetching context for user: ${uid}`);
        let studentContext;
        try {
          studentContext = await chatbotContextUtils.getChatbotContext(uid, { assignmentLimit: 10 });
          console.log(`💬 [LearningAssistant] Context fetched: ${studentContext.metadata.assignmentCount} assignments, ${studentContext.metadata.courseCount} courses`);
        } catch (error) {
          console.error('💬 [LearningAssistant] Error fetching context:', error.message);
          // Continue without context rather than failing
          studentContext = null;
        }

        let fullResponse = '';
        let usageMetadata = null;

        // Stream AI response
        const generator = learningAssistantService.chatStream(
          message ? message.trim() : '',
          conversationHistory || [],
          studentContext,
          images || []
        );

        for await (const chunk of generator) {
          fullResponse += chunk;
          res.write(`data: ${JSON.stringify({
            type: 'chunk',
            content: chunk,
            messageId
          })}\n\n`);
        }

        // Get the return value from the generator (usage metadata)
        const result = await generator.next();
        if (result.value) {
          usageMetadata = result.value;
        }

        // Track successful chat
        const duration = Date.now() - startTime;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LEARNING_ASSISTANT,
          {
            success: true,
            duration,
            metadata: {
              messageLength: message?.length || 0,
              responseLength: fullResponse.length,
              hasImages: images && images.length > 0,
              imageCount: images?.length || 0
            }
          }
        ).catch(err => console.error('[LearningAssistantController] Analytics tracking error:', err));

        // Send completion event with token usage
        res.write(`data: ${JSON.stringify({
          type: 'complete',
          messageId,
          fullContent: fullResponse,
          usage: usageMetadata
        })}\n\n`);

        res.end();
        console.log('Learning Assistant stream completed successfully');
        console.log('Token usage sent to client:', usageMetadata);

      } catch (error) {
        console.error('Error in learning assistant streaming:', error);

        // Track failure
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LEARNING_ASSISTANT,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: error.message
            }
          }
        ).catch(err => console.error('[LearningAssistantController] Analytics tracking error:', err));

        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: error.message || 'Failed to get response from learning assistant'
        })}\n\n`);
        res.end();
      }

    } catch (error) {
      console.error('Error setting up learning assistant stream:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: error.message || 'Failed to start learning assistant chat'
        });
      }
    }
  },

  /**
   * Health check endpoint
   */
  healthCheck: async (req, res) => {
    try {
      res.json({
        success: true,
        message: 'Learning Assistant API is running',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Health check failed:', error);
      res.status(500).json({
        success: false,
        error: 'Health check failed'
      });
    }
  }
};

module.exports = learningAssistantController;
