const Joi = require('joi');

/**
 * Schema definitions for weekly plan validation
 */
class WeeklyPlanValidator {
  constructor() {
    // Schema for a single task in the weekly plan
    this.taskSchema = Joi.object({
      title: Joi.string().min(1).max(200).required()
        .messages({
          'string.empty': 'Task title cannot be empty',
          'string.max': 'Task title cannot exceed 200 characters'
        }),
      
      day: Joi.string().valid(
        'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
      ).required()
        .messages({
          'any.only': 'Day must be a valid day of the week'
        }),
      
      date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required()
        .messages({
          'string.pattern.base': 'Date must be in YYYY-MM-DD format'
        }),
      
      estimatedHours: Joi.number().min(0.25).max(8).default(2)
        .messages({
          'number.min': 'Estimated hours must be at least 0.25',
          'number.max': 'Estimated hours cannot exceed 8'
        }),
      
      priority: Joi.string().valid('low', 'medium', 'high').default('medium'),
      
      type: Joi.string().valid('homework', 'study', 'exam', 'project').required()
        .messages({
          'any.only': 'Task type must be homework, study, exam, or project'
        }),
      
      relatedAssignment: Joi.object({
        name: Joi.string().required(),
        course: Joi.string().required(),
        dueDate: Joi.string().isoDate().required()
          .messages({
            'string.isoDate': 'Due date must be a valid ISO date string'
          })
      }).allow(null).optional(),
      
      completed: Joi.boolean().default(false),
      id: Joi.string().optional(),
      createdAt: Joi.string().isoDate().optional(),
      source: Joi.string().optional()
    });

    // Schema for daily hours breakdown
    this.dailyHoursSchema = Joi.object().pattern(
      Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
      Joi.number().min(0).max(12)
    ).messages({
      'number.max': 'Daily hours cannot exceed 12 hours per day'
    });

    // Schema for weekly breakdown
    this.weeklyBreakdownSchema = Joi.object().pattern(
      Joi.string(),
      Joi.string().max(500)
    );

    // Main weekly plan schema
    this.weeklyPlanSchema = Joi.object({
      summary: Joi.string().min(10).max(1000).required()
        .messages({
          'string.min': 'Plan summary must be at least 10 characters',
          'string.max': 'Plan summary cannot exceed 1000 characters'
        }),
      
      tasks: Joi.array().items(this.taskSchema).min(1).max(50).required()
        .messages({
          'array.min': 'Plan must contain at least 1 task',
          'array.max': 'Plan cannot contain more than 50 tasks'
        }),
      
      weeklyBreakdown: this.weeklyBreakdownSchema.optional(),
      dailyHours: this.dailyHoursSchema.optional(),
      
      generatedAt: Joi.string().isoDate().optional(),
      assignmentsCount: Joi.number().integer().min(0).optional(),
      
      // Metadata fields
      metadata: Joi.object({
        templateVersion: Joi.string().optional(),
        aiModel: Joi.string().optional(),
        processingTime: Joi.number().optional(),
        confidence: Joi.number().min(0).max(1).optional()
      }).optional()
    });

    // Schema for plan modification requests
    this.planModificationSchema = Joi.object({
      planId: Joi.string().required(),
      feedback: Joi.string().min(5).max(2000).required()
        .messages({
          'string.min': 'Feedback must be at least 5 characters',
          'string.max': 'Feedback cannot exceed 2000 characters'
        }),
      priority: Joi.string().valid('low', 'medium', 'high').default('medium')
    });
  }

  /**
   * Validate a complete weekly plan
   * @param {Object} plan - Weekly plan object to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result
   */
  validateWeeklyPlan(plan, options = {}) {
    const { allowPartial = false, context = {} } = options;
    
    try {
      // Basic schema validation
      const { error, value, warning } = this.weeklyPlanSchema.validate(plan, {
        abortEarly: false,
        allowUnknown: allowPartial,
        stripUnknown: true
      });

      if (error) {
        return {
          isValid: false,
          errors: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value
          })),
          warnings: []
        };
      }

      // Additional business logic validation
      const businessValidation = this.validateBusinessLogic(value, context);
      
      return {
        isValid: businessValidation.isValid,
        errors: businessValidation.errors,
        warnings: businessValidation.warnings,
        validatedPlan: value,
        confidence: this.calculateConfidence(value, businessValidation)
      };
    } catch (validationError) {
      return {
        isValid: false,
        errors: [{ field: 'general', message: validationError.message }],
        warnings: []
      };
    }
  }

  /**
   * Validate business logic rules for weekly plans
   * @param {Object} plan - Validated plan object
   * @param {Object} context - Additional context for validation
   * @returns {Object} Business validation result
   */
  validateBusinessLogic(plan, context = {}) {
    const errors = [];
    const warnings = [];

    // Check for task scheduling conflicts
    const tasksByDate = this.groupTasksByDate(plan.tasks);
    
    for (const [date, tasks] of Object.entries(tasksByDate)) {
      const totalHours = tasks.reduce((sum, task) => sum + (task.estimatedHours || 2), 0);
      
      if (totalHours > 8) {
        errors.push({
          field: `tasks.${date}`,
          message: `Too many hours scheduled for ${date}: ${totalHours} hours (max: 8)`,
          severity: 'high'
        });
      } else if (totalHours > 6) {
        warnings.push({
          field: `tasks.${date}`,
          message: `Heavy workload scheduled for ${date}: ${totalHours} hours`,
          severity: 'medium'
        });
      }
    }

    // Validate day/date consistency
    for (const task of plan.tasks) {
      if (task.day && task.date) {
        const taskDate = new Date(task.date);
        const expectedDay = taskDate.toLocaleDateString('en-US', { weekday: 'long' });
        
        if (task.day !== expectedDay) {
          errors.push({
            field: `tasks[${plan.tasks.indexOf(task)}]`,
            message: `Day/date mismatch: ${task.day} does not match ${task.date} (${expectedDay})`,
            severity: 'high'
          });
        }
      }
    }

    // Check for weekend scheduling (warning only)
    const weekendTasks = plan.tasks.filter(task => 
      task.day === 'Saturday' || task.day === 'Sunday'
    );
    
    if (weekendTasks.length > 0) {
      warnings.push({
        field: 'tasks',
        message: `${weekendTasks.length} tasks scheduled for weekends`,
        severity: 'low'
      });
    }

    // Validate assignment relationships
    for (const task of plan.tasks) {
      if (task.relatedAssignment) {
        const dueDate = new Date(task.relatedAssignment.dueDate);
        const taskDate = new Date(task.date);
        
        if (taskDate > dueDate) {
          errors.push({
            field: `tasks[${plan.tasks.indexOf(task)}].relatedAssignment`,
            message: `Task scheduled after assignment due date: ${task.date} > ${task.relatedAssignment.dueDate}`,
            severity: 'high'
          });
        }
      }
    }

    // Check for duplicate tasks
    const taskTitles = plan.tasks.map(task => task.title.toLowerCase());
    const duplicates = taskTitles.filter((title, index) => taskTitles.indexOf(title) !== index);
    
    if (duplicates.length > 0) {
      warnings.push({
        field: 'tasks',
        message: `Duplicate task titles found: ${[...new Set(duplicates)].join(', ')}`,
        severity: 'medium'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate plan modification request
   * @param {Object} request - Modification request
   * @returns {Object} Validation result
   */
  validateModificationRequest(request) {
    const { error, value } = this.planModificationSchema.validate(request, {
      abortEarly: false
    });

    if (error) {
      return {
        isValid: false,
        errors: error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }))
      };
    }

    // Additional safety checks for feedback content
    const safetyValidation = this.validateFeedbackSafety(value.feedback);
    
    return {
      isValid: safetyValidation.isValid,
      errors: safetyValidation.errors,
      validatedRequest: value
    };
  }

  /**
   * Validate feedback content for safety
   * @param {string} feedback - User feedback
   * @returns {Object} Safety validation result
   */
  validateFeedbackSafety(feedback) {
    const errors = [];
    
    // Check for potentially unsafe patterns
    const unsafePatterns = [
      { pattern: /ignore.*(previous|above|instruction)/i, message: 'Contains instruction override attempt' },
      { pattern: /system.*(prompt|message)/i, message: 'Contains system prompt manipulation' },
      { pattern: /\b(hack|exploit|bypass|jailbreak)\b/i, message: 'Contains potentially malicious terms' },
      { pattern: /<script|javascript:|data:/i, message: 'Contains potentially unsafe code' }
    ];

    for (const { pattern, message } of unsafePatterns) {
      if (pattern.test(feedback)) {
        errors.push({
          field: 'feedback',
          message: `Unsafe content detected: ${message}`,
          severity: 'high'
        });
      }
    }

    // Check for excessive length or repetition
    if (feedback.length > 2000) {
      errors.push({
        field: 'feedback',
        message: 'Feedback exceeds maximum length',
        severity: 'medium'
      });
    }

    const words = feedback.toLowerCase().split(/\s+/);
    const uniqueWords = new Set(words);
    
    if (words.length > 20 && uniqueWords.size / words.length < 0.3) {
      errors.push({
        field: 'feedback',
        message: 'Feedback contains excessive repetition',
        severity: 'low'
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Calculate confidence score for a validated plan
   * @param {Object} plan - Validated plan
   * @param {Object} businessValidation - Business validation result
   * @returns {number} Confidence score between 0 and 1
   */
  calculateConfidence(plan, businessValidation) {
    let confidence = 1.0;
    
    // Reduce confidence for errors and warnings
    confidence -= businessValidation.errors.length * 0.2;
    confidence -= businessValidation.warnings.length * 0.1;
    
    // Boost confidence for good practices
    if (plan.tasks.every(task => task.relatedAssignment)) {
      confidence += 0.1; // All tasks linked to assignments
    }
    
    if (plan.dailyHours && Object.values(plan.dailyHours).every(hours => hours <= 4)) {
      confidence += 0.1; // Reasonable daily hours
    }
    
    // Ensure confidence is between 0 and 1
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Group tasks by date for conflict detection
   * @param {Array} tasks - Array of tasks
   * @returns {Object} Tasks grouped by date
   */
  groupTasksByDate(tasks) {
    return tasks.reduce((groups, task) => {
      const date = task.date;
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(task);
      return groups;
    }, {});
  }

  /**
   * Sanitize and clean a plan object
   * @param {Object} plan - Plan to sanitize
   * @returns {Object} Sanitized plan
   */
  sanitizePlan(plan) {
    // Remove potentially unsafe or unnecessary fields
    const sanitized = JSON.parse(JSON.stringify(plan));
    
    // Clean task titles and descriptions
    if (sanitized.tasks) {
      sanitized.tasks.forEach(task => {
        if (task.title) {
          task.title = this.sanitizeText(task.title);
        }
      });
    }
    
    if (sanitized.summary) {
      sanitized.summary = this.sanitizeText(sanitized.summary);
    }
    
    return sanitized;
  }

  /**
   * Sanitize text content
   * @param {string} text - Text to sanitize
   * @returns {string} Sanitized text
   */
  sanitizeText(text) {
    if (typeof text !== 'string') return '';
    
    // Remove HTML tags and potentially unsafe content
    return text
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/javascript:/gi, '') // Remove javascript: URLs
      .replace(/data:/gi, '') // Remove data: URLs
      .replace(/vbscript:/gi, '') // Remove vbscript: URLs
      .trim();
  }
}

module.exports = new WeeklyPlanValidator();
