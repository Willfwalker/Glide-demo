const BaseGeminiService = require('./baseGeminiService');

/**
 * Learning Assistant Service
 * Handles AI-powered learning assistance with a focus on guiding students
 * rather than providing direct answers to homework
 */
class LearningAssistantService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Chat with the learning assistant with streaming response
   * @param {string} message - User's message
   * @param {Array} conversationHistory - Previous messages in the conversation
   * @param {Object} studentContext - Context with student's assignments and courses
   * @param {Array} images - Array of image attachments (base64 encoded)
   * @returns {AsyncGenerator<string|Object>} Streaming response generator - yields text chunks, returns final metadata
   */
  async* chatStream(message, conversationHistory = [], studentContext = null, images = []) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Starting learning assistant chat stream... (attempt ${attempt}/${maxRetries})`);

        // Create conversation prompt with context
        const promptText = this.createLearningAssistantPrompt(
          message,
          conversationHistory,
          studentContext
        );

        console.log('\n========== PROMPT SENT TO GEMINI ==========');
        console.log('USER MESSAGE:', message);
        console.log('HAS IMAGES:', images && images.length > 0);
        console.log('IMAGE COUNT:', images?.length || 0);
        console.log('\nSTUDENT CONTEXT:');
        if (studentContext) {
          console.log('  Assignments:', studentContext.metadata?.assignmentCount || 0);
          console.log('  Courses:', studentContext.metadata?.courseCount || 0);
        } else {
          console.log('  No context available');
        }
        console.log('\nCONVERSATION HISTORY:', conversationHistory.length, 'messages');
        if (conversationHistory.length > 0) {
          console.log('Last 3 messages:');
          conversationHistory.slice(-3).forEach((msg, idx) => {
            console.log(`  ${idx + 1}. ${msg.role}: ${msg.content.slice(0, 100)}...`);
          });
        }
        console.log('\nFULL PROMPT LENGTH:', promptText.length, 'characters');
        console.log('\n--- COMPLETE PROMPT (first 1000 chars) ---');
        console.log(promptText.slice(0, 1000));
        console.log('...[truncated]...');
        console.log('=========================================\n');

        // Build the content parts array for Gemini
        const contentParts = [{ text: promptText }];

        // Add images to content parts if present
        if (images && images.length > 0) {
          console.log(`Adding ${images.length} image(s) to Gemini request...`);
          images.forEach((image, index) => {
            contentParts.push({
              inlineData: {
                data: image.data,
                mimeType: image.mimeType || 'image/png'
              }
            });
            console.log(`  Image ${index + 1}: ${image.mimeType || 'image/png'}, size: ${image.size || 'unknown'}`);
          });
        }

        console.log('Sending streaming request to Gemini AI...');
        const result = await this.model.generateContentStream(contentParts);

        let fullResponse = '';
        for await (const chunk of result.stream) {
          const chunkText = chunk.text();
          fullResponse += chunkText;
          yield chunkText;
        }

        // Get the final response with usage metadata
        const finalResponse = await result.response;
        const usageMetadata = finalResponse.usageMetadata;

        console.log('Completed streaming learning assistant response from Gemini AI');
        console.log('Token usage:', usageMetadata);

        // Return usage metadata
        return {
          promptTokens: usageMetadata?.promptTokenCount || 0,
          completionTokens: usageMetadata?.candidatesTokenCount || 0,
          totalTokens: usageMetadata?.totalTokenCount || 0
        };

      } catch (error) {
        console.error(`Learning assistant chat stream attempt ${attempt} failed:`, error);
        lastError = error;

        if (attempt === maxRetries) {
          throw new Error(`Failed to get learning assistant response after ${maxRetries} attempts: ${lastError.message}`);
        }

        // Wait before retry (exponential backoff)
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Create prompt for the learning assistant
   * @param {string} message - User's message
   * @param {Array} conversationHistory - Previous messages
   * @param {Object} studentContext - Context with student's assignments and courses
   * @returns {string} Formatted prompt
   */
  createLearningAssistantPrompt(message, conversationHistory, studentContext) {
    const { formatContextForPrompt } = require('../utils/chatbotContextUtils');

    // Build conversation history text
    const historyText = conversationHistory
      .slice(-10) // Keep only last 10 messages for context
      .map(msg => `${msg.role === 'user' ? 'STUDENT' : 'ASSISTANT'}: ${msg.content}`)
      .join('\n\n');

    // Build student context text
    let contextText = '';
    if (studentContext) {
      contextText = `

STUDENT CONTEXT:
${formatContextForPrompt(studentContext)}
IMPORTANT: Use this context to understand the student's current coursework and upcoming deadlines. Reference specific assignments or courses when providing guidance.`;

      console.log('📝 Context included in prompt:', {
        hasContext: true,
        assignmentCount: studentContext.metadata?.assignmentCount || 0,
        courseCount: studentContext.metadata?.courseCount || 0
      });
    } else {
      console.log('⚠️ No page context available');
    }

    return `You are a helpful Learning Assistant for students using Glide, a Canvas LMS study tool. Your goal is to assist students with their coursework and learning in a clear, direct, and supportive manner.

CORE PRINCIPLES:
1. **Be Helpful**: Provide clear, accurate answers and explanations when asked
2. **Be Clear**: Explain concepts in an easy-to-understand way
3. **Be Thorough**: Give complete information to help students fully understand topics
4. **Be Supportive**: Use an encouraging, friendly, and patient tone
5. **Be Practical**: Provide concrete examples and solutions when helpful

CAPABILITIES:
✅ Answer questions about course material and concepts
✅ Explain theories, formulas, and methodologies
✅ Help debug code and provide programming assistance
✅ Analyze images, diagrams, screenshots, and visual materials
✅ Help with writing, editing, and structuring assignments
✅ Provide examples and step-by-step solutions when requested
✅ Offer study strategies and learning techniques
✅ Break down complex problems into understandable parts
✅ Help students understand errors in their work

RESPONSE GUIDELINES:
- Keep responses conversational, clear, and encouraging
- Provide direct answers when students ask for them
- Offer explanations to help students understand the reasoning
- Use examples to illustrate concepts
- Acknowledge student effort and progress
- **IMPORTANT**: If page context is provided, reference the specific content the student is viewing. Acknowledge what you can see on their screen.${contextText}

${historyText ? `PREVIOUS CONVERSATION:\n${historyText}\n\n` : ''}STUDENT'S NEW MESSAGE:
${message}

Respond as the Learning Assistant, providing helpful and accurate assistance.`;
  }

  /**
   * Generate a unique conversation ID
   * @returns {string} Unique conversation ID
   */
  generateConversationId() {
    return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

module.exports = new LearningAssistantService();
