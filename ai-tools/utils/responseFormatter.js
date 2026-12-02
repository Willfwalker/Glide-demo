const { v4: uuidv4 } = require('uuid');

/**
 * Standardized API response formatter with metadata and tracing support
 */
class ResponseFormatter {
  constructor() {
    this.version = '1.0';
  }

  /**
   * Create a standardized success response
   * @param {*} data - Response data
   * @param {Object} options - Response options
   * @returns {Object} Formatted response
   */
  success(data, options = {}) {
    const {
      message = 'Success',
      metadata = {},
      traceId = uuidv4(),
      pagination = null,
      timing = null
    } = options;

    const response = {
      status: 'success',
      message,
      data,
      metadata: {
        version: this.version,
        timestamp: new Date().toISOString(),
        traceId,
        ...metadata
      }
    };

    // Add pagination if provided
    if (pagination) {
      response.pagination = {
        page: pagination.page || 1,
        limit: pagination.limit || 10,
        total: pagination.total || 0,
        totalPages: Math.ceil((pagination.total || 0) / (pagination.limit || 10)),
        hasNext: pagination.hasNext || false,
        hasPrev: pagination.hasPrev || false
      };
    }

    // Add timing information if provided
    if (timing) {
      response.timing = {
        startTime: timing.startTime,
        endTime: timing.endTime || new Date().toISOString(),
        duration: timing.duration || this.calculateDuration(timing.startTime),
        ...timing
      };
    }

    return response;
  }

  /**
   * Create a standardized error response
   * @param {string|Error} error - Error message or Error object
   * @param {Object} options - Error options
   * @returns {Object} Formatted error response
   */
  error(error, options = {}) {
    const {
      code = 'INTERNAL_ERROR',
      statusCode = 500,
      details = null,
      traceId = uuidv4(),
      context = {}
    } = options;

    let errorMessage = 'An error occurred';
    let errorStack = null;

    if (error instanceof Error) {
      errorMessage = error.message;
      errorStack = process.env.NODE_ENV === 'development' ? error.stack : null;
    } else if (typeof error === 'string') {
      errorMessage = error;
    }

    return {
      status: 'error',
      error: {
        code,
        message: errorMessage,
        details,
        stack: errorStack
      },
      metadata: {
        version: this.version,
        timestamp: new Date().toISOString(),
        traceId,
        context
      }
    };
  }

  /**
   * Create a response for validation errors
   * @param {Array} validationErrors - Array of validation error objects
   * @param {Object} options - Response options
   * @returns {Object} Formatted validation error response
   */
  validationError(validationErrors, options = {}) {
    const { traceId = uuidv4(), message = 'Validation failed' } = options;

    return {
      status: 'error',
      error: {
        code: 'VALIDATION_ERROR',
        message,
        details: {
          errors: validationErrors,
          errorCount: validationErrors.length
        }
      },
      metadata: {
        version: this.version,
        timestamp: new Date().toISOString(),
        traceId
      }
    };
  }

  /**
   * Create a response for weekly plan generation
   * @param {Object} plan - Generated weekly plan
   * @param {Object} options - Generation options and metadata
   * @returns {Object} Formatted plan response
   */
  weeklyPlanSuccess(plan, options = {}) {
    const {
      assignmentsAnalyzed = 0,
      templateVersion = 'v1',
      aiModel = 'gemini-2.5-flash',
      processingTime = null,
      confidence = null,
      warnings = [],
      traceId = uuidv4()
    } = options;

    return this.success(
      {
        plan,
        stats: {
          assignmentsAnalyzed,
          tasksGenerated: plan.tasks?.length || 0,
          averageHoursPerDay: this.calculateAverageHours(plan),
          totalEstimatedHours: this.calculateTotalHours(plan)
        }
      },
      {
        message: 'Weekly plan generated successfully',
        metadata: {
          generation: {
            templateVersion,
            aiModel,
            confidence,
            warnings: warnings.length > 0 ? warnings : undefined
          }
        },
        timing: processingTime ? {
          startTime: processingTime.startTime,
          endTime: processingTime.endTime,
          duration: processingTime.duration,
          breakdown: processingTime.breakdown
        } : null,
        traceId
      }
    );
  }

  /**
   * Create a response for plan modification
   * @param {Object} modifiedPlan - Modified weekly plan
   * @param {Object} options - Modification options and metadata
   * @returns {Object} Formatted modification response
   */
  planModificationSuccess(modifiedPlan, options = {}) {
    const {
      originalPlanId,
      modificationsApplied = [],
      confidence = null,
      traceId = uuidv4()
    } = options;

    return this.success(
      {
        plan: modifiedPlan,
        modification: {
          originalPlanId,
          modificationsApplied,
          confidence
        }
      },
      {
        message: 'Plan modified successfully',
        metadata: {
          operation: 'plan_modification',
          changes: modificationsApplied.length
        },
        traceId
      }
    );
  }

  /**
   * Create a response for plan saving
   * @param {string} planId - Saved plan ID
   * @param {Object} options - Save options and metadata
   * @returns {Object} Formatted save response
   */
  planSaveSuccess(planId, options = {}) {
    const {
      tasksCreated = 0,
      existingPlanUpdated = false,
      traceId = uuidv4()
    } = options;

    return this.success(
      {
        planId,
        operation: existingPlanUpdated ? 'updated' : 'created',
        tasksCreated
      },
      {
        message: `Plan ${existingPlanUpdated ? 'updated' : 'saved'} successfully`,
        metadata: {
          operation: 'plan_save',
          tasksCreated
        },
        traceId
      }
    );
  }

  /**
   * Create a progress update response for long-running operations
   * @param {Object} progress - Progress information
   * @param {Object} options - Progress options
   * @returns {Object} Formatted progress response
   */
  progressUpdate(progress, options = {}) {
    const { traceId = uuidv4(), operation = 'processing' } = options;

    return {
      status: 'progress',
      progress: {
        step: progress.step || 'processing',
        message: progress.message || 'Processing...',
        percentage: progress.percentage || 0,
        estimatedTimeRemaining: progress.estimatedTimeRemaining || null,
        currentTask: progress.currentTask || null
      },
      metadata: {
        version: this.version,
        timestamp: new Date().toISOString(),
        traceId,
        operation
      }
    };
  }

  /**
   * Create a response for list/paginated data
   * @param {Array} items - Array of items
   * @param {Object} pagination - Pagination information
   * @param {Object} options - Response options
   * @returns {Object} Formatted list response
   */
  list(items, pagination = {}, options = {}) {
    const { message = 'Data retrieved successfully', traceId = uuidv4() } = options;

    return this.success(
      {
        items,
        count: items.length
      },
      {
        message,
        pagination: {
          page: pagination.page || 1,
          limit: pagination.limit || 10,
          total: pagination.total || items.length,
          hasNext: pagination.hasNext || false,
          hasPrev: pagination.hasPrev || false
        },
        traceId
      }
    );
  }

  /**
   * Calculate duration from start time
   * @param {string} startTime - ISO start time
   * @returns {number} Duration in milliseconds
   */
  calculateDuration(startTime) {
    if (!startTime) return null;
    
    const start = new Date(startTime);
    const end = new Date();
    return end.getTime() - start.getTime();
  }

  /**
   * Calculate average hours per day from a plan
   * @param {Object} plan - Weekly plan object
   * @returns {number} Average hours per day
   */
  calculateAverageHours(plan) {
    if (!plan.tasks || plan.tasks.length === 0) return 0;
    
    const totalHours = this.calculateTotalHours(plan);
    const daysWithTasks = new Set(plan.tasks.map(task => task.date)).size;
    
    return daysWithTasks > 0 ? (totalHours / daysWithTasks) : 0;
  }

  /**
   * Calculate total estimated hours from a plan
   * @param {Object} plan - Weekly plan object
   * @returns {number} Total estimated hours
   */
  calculateTotalHours(plan) {
    if (!plan.tasks || plan.tasks.length === 0) return 0;
    
    return plan.tasks.reduce((total, task) => {
      return total + (task.estimatedHours || 0);
    }, 0);
  }

  /**
   * Create a middleware function for Express.js to add response formatting
   * @returns {Function} Express middleware
   */
  middleware() {
    return (req, res, next) => {
      // Generate trace ID for this request
      const traceId = uuidv4();
      req.traceId = traceId;

      // Add formatting methods to response object
      res.successResponse = (data, options = {}) => {
        const response = this.success(data, { ...options, traceId });
        res.json(response);
      };

      res.errorResponse = (error, options = {}) => {
        const response = this.error(error, { ...options, traceId });
        const statusCode = options.statusCode || 500;
        res.status(statusCode).json(response);
      };

      res.validationErrorResponse = (validationErrors, options = {}) => {
        const response = this.validationError(validationErrors, { ...options, traceId });
        res.status(400).json(response);
      };

      next();
    };
  }
}

module.exports = new ResponseFormatter();
