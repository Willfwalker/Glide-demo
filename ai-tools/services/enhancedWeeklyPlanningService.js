const BaseGeminiService = require('./baseGeminiService');
const promptTemplateService = require('./promptTemplateService');
const weeklyPlanValidator = require('../validators/weeklyPlanValidator');
const progressTracker = require('./progressTracker');
const JSONParser = require('../utils/jsonParser');
const {
  getAssignmentStatusForPlanning,
  getAssignmentDueDate,
  filterPlannableAssignments,
  attachAssignmentMetadataToTasks
} = require('../utils/assignmentUtils');
const dateUtils = require('../utils/dateUtils');

/**
 * Enhanced Weekly Planning Service with improved error handling, validation, and progress tracking
 */
class EnhancedWeeklyPlanningService extends BaseGeminiService {
  constructor() {
    super();
    this.templateService = promptTemplateService;
    this.validator = weeklyPlanValidator;
    this.progressTracker = progressTracker;
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
  }

  /**
   * Generate a weekly study plan with enhanced error handling and progress tracking
   * @param {Array} assignments - Array of assignment objects
   * @param {Array} customPrompts - Optional custom prompts for personalized planning
   * @param {string} userId - User ID for progress tracking
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Generated weekly plan with metadata
   */
  async generateWeeklyPlan(assignments, customPrompts = [], userId = 'anonymous', options = {}) {
    const { 
      templateVersion = 'v1',
      validateInput = true,
      enableProgressTracking = true
    } = options;

    let operationId = null;
    const startTime = new Date().toISOString();

    try {
      // Start progress tracking
      if (enableProgressTracking && userId !== 'anonymous') {
        operationId = this.progressTracker.startOperation(userId, 'weekly_plan_generation', {
          assignmentCount: assignments.length,
          customPromptCount: customPrompts.length,
          templateVersion
        });
      }

      // Input validation
      if (validateInput) {
        const inputValidation = this.validateInputs(assignments, customPrompts);
        if (!inputValidation.isValid) {
          if (operationId) {
            this.progressTracker.completeOperation(operationId, 'failed', 'Input validation failed');
          }
          return {
            success: false,
            errors: inputValidation.errors,
            message: "Invalid input data"
          };
        }
      }

      this.updateProgress(operationId, {
        step: 'analyzing',
        message: 'Analyzing your assignments...',
        progress: 10
      });

      // Process and filter assignments
      const relevantAssignments = this.filterRelevantAssignments(assignments);
      
      if (relevantAssignments.length === 0) {
        if (operationId) {
          this.progressTracker.completeOperation(operationId, 'completed', 'No relevant assignments found');
        }
        return {
          success: false,
          message: "No assignments found for the planning period",
          plan: null
        };
      }

      this.updateProgress(operationId, {
        step: 'template_preparation',
        message: 'Preparing planning template...',
        progress: 20
      });

      // Prepare template data
      const templateData = this.prepareTemplateData(relevantAssignments, customPrompts);

      this.updateProgress(operationId, {
        step: 'prompt_generation',
        message: 'Creating personalized study plan prompt...',
        progress: 30
      });

      // Generate prompt using template service
      const promptResult = await this.templateService.renderPrompt(
        'weekly-plan',
        templateData,
        { version: templateVersion, validate: true }
      );

      // Validate prompt safety
      const promptValidation = this.templateService.validatePrompt(promptResult.prompt);
      if (!promptValidation.isValid) {
        if (operationId) {
          this.progressTracker.completeOperation(operationId, 'failed', 'Prompt validation failed');
        }
        return {
          success: false,
          errors: promptValidation.issues,
          message: "Generated prompt failed safety validation"
        };
      }

      this.updateProgress(operationId, {
        step: 'ai_processing',
        message: 'AI is analyzing your schedule and creating your plan...',
        progress: 50
      });

      console.log(`[Enhanced Planning] Sending request to Gemini AI (${promptResult.prompt.length} chars)`);

      // Generate content with AI
      const aiResponse = await this.generateContentWithRetry(
        promptResult.prompt,
        {},
        userId,
        'weekly-plan-generation',
        3
      );

      this.updateProgress(operationId, {
        step: 'response_parsing',
        message: 'Processing AI response...',
        progress: 70
      });

      // Parse and validate AI response
      const parsedPlan = this.parseAndValidateResponse(aiResponse, relevantAssignments);
      
      if (!parsedPlan.success) {
        if (operationId) {
          this.progressTracker.completeOperation(operationId, 'failed', 'Response parsing failed');
        }
        return parsedPlan;
      }

      this.updateProgress(operationId, {
        step: 'validation',
        message: 'Validating and optimizing your plan...',
        progress: 85
      });

      // Validate business logic
      const validationResult = this.validator.validateWeeklyPlan(parsedPlan.plan, {
        context: { assignments: relevantAssignments }
      });

      if (!validationResult.isValid) {
        console.warn('[Enhanced Planning] Plan validation failed:', validationResult.errors);
        // Try to fix common issues automatically
        const fixedPlan = this.attemptPlanFix(parsedPlan.plan, validationResult.errors);
        
        if (fixedPlan) {
          parsedPlan.plan = fixedPlan;
          validationResult.warnings.push('Plan was automatically corrected');
        } else {
          if (operationId) {
            this.progressTracker.completeOperation(operationId, 'failed', 'Plan validation failed');
          }
          return {
            success: false,
            errors: validationResult.errors,
            warnings: validationResult.warnings,
            message: "Generated plan failed validation"
          };
        }
      }

      this.updateProgress(operationId, {
        step: 'finalizing',
        message: 'Finalizing your weekly plan...',
        progress: 95
      });

      // Prepare final result
      const finalPlan = {
        ...parsedPlan.plan,
        metadata: {
          ...parsedPlan.plan.metadata,
          templateVersion: promptResult.metadata.version,
          aiModel: 'gemini-2.5-pro',
          generatedAt: new Date().toISOString(),
          confidence: validationResult.confidence,
          processingTime: {
            startTime,
            endTime: new Date().toISOString(),
            duration: new Date().getTime() - new Date(startTime).getTime()
          }
        }
      };

      const result = {
        success: true,
        plan: finalPlan,
        assignmentsAnalyzed: relevantAssignments.length,
        metadata: {
          ...promptResult.metadata,
          validation: {
            confidence: validationResult.confidence,
            warnings: validationResult.warnings
          }
        }
      };

      if (operationId) {
        this.progressTracker.completeOperation(
          operationId,
          'completed',
          `Successfully generated plan with ${finalPlan.tasks.length} tasks`,
          result
        );
      }

      console.log(`[Enhanced Planning] Successfully generated plan with ${finalPlan.tasks.length} tasks`);
      return result;

    } catch (error) {
      console.error('[Enhanced Planning] Error generating weekly plan:', error);
      
      if (operationId) {
        this.progressTracker.completeOperation(operationId, 'failed', error.message);
      }

      return {
        success: false,
        error: error.message,
        message: "Failed to generate weekly plan"
      };
    }
  }

  /**
   * Modify an existing weekly plan with enhanced validation
   * @param {Array} assignments - Updated assignments
   * @param {string} feedback - User feedback
   * @param {Object} currentPlan - Current plan to modify
   * @param {string} userId - User ID
   * @param {Object} options - Modification options
   * @returns {Promise<Object>} Modified plan result
   */
  async modifyWeeklyPlan(assignments, feedback, currentPlan, userId = 'anonymous', options = {}) {
    const { templateVersion = 'v1', validateInput = true } = options;
    
    let operationId = null;
    const startTime = new Date().toISOString();

    try {
      // Start progress tracking
      if (userId !== 'anonymous') {
        operationId = this.progressTracker.startOperation(userId, 'plan_modification', {
          assignmentCount: assignments.length,
          templateVersion
        });
      }

      // Validate feedback safety
      if (validateInput) {
        const feedbackValidation = this.validator.validateModificationRequest({
          planId: 'temp',
          feedback
        });

        if (!feedbackValidation.isValid) {
          if (operationId) {
            this.progressTracker.completeOperation(operationId, 'failed', 'Feedback validation failed');
          }
          return {
            success: false,
            errors: feedbackValidation.errors,
            message: "Invalid feedback content"
          };
        }
      }

      this.updateProgress(operationId, {
        step: 'analyzing_feedback',
        message: 'Analyzing your modification request...',
        progress: 20
      });

      const relevantAssignments = this.filterRelevantAssignments(assignments);
      
      this.updateProgress(operationId, {
        step: 'generating_modifications',
        message: 'Generating plan modifications...',
        progress: 50
      });

      // Prepare template data for modification
      const templateData = {
        currentPlan,
        userFeedback: feedback,
        assignments: relevantAssignments
      };

      // Generate modification prompt
      const promptResult = await this.templateService.renderPrompt(
        'plan-modification',
        templateData,
        { version: templateVersion }
      );

      // Get AI response
      const aiResponse = await this.generateContentWithRetry(
        promptResult.prompt,
        {},
        userId,
        'plan-modification',
        2
      );

      this.updateProgress(operationId, {
        step: 'processing_response',
        message: 'Processing modifications...',
        progress: 80
      });

      // Parse and validate response
      const parsedResult = this.parseAndValidateResponse(aiResponse, relevantAssignments);
      
      if (!parsedResult.success) {
        if (operationId) {
          this.progressTracker.completeOperation(operationId, 'failed', 'Modification parsing failed');
        }
        return parsedResult;
      }

      // Validate modified plan
      const validationResult = this.validator.validateWeeklyPlan(parsedResult.plan);
      
      const result = {
        success: true,
        plan: {
          ...parsedResult.plan,
          metadata: {
            ...parsedResult.plan.metadata,
            modifiedAt: new Date().toISOString(),
            modification: {
              feedback,
              confidence: validationResult.confidence
            }
          }
        },
        assignmentsAnalyzed: relevantAssignments.length,
        modifications: feedback
      };

      if (operationId) {
        this.progressTracker.completeOperation(
          operationId,
          'completed',
          'Plan modification completed successfully',
          result
        );
      }

      return result;

    } catch (error) {
      console.error('[Enhanced Planning] Error modifying plan:', error);
      
      if (operationId) {
        this.progressTracker.completeOperation(operationId, 'failed', error.message);
      }

      return {
        success: false,
        error: error.message,
        message: "Failed to modify weekly plan"
      };
    }
  }

  /**
   * Validate input data
   * @param {Array} assignments - Assignments to validate
   * @param {Array} customPrompts - Custom prompts to validate
   * @returns {Object} Validation result
   */
  validateInputs(assignments, customPrompts) {
    const errors = [];

    if (!Array.isArray(assignments)) {
      errors.push({ field: 'assignments', message: 'Assignments must be an array' });
    } else if (assignments.length === 0) {
      errors.push({ field: 'assignments', message: 'At least one assignment is required' });
    }

    if (customPrompts && !Array.isArray(customPrompts)) {
      errors.push({ field: 'customPrompts', message: 'Custom prompts must be an array' });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Filter assignments relevant for planning
   * @param {Array} assignments - All assignments
   * @returns {Array} Filtered assignments
   */
  filterRelevantAssignments(assignments) {
    return filterPlannableAssignments(assignments, {
      lookbackDays: 14,
      lookaheadDays: 21
    });
  }

  /**
   * Prepare data for template rendering
   * @param {Array} assignments - Relevant assignments
   * @param {Array} customPrompts - Custom prompts
   * @returns {Object} Template data
   */
  prepareTemplateData(assignments, customPrompts) {
    const now = new Date();
    const currentDate = now.toISOString().split('T')[0];
    const currentDayName = now.toLocaleDateString('en-US', { weekday: 'long' });

    // Categorize assignments
    const overdueAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      return dueDate && dueDate < now;
    });
    const thisWeekAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      if (!dueDate) return false;
      const weekFromNow = new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000));
      return dueDate >= now && dueDate <= weekFromNow;
    });
    const upcomingAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      if (!dueDate) return false;
      const weekFromNow = new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000));
      return dueDate > weekFromNow;
    });

    // Add status information to assignments
    const enhanceAssignments = (assignmentList) => {
      return assignmentList.map(assignment => ({
        ...assignment,
        status: getAssignmentStatusForPlanning(assignment)
      }));
    };

    return {
      currentDate,
      currentDayName,
      overdueAssignments: enhanceAssignments(overdueAssignments),
      thisWeekAssignments: enhanceAssignments(thisWeekAssignments),
      upcomingAssignments: enhanceAssignments(upcomingAssignments),
      customPrompts
    };
  }

  /**
   * Parse and validate AI response
   * @param {string} response - AI response text
   * @param {Array} assignments - Source assignments
   * @returns {Object} Parse result
   */
  parseAndValidateResponse(response, assignments) {
    try {
      const parsedPlan = JSONParser.parseAIResponse(response, { expectArray: false });

      // Basic structure validation
      if (!parsedPlan.tasks || !Array.isArray(parsedPlan.tasks)) {
        return {
          success: false,
          message: "Invalid plan structure: missing tasks array"
        };
      }

      // Enhance tasks with metadata and ensure date/day consistency
      const enhancedTasks = parsedPlan.tasks.map((task, index) => {
        // Use dateUtils to ensure day/date consistency
        const consistentTask = dateUtils.ensureDayDateConsistency(task.day, task.date);
        
        return {
          id: `plan_${Date.now()}_${index}`,
          title: task.title || '',
          day: consistentTask.day,
          date: consistentTask.date,
          estimatedHours: task.estimatedHours || 2,
          priority: task.priority || 'medium',
          type: ['homework', 'study', 'exam', 'project'].includes(task.type) ? task.type : 'homework',
          relatedAssignment: task.relatedAssignment || null,
          completed: false,
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      });

      const enrichedTasks = attachAssignmentMetadataToTasks(enhancedTasks, assignments);

      const enhancedPlan = {
        summary: parsedPlan.summary || 'AI-generated weekly study plan',
        tasks: enrichedTasks,
        weeklyBreakdown: parsedPlan.weeklyBreakdown || {},
        dailyHours: parsedPlan.dailyHours || {},
        generatedAt: new Date().toISOString(),
        assignmentsCount: assignments.length
      };

      return {
        success: true,
        plan: enhancedPlan
      };

    } catch (error) {
      console.error('[Enhanced Planning] Error parsing response:', error);
      return {
        success: false,
        message: `Failed to parse AI response: ${error.message}`
      };
    }
  }

  /**
   * Attempt to automatically fix common plan issues
   * @param {Object} plan - Plan to fix
   * @param {Array} errors - Validation errors
   * @returns {Object|null} Fixed plan or null if unfixable
   */
  attemptPlanFix(plan, errors) {
    let fixedPlan = JSON.parse(JSON.stringify(plan)); // Deep clone
    let wasFixed = false;

    for (const error of errors) {
      // Fix day/date mismatches
      if (error.message.includes('Day/date mismatch')) {
        const taskIndex = this.extractTaskIndex(error.field);
        if (taskIndex !== -1 && fixedPlan.tasks[taskIndex]) {
          const task = fixedPlan.tasks[taskIndex];
          if (task.date) {
            const correctDay = new Date(task.date).toLocaleDateString('en-US', { weekday: 'long' });
            task.day = correctDay;
            wasFixed = true;
          }
        }
      }

      // Fix weekend scheduling
      if (error.message.includes('weekend')) {
        fixedPlan.tasks = fixedPlan.tasks.map(task => {
          if (task.day === 'Saturday' || task.day === 'Sunday') {
            // Move to next Monday
            const taskDate = new Date(task.date);
            const daysToMonday = (8 - taskDate.getDay()) % 7;
            const newDate = new Date(taskDate.getTime() + daysToMonday * 24 * 60 * 60 * 1000);
            
            task.date = newDate.toISOString().split('T')[0];
            task.day = 'Monday';
            wasFixed = true;
          }
          return task;
        });
      }
    }

    return wasFixed ? fixedPlan : null;
  }

  /**
   * Extract task index from validation error field
   * @param {string} field - Error field path
   * @returns {number} Task index or -1 if not found
   */
  extractTaskIndex(field) {
    const match = field.match(/tasks\[(\d+)\]/);
    return match ? parseInt(match[1], 10) : -1;
  }

  /**
   * Update progress if tracking is enabled
   * @param {string} operationId - Operation ID
   * @param {Object} update - Progress update
   */
  updateProgress(operationId, update) {
    if (operationId) {
      this.progressTracker.updateProgress(operationId, update);
    }
  }
}

module.exports = new EnhancedWeeklyPlanningService();
