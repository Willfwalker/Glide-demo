import { auth } from '../config/firebase';
import { eventService } from './eventService';

const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

// Helper function to get ID token
const getIdToken = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return await user.getIdToken();
};

// Helper function to join URL paths
const joinUrl = (base, path) => {
  if (!path) return base;
  return `${base}/${path.replace(/^\//, '')}`;
};

// Cache for weekly plans
let weeklyPlanCache = null;
let cacheTimestamp = null;
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

/**
 * Get the start of the current week (Monday)
 */
function getWeekStart() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  const monday = new Date(now.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

/**
 * Check if a plan is still valid for the current week
 */
function isPlanValidForCurrentWeek(planSavedAt) {
  if (!planSavedAt) return false;

  const planDate = new Date(planSavedAt);
  const currentWeekStart = getWeekStart();

  // Plan is valid if it was saved during the current week
  return planDate >= currentWeekStart;
}

/**
 * Check if cached data is still valid
 */
function isCacheValid() {
  if (!weeklyPlanCache || !cacheTimestamp) return false;

  const now = Date.now();
  const cacheAge = now - cacheTimestamp;

  // Cache is valid if it's within the cache duration AND the plan is for the current week
  return cacheAge < CACHE_DURATION &&
         weeklyPlanCache.plan &&
         isPlanValidForCurrentWeek(weeklyPlanCache.plan.savedAt);
}

/**
 * Clear the cache
 */
function clearCache() {
  weeklyPlanCache = null;
  cacheTimestamp = null;
}

/**
 * Weekly Plan Service for AI-powered study planning
 */
export const weeklyPlanService = {
  /**
   * Generate a weekly study plan using AI
   * @param {Array} customPrompts - Optional custom prompts for AI planning
   * @param {Object} options - Optional planning options
   * @param {string} options.startDay - Start day for planning (default: Sunday)
   * @param {string} options.endDay - End day for planning (default: Saturday)
   * @returns {Promise<Object>} Generated weekly plan
   */
  async generateWeeklyPlan(customPrompts = [], options = {}) {
    try {
      const { startDay = 'Sunday', endDay = 'Saturday' } = options;
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'weekly-plan/generate');


      // Test if the API is reachable
      try {
        const healthCheck = await fetch(joinUrl(AI_TOOLS_API_URL, ''), {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      } catch (healthError) {
        console.error('[Weekly Plan Service] API health check failed:', healthError);
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          customPrompts,
          startDay,
          endDay
        })
      });

      if (!response.ok) {
        let errorMessage = `Failed to generate weekly plan: ${response.status}`;

        try {
          const errorData = await response.json();
          console.error('Weekly plan generation error response:', errorData);

          // Handle different error response formats
          if (errorData.error) {
            errorMessage = errorData.error;
          } else if (errorData.detail) {
            errorMessage = errorData.detail;
          } else if (errorData.details) {
            errorMessage = errorData.details;
          } else if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch (parseError) {
          console.error('Could not parse error response:', parseError);
          // Try to get text response
          try {
            const errorText = await response.text();
            console.error('Error response text:', errorText);
            if (errorText) {
              errorMessage = `${errorMessage} - ${errorText}`;
            }
          } catch (textError) {
            console.error('Could not get error text:', textError);
          }
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('[Weekly Plan Service] Error generating weekly plan:', error);
      console.error('[Weekly Plan Service] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      throw error;
    }
  },

  /**
   * Save approved weekly plan to Firebase
   * @param {Object} plan - The weekly plan to save
   * @param {string} modifications - Any user modifications or feedback
   * @returns {Promise<Object>} Save result
   */
  async saveWeeklyPlan(plan, modifications = null) {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'weekly-plan/save');


      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          plan,
          modifications
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to save weekly plan: ${response.status}`);
      }

      const data = await response.json();

      // Clear cache after saving so fresh data is fetched next time
      clearCache();

      return data;
    } catch (error) {
      console.error('Error saving weekly plan:', error);
      throw error;
    }
  },

  /**
   * Get user's saved weekly plans
   * @param {number} limit - Maximum number of plans to return
   * @returns {Promise<Object>} User's weekly plans
   */
  async getUserWeeklyPlans(limit = 10) {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, `weekly-plan?limit=${limit}`);


      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to fetch weekly plans: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching weekly plans:', error);
      throw error;
    }
  },

  /**
   * Get user's current weekly plan (most recent)
   * @returns {Promise<Object>} Current weekly plan with todos
   */
  async getCurrentWeeklyPlan() {
    try {
      // Check cache first
      if (isCacheValid()) {
        return weeklyPlanCache;
      }

      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'weekly-plan/current');


      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        // If no weekly plan found, return null instead of throwing error
        if (response.status === 404 || errorData.error === 'No weekly plan found') {
          // Clear cache if no plan found
          clearCache();
          return null;
        }
        throw new Error(errorData.error || errorData.detail || `Failed to fetch current weekly plan: ${response.status}`);
      }

      const data = await response.json();
      const planData = data.data;

      // Check if the plan is valid for the current week
      if (planData && planData.plan && isPlanValidForCurrentWeek(planData.plan.savedAt)) {
        // Cache the valid plan
        weeklyPlanCache = planData;
        cacheTimestamp = Date.now();
        return planData;
      } else if (planData && planData.plan) {
        // Plan exists but is from a previous week - clear it and return null
        clearCache();
        // Optionally, we could call an API to clean up old plans here
        return null;
      }

      return planData;
    } catch (error) {
      console.error('Error fetching current weekly plan:', error);
      throw error;
    }
  },

  /**
   * Request modifications to a weekly plan
   * @param {string} planId - The current plan ID
   * @param {string} feedback - User feedback for modifications
   * @returns {Promise<Object>} Modified plan
   */
  async requestPlanModifications(planId, feedback) {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'weekly-plan/modify');


      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          planId,
          feedback
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to request plan modifications: ${response.status}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error requesting plan modifications:', error);
      throw error;
    }
  },

  /**
   * Get today's planned tasks from Firebase todos
   * @returns {Promise<Array>} Today's tasks from the weekly plan
   */
  async getTodaysPlannedTasks() {
    try {
      await getIdToken();
      const today = new Date();
      const todayString = today.toISOString().split('T')[0]; // YYYY-MM-DD format
      const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });


      // For now, return sample data that would come from Firebase
      // In a real implementation, this would query Firebase todos with:
      // - source: 'weekly_plan'
      // - plannedDate: todayString or plannedDay: dayName

      const sampleTodaysTasks = [
        {
          id: 'plan_task_1',
          title: 'Math Assignment Work',
          estimatedHours: 1.5,
          subject: 'Mathematics',
          priority: 'high',
          plannedDay: dayName,
          plannedDate: todayString,
          relatedAssignment: {
            name: 'Calculus Problem Set 5',
            course: 'Mathematics',
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          }
        },
        {
          id: 'plan_task_2',
          title: 'Chemistry Quiz Study',
          estimatedHours: 1,
          subject: 'Chemistry',
          priority: 'medium',
          plannedDay: dayName,
          plannedDate: todayString,
          relatedAssignment: {
            name: 'Organic Chemistry Quiz 3',
            course: 'Chemistry',
            dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          }
        }
      ];

      return sampleTodaysTasks;
    } catch (error) {
      console.error('Error getting today\'s planned tasks:', error);
      throw error;
    }
  },

  /**
   * Clear the weekly plan cache
   * Useful when user manually wants to refresh or when data changes
   */
  clearCache() {
    clearCache();
  },

  /**
   * Check if current cached plan is valid for this week
   * @returns {boolean} Whether cached plan is valid
   */
  isCacheValid() {
    return isCacheValid();
  },

  /**
   * Get cache info for debugging
   * @returns {Object} Cache information
   */
  getCacheInfo() {
    return {
      hasCachedPlan: !!weeklyPlanCache,
      cacheTimestamp,
      cacheAge: cacheTimestamp ? Date.now() - cacheTimestamp : null,
      isValid: isCacheValid()
    };
  },

  /**
   * Delete current weekly plan and all associated tasks
   * @returns {Promise<Object>} Delete result
   */
  async deleteCurrentWeeklyPlan() {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'weekly-plan/current');


      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to delete weekly plan: ${response.status}`);
      }

      const data = await response.json();

      // Clear cache after deleting
      clearCache();

      return data;
    } catch (error) {
      console.error('Error deleting weekly plan:', error);
      throw error;
    }
  },

  /**
   * Add weekly plan tasks to calendar as events
   * @param {Object} plan - The weekly plan with tasks
   * @param {string} userId - User ID for creating events
   * @returns {Promise<Object>} Result with created events count
   */
  async addPlanToCalendar(plan, userId) {
    try {
      if (!plan || !plan.tasks || !Array.isArray(plan.tasks)) {
        throw new Error('Invalid plan data');
      }

      if (!userId) {
        throw new Error('User ID is required');
      }


      const createdEvents = [];
      const errors = [];

      // Get the start of the current week to calculate dates
      const weekStart = getWeekStart();
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      for (const task of plan.tasks) {
        try {
          // Use the task's original date if available, otherwise calculate from day
          let taskDate;
          if (task.date) {
            // Preserve the original task date
            taskDate = new Date(task.date);
          } else {
            // Fallback: Calculate the date for this task based on the day
            const dayIndex = dayNames.indexOf(task.day);
            if (dayIndex === -1) {
              console.warn(`Invalid day name: ${task.day}`);
              continue;
            }
            taskDate = new Date(weekStart);
            taskDate.setDate(weekStart.getDate() + dayIndex);
          }

          // For assignment-related tasks, try to use the assignment's actual due time
          let eventStart, isAllDay;
          
          if (task.relatedAssignment && task.relatedAssignment.dueDate) {
            // Use the assignment's actual due date and time
            const assignmentDueDate = new Date(task.relatedAssignment.dueDate);
            
            // Check if assignment has a specific time (not just a date)
            const hasSpecificTime = task.relatedAssignment.dueDate.includes('T') && 
                                   !task.relatedAssignment.dueDate.includes('T00:00:00') &&
                                   !task.relatedAssignment.dueDate.endsWith('T00:00:00.000Z');
            
            if (hasSpecificTime && !isNaN(assignmentDueDate.getTime())) {
              // Use the assignment's specific due time
              eventStart = assignmentDueDate.toISOString();
              isAllDay = false;
            } else {
              // Assignment has no specific time, use all-day on the task's planned date
              eventStart = taskDate.toISOString().split('T')[0];
              isAllDay = true;
            }
          } else {
            // Regular study task, use all-day on the planned date
            eventStart = taskDate.toISOString().split('T')[0];
            isAllDay = true;
          }

          // Create event data
          const eventData = {
            title: task.title,
            description: `${task.type} - Estimated time: ${task.estimatedHours}h${task.relatedAssignment ? `\n\nRelated Assignment: ${task.relatedAssignment.name}` : ''}`,
            start: eventStart,
            allDay: isAllDay,
            color: '#8b5cf6' // Purple color to distinguish from regular events
          };

          // Create the calendar event
          const eventId = await eventService.createEvent(eventData, userId);
          createdEvents.push({
            eventId,
            taskId: task.id,
            title: task.title,
            day: task.day,
            date: taskDate.toISOString().split('T')[0]
          });

        } catch (error) {
          console.error(`Error creating calendar event for task ${task.title}:`, error);
          errors.push({
            taskId: task.id,
            taskTitle: task.title,
            error: error.message
          });
        }
      }


      return {
        success: true,
        createdEvents,
        errors,
        totalTasks: plan.tasks.length,
        successCount: createdEvents.length,
        errorCount: errors.length
      };
    } catch (error) {
      console.error('Error adding weekly plan to calendar:', error);
      throw error;
    }
  }
};

export default weeklyPlanService;
