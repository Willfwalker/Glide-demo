/**
 * Request validation utilities for AI Tools service
 * Helps prevent and debug malformed JSON requests
 */

/**
 * Validate that request body is a proper JSON object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function validateJsonBody(req, res, next) {
  // Only validate POST/PUT/PATCH requests with JSON content type
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
    return next();
  }

  const contentType = req.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    return next();
  }

  // Check if body exists and is an object
  if (req.body === undefined || req.body === null) {
    return res.status(400).json({
      success: false,
      error: 'Request body is required',
      details: 'Please provide a JSON object in the request body'
    });
  }

  // Check if body is a string (common mistake)
  if (typeof req.body === 'string') {
    console.warn(`[REQUEST VALIDATOR] Raw string received as body: "${req.body.substring(0, 100)}..."`);
    return res.status(400).json({
      success: false,
      error: 'Invalid request body format',
      details: 'Request body should be a JSON object, not a raw string. Example: {"query": "your text"}',
      receivedType: 'string',
      expectedType: 'object'
    });
  }

  // Check if body is an empty object for endpoints that require data
  if (typeof req.body === 'object' && Object.keys(req.body).length === 0) {
    // Allow empty objects for some endpoints, but log for debugging
    console.log(`[REQUEST VALIDATOR] Empty object received for ${req.method} ${req.originalUrl}`);
  }

  next();
}

/**
 * Validate specific field requirements for different endpoints
 * @param {Array} requiredFields - Array of required field names
 * @returns {Function} Express middleware function
 */
function validateRequiredFields(requiredFields = []) {
  return (req, res, next) => {
    if (!Array.isArray(requiredFields) || requiredFields.length === 0) {
      return next();
    }

    const missingFields = [];
    const emptyFields = [];

    for (const field of requiredFields) {
      if (!(field in req.body)) {
        missingFields.push(field);
      } else if (req.body[field] === null || req.body[field] === undefined || 
                 (typeof req.body[field] === 'string' && req.body[field].trim() === '')) {
        emptyFields.push(field);
      }
    }

    if (missingFields.length > 0 || emptyFields.length > 0) {
      const errors = [];
      if (missingFields.length > 0) {
        errors.push(`Missing required fields: ${missingFields.join(', ')}`);
      }
      if (emptyFields.length > 0) {
        errors.push(`Empty required fields: ${emptyFields.join(', ')}`);
      }

      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.join('; '),
        missingFields,
        emptyFields
      });
    }

    next();
  };
}

/**
 * Sanitize and validate text input
 * @param {string} text - Text to validate
 * @param {Object} options - Validation options
 * @returns {Object} Validation result
 */
function validateTextInput(text, options = {}) {
  const {
    minLength = 1,
    maxLength = 10000,
    allowEmpty = false,
    fieldName = 'text'
  } = options;

  const errors = [];

  if (!text && !allowEmpty) {
    errors.push(`${fieldName} is required`);
    return { isValid: false, errors, sanitized: '' };
  }

  if (!text && allowEmpty) {
    return { isValid: true, errors: [], sanitized: '' };
  }

  if (typeof text !== 'string') {
    errors.push(`${fieldName} must be a string`);
    return { isValid: false, errors, sanitized: '' };
  }

  const sanitized = text.trim();

  if (sanitized.length < minLength) {
    errors.push(`${fieldName} must be at least ${minLength} characters long`);
  }

  if (sanitized.length > maxLength) {
    errors.push(`${fieldName} must be no more than ${maxLength} characters long`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Log request details for debugging
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function logRequestDetails(req, res, next) {
  console.log(`[REQUEST] ${req.method} ${req.originalUrl}`, {
    contentType: req.get('Content-Type'),
    bodyType: typeof req.body,
    bodyKeys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : 'N/A',
    userAgent: req.get('User-Agent'),
    ip: req.ip || req.connection.remoteAddress
  });
  next();
}

module.exports = {
  validateJsonBody,
  validateRequiredFields,
  validateTextInput,
  logRequestDetails
};
