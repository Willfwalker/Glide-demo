const morgan = require('morgan');
const logger = require('../config/logger');

// Custom token for response time in milliseconds
morgan.token('response-time-ms', (req, res) => {
  if (!req._startAt || !res._startAt) {
    return '0';
  }
  const ms = (res._startAt[0] - req._startAt[0]) * 1000 +
    (res._startAt[1] - req._startAt[1]) / 1000000;
  return ms.toFixed(3);
});

// Custom token for user ID if authenticated
morgan.token('user-id', (req) => {
  return req.user?.id || 'anonymous';
});

// Custom token for request body (sanitized)
morgan.token('req-body', (req) => {
  if (req.body && Object.keys(req.body).length > 0) {
    // Sanitize sensitive fields
    const sanitized = { ...req.body };
    if (sanitized.password) sanitized.password = '[REDACTED]';
    if (sanitized.token) sanitized.token = '[REDACTED]';
    if (sanitized.apiKey) sanitized.apiKey = '[REDACTED]';
    if (sanitized.secret) sanitized.secret = '[REDACTED]';
    return JSON.stringify(sanitized);
  }
  return '-';
});

// Custom format for detailed logging
const detailedFormat = ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" :response-time-ms ms :req-body';

// Custom format for minimal logging
const minimalFormat = ':method :url :status :response-time-ms ms';

// Determine format based on environment
const format = process.env.NODE_ENV === 'production' ? minimalFormat : detailedFormat;

// Create Morgan middleware
const httpLogger = morgan(format, {
  stream: logger.stream,
  skip: (req, res) => {
    // Skip successful requests in development for cleaner logs
    // Only log errors (4xx, 5xx) and slow requests (>3s)
    if (process.env.NODE_ENV !== 'production') {
      const responseTime = res.getHeader('X-Response-Time');
      const isSlowRequest = responseTime && parseFloat(responseTime) > 3000;
      const isError = res.statusCode >= 400;
      // Skip if not an error and not slow
      if (!isError && !isSlowRequest) {
        return true;
      }
    }
    // Skip health check endpoints
    if (req.url === '/health') {
      return true;
    }
    return false;
  }
});

// Error logging middleware
const errorLogger = (err, req, res, next) => {
  logger.error({
    message: 'Express error',
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    user: req.user?.id || 'anonymous',
  });
  next(err);
};

// Request context middleware - adds request ID for tracing
const requestContext = (req, res, next) => {
  // Generate request ID
  req.id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Only log errors (4xx, 5xx) to keep console clean
  res.on('finish', () => {
    if (res.statusCode >= 400) {
      logger.error(`Request ${req.id} failed: ${req.method} ${req.url} - Status: ${res.statusCode}`);
    }
  });

  next();
};

module.exports = {
  httpLogger,
  errorLogger,
  requestContext
};