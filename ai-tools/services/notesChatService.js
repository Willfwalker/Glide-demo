const BaseGeminiService = require('./baseGeminiService');

/**
 * Notes Chat Service
 * Handles AI-powered conversations about notes documents
 */
class NotesChatService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Start a conversation about notes documents
   * @param {Array} documents - Array of document objects with content
   * @param {string} initialMessage - User's initial message/question
   * @returns {Promise<Object>} AI response with conversation context
   */
  async startNotesConversation(documents, initialMessage) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Starting notes conversation with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        if (!documents || documents.length === 0) {
          throw new Error('No documents provided for conversation');
        }

        // Combine all document content
        const combinedContent = documents.map(doc =>
          `Document: ${doc.name}\nContent: ${doc.content || 'No content available'}\n\n`
        ).join('');

        // Create conversation prompt
        const prompt = this.createNotesConversationPrompt(combinedContent, initialMessage);

        console.log('Sending notes conversation request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received notes conversation response from Gemini AI');

        return {
          success: true,
          response: text,
          conversationId: this.generateConversationId(),
          documentsContext: documents.map(doc => ({
            id: doc.id,
            name: doc.name,
            type: doc.type
          }))
        };
      } catch (error) {
        console.error(`Error starting notes conversation with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        if (attempt < maxRetries) {
          console.log(`Retrying in ${attempt * 2} seconds...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 2000));
        }
      }
    }

    throw new Error(`Failed to start notes conversation: ${lastError.message}`);
  }

  /**
   * Start a conversation about notes documents with streaming response
   * @param {Array} documents - Array of document objects with content
   * @param {string} initialMessage - User's initial message/question
   * @returns {AsyncGenerator} Yields chunks of the AI response
   */
  async* startNotesConversationStream(documents, initialMessage) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Starting streaming notes conversation with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        if (!documents || documents.length === 0) {
          throw new Error('No documents provided for conversation');
        }

        // Combine all document content
        const combinedContent = documents.map(doc =>
          `Document: ${doc.name}\nContent: ${doc.content || 'No content available'}\n\n`
        ).join('');

        // Create conversation prompt
        const prompt = this.createNotesConversationPrompt(combinedContent, initialMessage);

        console.log('Sending streaming notes conversation request to Gemini AI...');
        const result = await this.model.generateContentStream(prompt);

        let fullResponse = '';
        for await (const chunk of result.stream) {
          const chunkText = chunk.text();
          fullResponse += chunkText;
          yield chunkText;
        }

        console.log('Completed streaming notes conversation response from Gemini AI');
        return fullResponse;
      } catch (error) {
        console.error(`Error starting streaming notes conversation with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        if (attempt < maxRetries) {
          console.log(`Retrying in ${attempt * 2} seconds...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 2000));
        }
      }
    }

    throw new Error(`Failed to start streaming notes conversation: ${lastError.message}`);
  }

  /**
   * Continue a conversation about notes documents
   * @param {Array} documents - Array of document objects with content
   * @param {Array} conversationHistory - Previous messages in the conversation
   * @param {string} newMessage - User's new message
   * @returns {Promise<Object>} AI response
   */
  async continueNotesConversation(documents, conversationHistory, newMessage) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Continuing notes conversation with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        if (!documents || documents.length === 0) {
          throw new Error('No documents provided for conversation');
        }

        // Combine all document content
        const combinedContent = documents.map(doc =>
          `Document: ${doc.name}\nContent: ${doc.content || 'No content available'}\n\n`
        ).join('');

        // Create continuation prompt with conversation history
        const prompt = this.createNotesConversationContinuationPrompt(
          combinedContent,
          conversationHistory,
          newMessage
        );

        console.log('Sending notes conversation continuation request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received notes conversation continuation response from Gemini AI');

        return {
          success: true,
          response: text
        };
      } catch (error) {
        console.error(`Error continuing notes conversation with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        if (attempt < maxRetries) {
          console.log(`Retrying in ${attempt * 2} seconds...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 2000));
        }
      }
    }

    throw new Error(`Failed to continue notes conversation: ${lastError.message}`);
  }

  /**
   * Create prompt for starting a notes conversation
   * @param {string} content - Combined document content
   * @param {string} initialMessage - User's initial message
   * @returns {string} Formatted prompt
   */
  createNotesConversationPrompt(content, initialMessage) {
    return `You are an AI study assistant helping a student understand and discuss their notes. You have access to the student's notes documents and should provide helpful, accurate, and educational responses based on the content.

NOTES CONTENT:
${content}

CONVERSATION GUIDELINES:
1. Base your responses primarily on the provided notes content
2. Provide direct, comprehensive answers to the student's questions
3. Be helpful, encouraging, and educational
4. If asked about something not in the notes, acknowledge this and provide general guidance
5. Help the student understand concepts, make connections, and think critically
6. Provide examples and explanations when helpful
7. Keep responses conversational but informative
8. Focus on giving answers rather than asking questions - only ask follow-up questions if the student's question is unclear or needs clarification

STUDENT'S QUESTION/MESSAGE:
${initialMessage}

Please respond to the student's message with a direct, comprehensive answer. Focus on providing the information they need rather than asking them questions.`;
  }

  /**
   * Create prompt for continuing a notes conversation
   * @param {string} content - Combined document content
   * @param {Array} conversationHistory - Previous messages
   * @param {string} newMessage - User's new message
   * @returns {string} Formatted prompt
   */
  createNotesConversationContinuationPrompt(content, conversationHistory, newMessage) {
    const historyText = conversationHistory.map(msg =>
      `${msg.role === 'user' ? 'STUDENT' : 'AI ASSISTANT'}: ${msg.content}`
    ).join('\n\n');

    return `You are an AI study assistant continuing a conversation with a student about their notes. Maintain context from the previous conversation while responding to their new message.

NOTES CONTENT:
${content}

PREVIOUS CONVERSATION:
${historyText}

CONVERSATION GUIDELINES:
1. Maintain context from the previous conversation
2. Base responses on the provided notes content
3. Provide direct, comprehensive answers to the student's questions
4. Be helpful, encouraging, and educational
5. Build upon previous discussion points when relevant
6. Help the student make connections and think critically
7. Keep responses conversational but informative
8. Focus on giving answers rather than asking questions - only ask follow-up questions if the student's question is unclear or needs clarification

STUDENT'S NEW MESSAGE:
${newMessage}

Please respond to the student's new message with a direct, comprehensive answer, taking into account the previous conversation context.`;
  }

  /**
   * Continue a conversation with streaming response
   * @param {Array} documents - Array of document objects with content
   * @param {Array} conversationHistory - Previous messages in the conversation
   * @param {string} newMessage - User's new message
   * @returns {AsyncGenerator<string>} Streaming response generator
   */
  async* continueNotesConversationStream(documents, conversationHistory, newMessage) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Streaming notes conversation with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        if (!documents || documents.length === 0) {
          throw new Error('No documents provided for conversation');
        }

        // Combine all document content
        const combinedContent = documents.map(doc =>
          `Document: ${doc.name}\nContent: ${doc.content || 'No content available'}\n\n`
        ).join('');

        // Create continuation prompt with conversation history
        const prompt = this.createNotesConversationContinuationPrompt(
          combinedContent,
          conversationHistory,
          newMessage
        );

        console.log('Sending streaming notes conversation request to Gemini AI...');
        const result = await this.model.generateContentStream(prompt);

        let fullResponse = '';
        for await (const chunk of result.stream) {
          const chunkText = chunk.text();
          fullResponse += chunkText;
          yield chunkText;
        }

        console.log('Completed streaming notes conversation response from Gemini AI');
        return fullResponse;

      } catch (error) {
        console.error(`Streaming notes conversation attempt ${attempt} failed:`, error);
        lastError = error;

        if (attempt === maxRetries) {
          throw new Error(`Failed to continue streaming notes conversation after ${maxRetries} attempts: ${lastError.message}`);
        }

        // Wait before retry (exponential backoff)
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`Retrying streaming notes conversation in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Generate a unique conversation ID
   * @returns {string} Unique conversation ID
   */
  generateConversationId() {
    return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

module.exports = new NotesChatService();
