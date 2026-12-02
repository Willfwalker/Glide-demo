const { GoogleGenerativeAI } = require('@google/generative-ai');
const geminiLogger = require('./geminiLogger');

/**
 * Base class for all Gemini AI services
 * Provides common functionality like model initialization, error handling, and logging
 */
class BaseGeminiService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // Using Gemini 2.5 Flash for optimal performance and cost efficiency
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    this.logger = geminiLogger;
  }

  /**
   * Generate content using Gemini AI with comprehensive logging
   * @param {string} prompt - The prompt to send to Gemini
   * @param {Object} options - Optional generation parameters
   * @param {string} userId - User ID for logging (optional)
   * @param {string} toolName - Tool name for logging (optional)
   * @returns {Promise<string>} Generated content
   */
  async generateContent(prompt, options = {}, userId = 'anonymous', toolName = 'base-gemini') {
    const requestLog = this.logger.logRequestStart(prompt, options, userId, toolName);

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      // Log successful completion
      await this.logger.logRequestComplete(requestLog, text, {
        candidateCount: result.response.candidates?.length || 1,
        finishReason: result.response.candidates?.[0]?.finishReason || 'unknown'
      });

      return text;
    } catch (error) {
      // Log error
      await this.logger.logRequestError(requestLog, error);
      throw new Error(`Gemini AI generation failed: ${error.message}`);
    }
  }

  /**
   * Generate content with retry logic and enhanced logging
   * @param {string} prompt - The prompt to send to Gemini
   * @param {Object} options - Optional generation parameters
   * @param {string} userId - User ID for logging
   * @param {string} toolName - Tool name for logging
   * @param {number} maxRetries - Maximum number of retries
   * @returns {Promise<string>} Generated content
   */
  async generateContentWithRetry(prompt, options = {}, userId = 'anonymous', toolName = 'base-gemini', maxRetries = 3) {
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.generateContent(prompt, options, userId, `${toolName}-attempt-${attempt}`);

        if (attempt > 1) {
          console.log(`[GEMINI RETRY SUCCESS] ${toolName} succeeded on attempt ${attempt}/${maxRetries}`);
        }

        return result;
      } catch (error) {
        lastError = error;
        console.error(`[GEMINI RETRY] ${toolName} attempt ${attempt}/${maxRetries} failed:`, error.message);

        // If it's a 503 (overloaded) error and we have retries left, wait and try again
        if (error.status === 503 && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`[GEMINI RETRY] Waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // If it's the last attempt or a different error, break
        if (attempt === maxRetries) {
          break;
        }
      }
    }

    throw lastError;
  }

  /**
   * Optimize content for token limits
   *
   * NOTE: Token optimization is currently DISABLED.
   * All content is passed through without truncation to ensure full document quality.
   * This method exists for compatibility but does not modify content.
   *
   * @param {string} content - Content to optimize
   * @param {number} maxTokens - Maximum tokens allowed (unused, kept for API compatibility)
   * @returns {Object} Object with content and metadata
   */
  optimizeContentForTokens(content, maxTokens = 30000) {
    if (!content || typeof content !== 'string') {
      return { content: '', truncated: false, originalTokens: 0, optimizedTokens: 0 };
    }

    // Estimate tokens (~4 characters = 1 token, rough approximation)
    const estimatedTokens = Math.ceil(content.length / 4);

    // OPTIMIZATION DISABLED: Always return full content
    // Accepting higher token costs to ensure full document quality
    return {
      content,
      truncated: false,
      originalTokens: estimatedTokens,
      optimizedTokens: estimatedTokens
    };
  }

  /**
   * Optimize multiple documents' content for token limits
   *
   * NOTE: Token optimization is currently DISABLED.
   * All documents are passed through without truncation.
   *
   * @param {Array<Object>} documents - Array of document objects with content
   * @param {number} maxTokensPerDoc - Maximum tokens per document (unused)
   * @returns {Array<Object>} Documents with unmodified content
   */
  optimizeDocumentsForTokens(documents, maxTokensPerDoc = 10000) {
    if (!Array.isArray(documents)) {
      return documents;
    }

    // OPTIMIZATION DISABLED: Return documents as-is
    return documents.map(doc => {
      if (!doc.content) {
        return doc;
      }

      const estimatedTokens = Math.ceil(doc.content.length / 4);

      return {
        ...doc,
        _tokenOptimization: {
          truncated: false,
          originalTokens: estimatedTokens,
          optimizedTokens: estimatedTokens
        }
      };
    });
  }

  /**
   * Test the Gemini connection
   * @returns {Promise<boolean>} Connection status
   */
  async testConnection() {
    try {
      const result = await this.model.generateContent('Say "Hello" if you can hear me.');
      const response = await result.response;
      const text = response.text();

      console.log('Gemini test response:', text);
      return text.toLowerCase().includes('hello');
    } catch (error) {
      console.error('Gemini connection test failed:', error);
      return false;
    }
  }
}

module.exports = BaseGeminiService;
