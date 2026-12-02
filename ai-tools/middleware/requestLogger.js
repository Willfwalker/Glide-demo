const geminiLogger = require('../services/geminiLogger');

/**
 * Request Logger Middleware
 * Logs detailed information about incoming requests and responses
 */
class RequestLogger {
  constructor() {
    this.requestCounter = 0;
    this.sessionId = `req_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Create request logging middleware
   * @param {Object} options - Logging options
   * @returns {Function} Express middleware
   */
  createMiddleware(options = {}) {
    const {
      logBody = false,
      logHeaders = false,
      logQuery = true,
      logParams = true,
      maxBodySize = 1000,
      excludePaths = ['/health', '/favicon.ico']
    } = options;

    return (req, res, next) => {
      // Skip logging for excluded paths
      if (excludePaths.some(path => req.path.includes(path))) {
        return next();
      }

      this.requestCounter++;
      const requestId = `${this.sessionId}_${this.requestCounter}`;
      const startTime = Date.now();

      // Add request ID to request object for use in other middleware/controllers
      req.requestId = requestId;
      req.requestStartTime = startTime;

      // Log request start
      const requestLog = {
        requestId,
        timestamp: new Date().toISOString(),
        method: req.method,
        url: req.originalUrl || req.url,
        path: req.path,
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress,
        userId: req.user?.uid || 'anonymous',
        sessionId: this.sessionId
      };

      // Add optional logging data
      if (logQuery && Object.keys(req.query).length > 0) {
        requestLog.query = req.query;
      }

      if (logParams && Object.keys(req.params).length > 0) {
        requestLog.params = req.params;
      }

      if (logHeaders) {
        requestLog.headers = this.sanitizeHeaders(req.headers);
      }

      if (logBody && req.body) {
        requestLog.body = this.sanitizeBody(req.body, maxBodySize);
      }

      console.log(`[REQUEST START] ${requestId}`, {
        method: req.method,
        url: req.originalUrl || req.url,
        userId: requestLog.userId,
        userAgent: req.get('User-Agent')?.substring(0, 100) + '...',
        ip: requestLog.ip
      });

      // Store original response methods
      const originalJson = res.json;
      const originalSend = res.send;
      const originalEnd = res.end;

      // Track if response has been logged to prevent duplicates
      let responseLogged = false;

      // Override response methods to log completion
      res.json = function(data) {
        if (!responseLogged) {
          responseLogged = true;
          logResponseCompletion(requestLog, startTime, res.statusCode, data, 'json');
        }
        return originalJson.call(this, data);
      };

      res.send = function(data) {
        if (!responseLogged) {
          responseLogged = true;
          logResponseCompletion(requestLog, startTime, res.statusCode, data, 'send');
        }
        return originalSend.call(this, data);
      };

      res.end = function(data) {
        if (!responseLogged) {
          responseLogged = true;
          logResponseCompletion(requestLog, startTime, res.statusCode, data, 'end');
        }
        return originalEnd.call(this, data);
      };

      next();
    };
  }

  /**
   * Sanitize headers for logging (remove sensitive data)
   * @param {Object} headers - Request headers
   * @returns {Object} Sanitized headers
   */
  sanitizeHeaders(headers) {
    const sanitized = { ...headers };
    
    // Remove sensitive headers
    const sensitiveHeaders = [
      'authorization',
      'cookie',
      'x-api-key',
      'x-auth-token'
    ];

    sensitiveHeaders.forEach(header => {
      if (sanitized[header]) {
        sanitized[header] = '[REDACTED]';
      }
    });

    return sanitized;
  }

  /**
   * Sanitize request body for logging
   * @param {*} body - Request body
   * @param {number} maxSize - Maximum size to log
   * @returns {*} Sanitized body
   */
  sanitizeBody(body, maxSize) {
    if (!body) return body;

    let sanitized = { ...body };

    // Remove sensitive fields
    const sensitiveFields = [
      'password',
      'token',
      'apiKey',
      'secret',
      'key'
    ];

    sensitiveFields.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    });

    // Truncate large content
    if (sanitized.content && sanitized.content.length > maxSize) {
      sanitized.content = sanitized.content.substring(0, maxSize) + '... [TRUNCATED]';
    }

    return sanitized;
  }

  /**
   * Get session statistics
   * @returns {Object} Session stats
   */
  getSessionStats() {
    return {
      sessionId: this.sessionId,
      totalRequests: this.requestCounter,
      startTime: this.sessionId.split('_')[2]
    };
  }
}

/**
 * Log response completion
 * @param {Object} requestLog - Request log data
 * @param {number} startTime - Request start time
 * @param {number} statusCode - Response status code
 * @param {*} responseData - Response data
 * @param {string} method - Response method used
 */
function logResponseCompletion(requestLog, startTime, statusCode, responseData, method) {
  const endTime = Date.now();
  const duration = endTime - startTime;
  
  const responseLog = {
    ...requestLog,
    response: {
      statusCode,
      method,
      duration,
      success: statusCode >= 200 && statusCode < 300,
      dataSize: responseData ? JSON.stringify(responseData).length : 0
    }
  };

  // Log different levels based on status code
  if (statusCode >= 500) {
    console.error(`[REQUEST ERROR] ${requestLog.requestId}`, {
      method: requestLog.method,
      url: requestLog.url,
      statusCode,
      duration: `${duration}ms`,
      userId: requestLog.userId,
      error: responseData?.error || 'Internal Server Error'
    });
  } else if (statusCode >= 400) {
    console.warn(`[REQUEST WARNING] ${requestLog.requestId}`, {
      method: requestLog.method,
      url: requestLog.url,
      statusCode,
      duration: `${duration}ms`,
      userId: requestLog.userId,
      error: responseData?.error || 'Client Error'
    });
  } else {
    console.log(`[REQUEST COMPLETE] ${requestLog.requestId}`, {
      method: requestLog.method,
      url: requestLog.url,
      statusCode,
      duration: `${duration}ms`,
      userId: requestLog.userId,
      dataSize: `${responseLog.response.dataSize} bytes`
    });
  }
}

// Create singleton instance
const requestLogger = new RequestLogger();

module.exports = requestLogger;
