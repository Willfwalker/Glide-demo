const Joi = require('joi');
const rateLimit = require('express-rate-limit');
const responseFormatter = require('../utils/responseFormatter');

/**
 * Comprehensive input validation middleware for weekly plan endpoints
 */
class InputValidationMiddleware {
  constructor() {
    // Schema for custom prompts
    this.customPromptSchema = Joi.object({
      title: Joi.string().min(3).max(100).required()
        .pattern(/^[a-zA-Z0-9\s\-_.,!?]+$/)
        .messages({
          'string.min': 'Prompt title must be at least 3 characters',
          'string.max': 'Prompt title cannot exceed 100 characters',
          'string.pattern.base': 'Prompt title contains invalid characters'
        }),
      
      description: Joi.string().min(5).max(500).required()
        .messages({
          'string.min': 'Prompt description must be at least 5 characters',
          'string.max': 'Prompt description cannot exceed 500 characters'
        }),
      
      days: Joi.array().items(
        Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
      ).max(7).optional(),
      
      priority: Joi.string().valid('low', 'medium', 'high').default('medium')
    });

    // Schema for weekly plan generation request
    this.generatePlanSchema = Joi.object({
      customPrompts: Joi.array()
        .items(this.customPromptSchema)
        .max(5)
        .default([])
        .messages({
          'array.max': 'Cannot have more than 5 custom prompts'
        }),
      
      preferences: Joi.object({
        maxHoursPerDay: Joi.number().min(1).max(12).default(6),
        avoidWeekends: Joi.boolean().default(true),
        preferMornings: Joi.boolean().default(false),
        studyBreakMinutes: Joi.number().min(5).max(60).default(15)
      }).optional()
    });

    // Schema for plan modification request
    this.modifyPlanSchema = Joi.object({
      planId: Joi.string().pattern(/^[a-zA-Z0-9_-]+$/).required()
        .messages({
          'string.pattern.base': 'Plan ID contains invalid characters'
        }),
      
      feedback: Joi.string().min(5).max(2000).required()
        .messages({
          'string.min': 'Feedback must be at least 5 characters',
          'string.max': 'Feedback cannot exceed 2000 characters'
        }),
      
      priority: Joi.string().valid('low', 'medium', 'high').default('medium')
    });

    // Schema for plan saving request
    this.savePlanSchema = Joi.object({
      plan: Joi.object({
        summary: Joi.string().min(10).max(1000).required(),
        tasks: Joi.array().min(1).max(50).required(),
        weeklyBreakdown: Joi.object().optional(),
        generatedAt: Joi.string().isoDate().optional()
      }).required(),
      
      modifications: Joi.string().max(1000).optional().allow(null, '')
    });

    // Rate limiting configurations
    this.rateLimits = {
      generation: rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 5, // 5 generations per 15 minutes
        message: {
          status: 'error',
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many plan generation requests. Please try again later.',
            details: 'Maximum 5 generations per 15 minutes'
          }
        },
        standardHeaders: true,
        legacyHeaders: false
      }),
      
      modification: rateLimit({
        windowMs: 5 * 60 * 1000, // 5 minutes
        max: 10, // 10 modifications per 5 minutes
        message: {
          status: 'error',
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many modification requests. Please try again later.',
            details: 'Maximum 10 modifications per 5 minutes'
          }
        }
      }),
      
      general: rateLimit({
        windowMs: 1 * 60 * 1000, // 1 minute
        max: 30, // 30 requests per minute
        message: {
          status: 'error',
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please slow down.',
            details: 'Maximum 30 requests per minute'
          }
        }
      })
    };
  }

  /**
   * Validate weekly plan generation request
   * @returns {Function} Express middleware
   */
  validateGenerateRequest() {
    return (req, res, next) => {
      const { error, value } = this.generatePlanSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const validationErrors = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));

        return res.validationErrorResponse(validationErrors, {
          message: 'Invalid request data for plan generation'
        });
      }

      // Additional safety validation for custom prompts
      if (value.customPrompts && value.customPrompts.length > 0) {
        const safetyValidation = this.validatePromptSafety(value.customPrompts);
        if (!safetyValidation.isValid) {
          return res.status(400).json(responseFormatter.error(
            'Unsafe content detected in custom prompts',
            {
              code: 'UNSAFE_CONTENT',
              details: safetyValidation.issues
            }
          ));
        }
      }

      req.validatedBody = value;
      next();
    };
  }

  /**
   * Validate plan modification request
   * @returns {Function} Express middleware
   */
  validateModifyRequest() {
    return (req, res, next) => {
      const { error, value } = this.modifyPlanSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const validationErrors = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));

        return res.validationErrorResponse(validationErrors, {
          message: 'Invalid request data for plan modification'
        });
      }

      // Validate feedback safety
      const feedbackSafety = this.validateTextSafety(value.feedback);
      if (!feedbackSafety.isValid) {
        return res.status(400).json(responseFormatter.error(
          'Unsafe content detected in feedback',
          {
            code: 'UNSAFE_CONTENT',
            details: feedbackSafety.issues
          }
        ));
      }

      req.validatedBody = value;
      next();
    };
  }

  /**
   * Validate plan saving request
   * @returns {Function} Express middleware
   */
  validateSaveRequest() {
    return (req, res, next) => {
      const { error, value } = this.savePlanSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const validationErrors = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));

        return res.validationErrorResponse(validationErrors, {
          message: 'Invalid request data for plan saving'
        });
      }

      req.validatedBody = value;
      next();
    };
  }

  /**
   * Validate user authentication and authorization
   * @returns {Function} Express middleware
   */
  validateAuth() {
    return (req, res, next) => {
      // Check for user object (should be added by auth middleware)
      if (!req.user || !req.user.uid) {
        return res.status(401).json(responseFormatter.error(
          'Authentication required',
          {
            code: 'AUTHENTICATION_REQUIRED',
            statusCode: 401
          }
        ));
      }

      // Validate user ID format
      const uidPattern = /^[a-zA-Z0-9_-]+$/;
      if (!uidPattern.test(req.user.uid)) {
        return res.status(401).json(responseFormatter.error(
          'Invalid user identifier',
          {
            code: 'INVALID_USER_ID',
            statusCode: 401
          }
        ));
      }

      next();
    };
  }

  /**
   * Validate request parameters (for GET requests)
   * @returns {Function} Express middleware
   */
  validateParams() {
    return (req, res, next) => {
      const paramSchema = Joi.object({
        limit: Joi.number().integer().min(1).max(100).default(10),
        page: Joi.number().integer().min(1).default(1),
        planId: Joi.string().pattern(/^[a-zA-Z0-9_-]+$/).optional()
      });

      const { error, value } = paramSchema.validate({
        ...req.query,
        ...req.params
      }, {
        stripUnknown: true
      });

      if (error) {
        const validationErrors = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));

        return res.validationErrorResponse(validationErrors, {
          message: 'Invalid request parameters'
        });
      }

      req.validatedParams = value;
      next();
    };
  }

  /**
   * Sanitize input data to prevent XSS and injection attacks
   * @returns {Function} Express middleware
   */
  sanitizeInput() {
    return (req, res, next) => {
      if (req.body) {
        req.body = this.deepSanitize(req.body);
      }
      
      if (req.query) {
        req.query = this.deepSanitize(req.query);
      }
      
      if (req.params) {
        req.params = this.deepSanitize(req.params);
      }

      next();
    };
  }

  /**
   * Validate prompt safety for custom prompts
   * @param {Array} prompts - Array of custom prompts
   * @returns {Object} Validation result
   */
  validatePromptSafety(prompts) {
    const issues = [];

    for (const [index, prompt] of prompts.entries()) {
      // Check title and description for unsafe patterns
      const titleCheck = this.validateTextSafety(prompt.title);
      const descCheck = this.validateTextSafety(prompt.description);

      if (!titleCheck.isValid) {
        issues.push({
          field: `customPrompts[${index}].title`,
          issues: titleCheck.issues
        });
      }

      if (!descCheck.isValid) {
        issues.push({
          field: `customPrompts[${index}].description`,
          issues: descCheck.issues
        });
      }
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * Validate text content for safety
   * @param {string} text - Text to validate
   * @returns {Object} Validation result
   */
  validateTextSafety(text) {
    const issues = [];

    // Patterns that could indicate injection or manipulation attempts
    const unsafePatterns = [
      {
        pattern: /ignore.*(previous|above|instruction|prompt)/i,
        message: 'Contains instruction override attempt'
      },
      {
        pattern: /system.*(prompt|message|instruction)/i,
        message: 'Contains system prompt manipulation'
      },
      {
        pattern: /\b(hack|exploit|bypass|jailbreak|override)\b/i,
        message: 'Contains potentially malicious terms'
      },
      {
        pattern: /<script[^>]*>|javascript:|data:|vbscript:/i,
        message: 'Contains potentially unsafe code'
      },
      {
        pattern: /\{\{.*\}\}|\$\{.*\}/,
        message: 'Contains template injection patterns'
      },
      {
        pattern: /;\s*(drop|delete|insert|update|select)\s+/i,
        message: 'Contains SQL injection patterns'
      }
    ];

    for (const { pattern, message } of unsafePatterns) {
      if (pattern.test(text)) {
        issues.push(message);
      }
    }

    // Check for excessive repetition (potential spam)
    const words = text.toLowerCase().split(/\s+/);
    const uniqueWords = new Set(words);
    
    if (words.length > 10 && uniqueWords.size / words.length < 0.3) {
      issues.push('Contains excessive repetition');
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * Deep sanitize an object recursively
   * @param {*} obj - Object to sanitize
   * @returns {*} Sanitized object
   */
  deepSanitize(obj) {
    if (typeof obj === 'string') {
      return this.sanitizeString(obj);
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.deepSanitize(item));
    }
    
    if (obj && typeof obj === 'object') {
      const sanitized = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = this.deepSanitize(value);
      }
      return sanitized;
    }
    
    return obj;
  }

  /**
   * Sanitize a string
   * @param {string} str - String to sanitize
   * @returns {string} Sanitized string
   */
  sanitizeString(str) {
    if (typeof str !== 'string') return str;

    return str
      // Remove HTML tags
      .replace(/<[^>]*>/g, '')
      // Remove potentially dangerous URLs
      .replace(/javascript:/gi, '')
      .replace(/data:/gi, '')
      .replace(/vbscript:/gi, '')
      // Remove null bytes
      .replace(/\0/g, '')
      // Trim whitespace
      .trim();
  }

  /**
   * Get rate limiting middleware for different operation types
   * @param {string} type - Type of operation (generation, modification, general)
   * @returns {Function} Rate limiting middleware
   */
  getRateLimit(type = 'general') {
    return this.rateLimits[type] || this.rateLimits.general;
  }
}

module.exports = new InputValidationMiddleware();
