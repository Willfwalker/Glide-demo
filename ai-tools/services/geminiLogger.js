/**
 * Gemini API Logger Service
 * Tracks detailed metrics for all Gemini API interactions
 */
class GeminiLogger {
  constructor() {
    this.requestCounter = 0;
    this.sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Calculate text size in bytes
   * @param {string} text - Text to measure
   * @returns {number} Size in bytes
   */
  calculateTextSize(text) {
    if (!text) return 0;
    return new Blob([text]).size;
  }

  /**
   * Estimate token count (approximate)
   * @param {string} text - Text to analyze
   * @returns {number} Estimated token count
   */
  estimateTokenCount(text) {
    if (!text) return 0;
    // Rough estimation: ~4 characters per token for English text
    return Math.ceil(text.length / 4);
  }

  /**
   * Log Gemini API request start
   * @param {string} prompt - Input prompt
   * @param {Object} options - Request options
   * @param {string} userId - User ID
   * @param {string} toolName - Name of the AI tool making the request
   * @returns {Object} Request tracking object
   */
  logRequestStart(prompt, options = {}, userId = 'anonymous', toolName = 'unknown') {
    this.requestCounter++;
    
    const requestId = `gemini_${this.sessionId}_${this.requestCounter}`;
    const timestamp = new Date();
    
    const inputSize = this.calculateTextSize(prompt);
    const estimatedInputTokens = this.estimateTokenCount(prompt);
    
    const requestLog = {
      requestId,
      timestamp,
      userId,
      toolName,
      model: options.model || 'gemini-2.5-flash',
      input: {
        prompt: prompt.substring(0, 500) + (prompt.length > 500 ? '...' : ''), // Log first 500 chars
        size: inputSize,
        length: prompt.length,
        estimatedTokens: estimatedInputTokens
      },
      options,
      startTime: Date.now()
    };

    console.log(`[GEMINI REQUEST] ${requestId}`, {
      userId,
      toolName,
      model: requestLog.model,
      inputSize: `${inputSize} bytes`,
      inputLength: `${prompt.length} chars`,
      estimatedTokens: estimatedInputTokens,
      timestamp: timestamp.toISOString()
    });

    return requestLog;
  }

  /**
   * Log Gemini API request completion
   * @param {Object} requestLog - Request log from logRequestStart
   * @param {string} response - API response text
   * @param {Object} metadata - Additional response metadata
   */
  async logRequestComplete(requestLog, response, metadata = {}) {
    const endTime = Date.now();
    const duration = endTime - requestLog.startTime;
    
    const outputSize = this.calculateTextSize(response);
    const estimatedOutputTokens = this.estimateTokenCount(response);
    const totalEstimatedTokens = requestLog.input.estimatedTokens + estimatedOutputTokens;
    
    const completeLog = {
      ...requestLog,
      output: {
        response: response.substring(0, 500) + (response.length > 500 ? '...' : ''), // Log first 500 chars
        size: outputSize,
        length: response.length,
        estimatedTokens: estimatedOutputTokens
      },
      performance: {
        duration,
        endTime,
        success: true
      },
      totals: {
        estimatedTokens: totalEstimatedTokens,
        totalSize: requestLog.input.size + outputSize
      },
      metadata
    };

    console.log(`[GEMINI RESPONSE] ${requestLog.requestId}`, {
      userId: requestLog.userId,
      toolName: requestLog.toolName,
      duration: `${duration}ms`,
      inputSize: `${requestLog.input.size} bytes`,
      outputSize: `${outputSize} bytes`,
      totalSize: `${completeLog.totals.totalSize} bytes`,
      inputTokens: requestLog.input.estimatedTokens,
      outputTokens: estimatedOutputTokens,
      totalTokens: totalEstimatedTokens,
      success: true
    });

    // Log to analytics service (async, non-blocking)
    this.logToAnalytics(completeLog).catch(error => {
      console.error('[GEMINI LOGGER] Failed to log to analytics:', error);
    });

    return completeLog;
  }

  /**
   * Log Gemini API request error
   * @param {Object} requestLog - Request log from logRequestStart
   * @param {Error} error - Error that occurred
   */
  async logRequestError(requestLog, error) {
    const endTime = Date.now();
    const duration = endTime - requestLog.startTime;
    
    const errorLog = {
      ...requestLog,
      error: {
        message: error.message,
        stack: error.stack,
        status: error.status || error.code,
        type: error.constructor.name
      },
      performance: {
        duration,
        endTime,
        success: false
      }
    };

    console.error(`[GEMINI ERROR] ${requestLog.requestId}`, {
      userId: requestLog.userId,
      toolName: requestLog.toolName,
      duration: `${duration}ms`,
      error: error.message,
      errorType: error.constructor.name,
      status: error.status || error.code
    });

    // Log error to analytics service (async, non-blocking)
    this.logToAnalytics(errorLog).catch(analyticsError => {
      console.error('[GEMINI LOGGER] Failed to log error to analytics:', analyticsError);
    });

    return errorLog;
  }

  /**
   * Log to analytics service
   * Tracks Gemini API usage to Firestore for backend analytics
   * @param {Object} logData - Complete log data
   */
  async logToAnalytics(logData) {
    // Only track successful requests to avoid duplicate error tracking
    // (controllers already track failures)
    if (!logData.performance || !logData.performance.success) {
      return;
    }

    try {
      const analyticsTrackingService = require('./analyticsTrackingService');
      const { AI_TOOL_NAMES } = require('../utils/constants');

      // Map tool name to constant if available
      const toolNameUpper = logData.toolName ? logData.toolName.toUpperCase().replace(/[- ]/g, '_') : null;
      const toolConstant = toolNameUpper && AI_TOOL_NAMES[toolNameUpper]
        ? AI_TOOL_NAMES[toolNameUpper]
        : logData.toolName;

      if (!toolConstant || !logData.userId) {
        console.log('[GeminiLogger] Skipping analytics - missing toolName or userId');
        return;
      }

      await analyticsTrackingService.trackAIToolUsage(
        logData.userId,
        toolConstant,
        {
          success: true,
          duration: logData.performance.duration,
          metadata: {
            inputTokens: logData.input.estimatedTokens,
            outputTokens: logData.output.estimatedTokens,
            totalTokens: logData.totals?.estimatedTokens,
            model: logData.model
          }
        }
      );
    } catch (error) {
      console.error('[GeminiLogger] Analytics tracking failed:', error);
      // Don't throw - analytics should never break logging
    }
  }

  /**
   * Get session statistics
   * @returns {Object} Session stats
   */
  getSessionStats() {
    return {
      sessionId: this.sessionId,
      totalRequests: this.requestCounter,
      startTime: this.sessionId.split('_')[1]
    };
  }

  /**
   * Create a request wrapper for easy integration
   * @param {string} toolName - Name of the AI tool
   * @param {string} userId - User ID
   * @returns {Function} Wrapper function
   */
  createRequestWrapper(toolName, userId = 'anonymous') {
    return async (geminiModel, prompt, options = {}) => {
      const requestLog = this.logRequestStart(prompt, options, userId, toolName);
      
      try {
        const result = await geminiModel.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        
        await this.logRequestComplete(requestLog, text, {
          candidateCount: result.response.candidates?.length || 1,
          finishReason: result.response.candidates?.[0]?.finishReason || 'unknown'
        });
        
        return text;
      } catch (error) {
        await this.logRequestError(requestLog, error);
        throw error;
      }
    };
  }
}

// Create singleton instance
const geminiLogger = new GeminiLogger();

module.exports = geminiLogger;
