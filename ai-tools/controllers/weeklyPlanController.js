const weeklyPlanningService = require('../services/weeklyPlanningService');
const dateUtils = require('../utils/dateUtils');
const PlanDiagnostics = require('../utils/planDiagnostics');
const { db } = require('../config/firebase');
const axios = require('axios');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Controller for weekly planning functionality
 */
class WeeklyPlanController {
  /**
   * Health check endpoint to verify environment variables
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async healthCheck(req, res) {
    try {
      res.json({
        status: 'ok',
        environment: {
          NODE_ENV: process.env.NODE_ENV,
          BACKEND_API_URL: process.env.BACKEND_API_URL,
          EXPRESSJS_BACKEND_URL: process.env.EXPRESSJS_BACKEND_URL,
          GEMINI_API_KEY_AVAILABLE: !!process.env.GEMINI_API_KEY,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: error.message
      });
    }
  }

  /**
   * Generate a weekly study plan using AI
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async generateWeeklyPlan(req, res) {
    try {
      const startTime = Date.now();
      const { uid } = req.user;
      const {
        customPrompts = [],
        startDay = 'Sunday', // Default: plan from Sunday
        endDay = 'Saturday'  // Default: plan through Saturday
      } = req.body;

      console.log(`[Weekly Plan] Starting plan generation for user ${uid}`);
      console.log(`[Weekly Plan] Planning window: ${startDay} - ${endDay}`);
      console.log(`[Weekly Plan] Environment check:`, {
        NODE_ENV: process.env.NODE_ENV,
        BACKEND_API_URL: process.env.BACKEND_API_URL,
        EXPRESSJS_BACKEND_URL: process.env.EXPRESSJS_BACKEND_URL,
        GEMINI_API_KEY_AVAILABLE: !!process.env.GEMINI_API_KEY
      });
      console.log(`[Weekly Plan] Request body:`, req.body);
      console.log(`[Weekly Plan] Custom prompts:`, customPrompts);
      if (customPrompts.length > 0) {
        console.log(`[Weekly Plan] Using ${customPrompts.length} custom prompts`);
      }

      // Fetch ALL assignments from Express backend (same source as dashboard)
      // This ensures we get the same data the user sees on their dashboard
      console.log('[Weekly Plan] Fetching assignments from Express backend...');

      const expressBackendUrl = process.env.EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      const assignmentsResponse = await axios.get(`${expressBackendUrl}/api/assignments/all?limit=500`, {
        headers: {
          'Authorization': req.headers.authorization || ''
        }
      });

      const fetchedAssignments = assignmentsResponse.data.assignments || [];

      console.log(`[Weekly Plan] Fetched ${fetchedAssignments.length} total assignments from Express backend`);

      console.log(`[Weekly Plan] Passing ${fetchedAssignments.length} assignments to planning service`);

      // Generate weekly plan using Gemini AI
      console.log('[Weekly Plan] Generating AI plan...');
      console.log(`[Weekly Plan] Gemini API Key available: ${!!process.env.GEMINI_API_KEY}`);

      // Create a simple progress tracking function
      const progressCallback = (progress) => {
        console.log(`[Weekly Plan] Progress: ${progress.step} - ${progress.message} (${progress.progress}%)`);
        // In a real implementation, this could store progress in Redis or send via WebSocket
      };

      const planResult = await weeklyPlanningService.generateWeeklyPlan(fetchedAssignments, customPrompts, progressCallback, { startDay, endDay });

      if (!planResult.success) {
        console.error('[Weekly Plan] AI plan generation failed:', planResult.message);
        return res.status(404).json({
          status: 'error',
          error: planResult.message || 'Failed to generate weekly plan'
        });
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      console.log(`[Weekly Plan] Plan generation completed in ${duration}ms`);

      // Track successful plan generation
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.WEEKLY_PLAN,
        {
          success: true,
          duration,
          metadata: {
            assignmentsAnalyzed: planResult.assignmentsAnalyzed,
            taskCount: planResult.plan?.tasks?.length || 0,
            customPromptsCount: customPrompts.length
          }
        }
      ).catch(err => console.error('[WeeklyPlanController] Analytics tracking error:', err));

      res.json({
        status: 'success',
        data: {
          plan: planResult.plan,
          assignmentsAnalyzed: planResult.assignmentsAnalyzed,
          timing: {
            totalTimeMs: duration,
            totalTimeSec: (duration / 1000).toFixed(2),
            formattedTime: `${(duration / 1000).toFixed(2)}s`
          }
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error generating weekly plan:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.WEEKLY_PLAN,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[WeeklyPlanController] Analytics tracking error:', err));

      res.status(500).json({
        status: 'error',
        error: 'Failed to generate weekly plan',
        details: error.message
      });
    }
  }

  /**
   * Save approved weekly plan to Firebase
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async saveWeeklyPlan(req, res) {
    try {
      const { uid } = req.user;
      const { plan, modifications } = req.body;

      console.log(`[Weekly Plan] Saving plan for user ${uid} with ${plan.tasks?.length || 0} tasks`);

      if (!plan || !plan.tasks || !Array.isArray(plan.tasks)) {
        return res.status(400).json({
          status: 'error',
          error: 'Invalid plan data. Plan must contain a tasks array.'
        });
      }

      // Diagnostic analysis before saving
      const diagnostic = PlanDiagnostics.analyzePlan(plan);
      console.log(`[Weekly Plan] Pre-save diagnostic:`, diagnostic.summary);
      
      if (diagnostic.issues.length > 0) {
        console.warn(`[Weekly Plan] Found ${diagnostic.issues.length} issues in plan:`, diagnostic.issues);
      }

      if (diagnostic.warnings.length > 0) {
        console.warn(`[Weekly Plan] Found ${diagnostic.warnings.length} warnings in plan:`, diagnostic.warnings);
      }

      // Save plan metadata
      const generatedAt = plan.generatedAt || new Date().toISOString();

      const planMetadata = {
        summary: plan.summary ?? null,
        weeklyBreakdown: plan.weeklyBreakdown ?? {},
        generatedAt,
        savedAt: new Date().toISOString(),
        assignmentsCount: plan.assignmentsCount ?? (Array.isArray(plan.tasks) ? plan.tasks.length : 0),
        modifications: modifications || null,
        userId: uid
      };

      // Save to Firebase subcollection
      const planRef = await db.collection('users').doc(uid)
        .collection('weeklyPlans').add(planMetadata);

      console.log(`[Weekly Plan] Saved plan metadata with ID: ${planRef.id}`);

      // Save individual tasks to todos subcollection
      const savedTasks = [];
      for (const task of plan.tasks) {
        try {
          // Use dateUtils to ensure consistent date/day handling
          const preparedTask = dateUtils.prepareTaskForSaving(task);
          
          console.log(`[Weekly Plan] Saving task "${task.title}": day=${preparedTask.day}, date=${preparedTask.date}`);
          
          const todoData = {
            title: preparedTask.title,
            description: `${preparedTask.type || 'homework'} - Estimated time: ${preparedTask.estimatedHours || 2}h`,
            completed: false,
            dueDate: preparedTask.dueDate, // Uses proper UTC date handling
            priority: preparedTask.priority || 'medium',
            type: 'custom',
            listId: 'hw', // Add to homework plan list
            plannedDay: preparedTask.plannedDay, // Consistent with day
            plannedDate: preparedTask.plannedDate, // Consistent with date
            estimatedHours: preparedTask.estimatedHours || 2,
            relatedAssignment: preparedTask.relatedAssignment,
            weeklyPlanId: planRef.id,
            source: 'weekly_plan'
          };

          const todoRef = await db.collection('users').doc(uid)
            .collection('todos').add({
              ...todoData,
              createdAt: new Date(),
              updatedAt: new Date()
            });

          savedTasks.push({
            id: todoRef.id,
            ...todoData
          });

        } catch (taskError) {
          console.warn(`[Weekly Plan] Error saving task "${task.title}":`, taskError.message);
        }
      }

      console.log(`[Weekly Plan] Successfully saved ${savedTasks.length} tasks`);

      res.json({
        status: 'success',
        data: {
          planId: planRef.id,
          tasksCreated: savedTasks.length,
          tasks: savedTasks
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error saving weekly plan:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to save weekly plan',
        details: error.message
      });
    }
  }

  /**
   * Get user's saved weekly plans
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getUserWeeklyPlans(req, res) {
    try {
      const { uid } = req.user;
      const { limit = 10 } = req.query;

      console.log(`[Weekly Plan] Fetching plans for user ${uid}`);

      const plansSnapshot = await db.collection('users').doc(uid)
        .collection('weeklyPlans')
        .orderBy('savedAt', 'desc')
        .limit(parseInt(limit))
        .get();

      const plans = [];
      plansSnapshot.forEach(doc => {
        plans.push({
          id: doc.id,
          ...doc.data()
        });
      });

      res.json({
        status: 'success',
        data: {
          plans: plans,
          count: plans.length
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error fetching weekly plans:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch weekly plans',
        details: error.message
      });
    }
  }

  /**
   * Get user's current weekly plan (most recent)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getCurrentWeeklyPlan(req, res) {
    try {
      const { uid } = req.user;
      console.log(`[Weekly Plan] Fetching current plan for user ${uid}`);
      console.log(`[Weekly Plan] Request method: ${req.method}, path: ${req.path}`);
      console.log(`[Weekly Plan] User object:`, req.user);

      // Get the most recent plan
      console.log(`[Weekly Plan] Querying Firebase for weekly plans...`);
      const plansSnapshot = await db.collection('users').doc(uid)
        .collection('weeklyPlans')
        .orderBy('savedAt', 'desc')
        .limit(1)
        .get();

      console.log(`[Weekly Plan] Plans query completed. Empty: ${plansSnapshot.empty}, Size: ${plansSnapshot.size}`);

      if (plansSnapshot.empty) {
        console.log(`[Weekly Plan] No weekly plans found for user ${uid}`);
        return res.status(404).json({
          status: 'error',
          error: 'No weekly plan found'
        });
      }

      const planDoc = plansSnapshot.docs[0];
      const planData = { id: planDoc.id, ...planDoc.data() };
      console.log(`[Weekly Plan] Found plan: ${planDoc.id}, saved at: ${planData.savedAt}`);

      // Get associated todos for this plan
      console.log(`[Weekly Plan] Querying todos for plan ${planDoc.id}...`);
      const todosSnapshot = await db.collection('users').doc(uid)
        .collection('todos')
        .where('weeklyPlanId', '==', planDoc.id)
        .where('source', '==', 'weekly_plan')
        .get();

      console.log(`[Weekly Plan] Todos query completed. Size: ${todosSnapshot.size}`);

      const todos = [];
      todosSnapshot.forEach(doc => {
        todos.push({ id: doc.id, ...doc.data() });
      });

      console.log(`[Weekly Plan] Returning plan data with ${todos.length} todos, ${todos.filter(todo => todo.completed).length} completed`);

      res.json({
        status: 'success',
        data: {
          plan: planData,
          todos: todos,
          tasksCount: todos.length,
          completedCount: todos.filter(todo => todo.completed).length
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error fetching current plan:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch current weekly plan'
      });
    }
  }

  /**
   * Request modifications to current weekly plan
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async requestPlanModifications(req, res) {
    try {
      const { uid } = req.user;
      const { feedback, planId } = req.body;

      console.log(`[Weekly Plan] Requesting modifications for plan ${planId} with feedback: ${feedback}`);

      if (!feedback || !planId) {
        return res.status(400).json({
          status: 'error',
          error: 'Feedback and plan ID are required'
        });
      }

      // Get the current plan
      const planDoc = await db.collection('users').doc(uid)
        .collection('weeklyPlans').doc(planId).get();

      if (!planDoc.exists) {
        return res.status(404).json({
          status: 'error',
          error: 'Plan not found'
        });
      }

      // Fetch assignments from Express backend (same as generateWeeklyPlan)
      console.log('[Weekly Plan] Fetching assignments for modification...');
      const expressBackendUrl = process.env.EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      const assignmentsResponse = await axios.get(`${expressBackendUrl}/api/assignments/all?limit=500`, {
        headers: {
          'Authorization': req.headers.authorization || ''
        }
      });

      const fetchedAssignments = assignmentsResponse.data.assignments || [];

      // Generate modified plan using Gemini AI with feedback
      const modificationResult = await weeklyPlanningService.modifyWeeklyPlan(fetchedAssignments, feedback, planDoc.data());

      if (!modificationResult.success) {
        return res.status(500).json({
          status: 'error',
          error: modificationResult.message || 'Failed to generate plan modifications'
        });
      }

      res.json({
        status: 'success',
        data: {
          plan: modificationResult.plan,
          assignmentsAnalyzed: modificationResult.assignmentsAnalyzed,
          modifications: feedback
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error requesting plan modifications:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to request plan modifications',
        details: error.message
      });
    }
  }

  /**
   * Delete current weekly plan and all associated tasks
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deleteCurrentWeeklyPlan(req, res) {
    try {
      const { uid } = req.user;
      console.log(`[Weekly Plan] Deleting current plan for user ${uid}`);

      // Get the current weekly plan
      const plansSnapshot = await db.collection('users').doc(uid)
        .collection('weeklyPlans')
        .orderBy('savedAt', 'desc')
        .limit(1)
        .get();

      if (plansSnapshot.empty) {
        return res.status(404).json({
          status: 'error',
          error: 'No weekly plan found to delete'
        });
      }

      const planDoc = plansSnapshot.docs[0];
      const planId = planDoc.id;

      // Delete all todos associated with this weekly plan (source: 'weekly_plan')
      const todosSnapshot = await db.collection('users').doc(uid)
        .collection('todos')
        .where('source', '==', 'weekly_plan')
        .get();

      console.log(`[Weekly Plan] Found ${todosSnapshot.size} tasks to delete`);

      // Delete all tasks in batch
      const batch = db.batch();
      todosSnapshot.forEach(doc => {
        batch.delete(doc.ref);
      });

      // Delete the plan document itself
      batch.delete(planDoc.ref);

      // Commit the batch delete
      await batch.commit();

      console.log(`[Weekly Plan] Successfully deleted plan ${planId} and ${todosSnapshot.size} associated tasks`);

      res.json({
        status: 'success',
        message: 'Weekly plan and associated tasks deleted successfully',
        data: {
          planId: planId,
          tasksDeleted: todosSnapshot.size
        }
      });

    } catch (error) {
      console.error('[Weekly Plan] Error deleting weekly plan:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to delete weekly plan',
        details: error.message
      });
    }
  }
}

module.exports = new WeeklyPlanController();
