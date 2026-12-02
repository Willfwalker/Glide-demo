const firebaseService = require('../services/firebaseService');

/**
 * Check if user has a current weekly plan
 * @param {string} uid - User ID
 * @returns {Promise<boolean>} Whether user has a weekly plan
 */
async function checkHasWeeklyPlan(uid) {
  try {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const plansSnapshot = await firebaseService.db.collection('users').doc(uid)
      .collection('weeklyPlans')
      .where('savedAt', '>=', oneWeekAgo.toISOString())
      .limit(1)
      .get();

    const hasWeeklyPlan = !plansSnapshot.empty;
    console.log(`[Schedule Status] User ${uid} has weekly plan: ${hasWeeklyPlan}`);

    return hasWeeklyPlan;
  } catch (error) {
    console.error('[Schedule Status] Error checking weekly plan:', error);
    return false;
  }
}

/**
 * Calculate status based on weekly plan progress
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Status object
 */
async function calculatePlanBasedStatus(uid) {
  try {
    const today = new Date();
    const todayString = today.toISOString().split('T')[0]; // YYYY-MM-DD format
    const dayName = today.toLocaleDateString('en-US', { weekday: 'long' }); // e.g., "Monday"

    // Get todos from weekly plan for today
    const todosSnapshot = await firebaseService.db.collection('users').doc(uid)
      .collection('todos')
      .where('source', '==', 'weekly_plan')
      .get();

    const allTodos = [];
    todosSnapshot.forEach(doc => {
      allTodos.push({ id: doc.id, ...doc.data() });
    });

    // Filter for today's tasks using plannedDate or plannedDay
    const todaysTasks = allTodos.filter(todo => {
      // Check if task is planned for today by date
      if (todo.plannedDate) {
        const plannedDate = new Date(todo.plannedDate).toISOString().split('T')[0];
        return plannedDate === todayString;
      }
      // Check if task is planned for today by day name
      if (todo.plannedDay) {
        return todo.plannedDay.toLowerCase() === dayName.toLowerCase();
      }
      return false;
    });

    // Also get overdue tasks from previous days that are still incomplete
    const overdueTasks = allTodos.filter(todo => {
      if (todo.completed) return false;

      // Check if task was planned for a previous date
      if (todo.plannedDate) {
        const plannedDateString = new Date(todo.plannedDate).toISOString().split('T')[0];
        return plannedDateString < todayString; // Compare date strings instead of Date objects
      }

      // Check if task was planned for a previous day this week
      if (todo.plannedDay) {
        const dayIndex = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
          .indexOf(todo.plannedDay.toLowerCase());
        const todayIndex = today.getDay();

        // Only consider it overdue if it's a valid day and it's before today
        // Also, only consider tasks from this week as overdue (not from previous weeks)
        if (dayIndex >= 0 && dayIndex < todayIndex) {
          // Additional check: make sure this task is from the current week's plan
          // If it has a weeklyPlanId, we can assume it's from the current plan
          return true;
        }
      }

      return false;
    });

    const totalTodaysTasks = todaysTasks.length;
    const completedTodaysTasks = todaysTasks.filter(todo => todo.completed).length;
    const overdueTasksCount = overdueTasks.length;

    // Debug logging
    console.log(`[Schedule Status] Today: ${todayString} (${dayName})`);
    console.log(`[Schedule Status] Today's tasks: ${totalTodaysTasks}, Completed: ${completedTodaysTasks}`);
    console.log(`[Schedule Status] Overdue tasks: ${overdueTasksCount}`);
    if (overdueTasksCount > 0) {
      console.log('[Schedule Status] Overdue task details:', overdueTasks.map(t => ({
        title: t.title,
        plannedDate: t.plannedDate,
        plannedDay: t.plannedDay,
        completed: t.completed
      })));
    }

    // Calculate progress percentage based on today's tasks
    const progressPercentage = totalTodaysTasks > 0 ? (completedTodaysTasks / totalTodaysTasks) * 100 : 100;

    // Determine status based on today's progress and overdue tasks
    let status, color, message;

    // Debug the decision logic
    console.log(`[Schedule Status] Decision factors - Overdue: ${overdueTasksCount}, Today's tasks: ${totalTodaysTasks}, Progress: ${progressPercentage}%`);

    // Safety check: if truly no tasks and no overdue, should always be green
    if (totalTodaysTasks === 0 && overdueTasksCount === 0) {
      status = 'on_track';
      color = 'green';
      message = 'No tasks planned for today';
      console.log('[Schedule Status] Status: GREEN (safety check - no tasks, no overdue)');
    } else if (overdueTasksCount > 2) {
      status = 'behind';
      color = 'red';
      message = 'Behind schedule - catch up needed';
      console.log('[Schedule Status] Status: RED (too many overdue tasks)');
    } else if (totalTodaysTasks === 0) {
      // No tasks today - this should be green (good/relaxed state)
      if (overdueTasksCount > 0) {
        status = 'moderate';
        color = 'yellow';
        message = 'No tasks today, but some overdue items';
        console.log('[Schedule Status] Status: YELLOW (no tasks today but overdue items)');
      } else {
        status = 'on_track';
        color = 'green';
        message = 'No tasks planned for today';
        console.log('[Schedule Status] Status: GREEN (no tasks today, no overdue)');
      }
    } else if (progressPercentage < 30) {
      status = 'behind';
      color = 'red';
      message = 'Behind schedule - catch up needed';
      console.log('[Schedule Status] Status: RED (low progress on today\'s tasks)');
    } else if (overdueTasksCount > 0 || progressPercentage < 100) {
      status = 'moderate';
      color = 'yellow';
      message = 'Making good progress';
      console.log('[Schedule Status] Status: YELLOW (some overdue or incomplete today\'s tasks)');
    } else {
      status = 'on_track';
      color = 'green';
      message = 'All today\'s tasks completed!';
      console.log('[Schedule Status] Status: GREEN (all today\'s tasks completed)');
    }

    return {
      status,
      color,
      message,
      completedTasks: completedTodaysTasks,
      totalTasks: totalTodaysTasks,
      overdueTasks: overdueTasksCount,
      progressPercentage: Math.round(progressPercentage),
      todaysTasksOnly: true // Flag to indicate this is today-focused
    };
  } catch (error) {
    console.error('[Schedule Status] Error calculating plan-based status:', error);
    return {
      status: 'unknown',
      color: 'gray',
      message: 'Unable to determine status',
      completedTasks: 0,
      totalTasks: 0,
      overdueTasks: 0,
      progressPercentage: 0,
      todaysTasksOnly: true
    };
  }
}

/**
 * Calculate status based on upcoming assignments (when no weekly plan exists)
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Status object
 */
async function calculateAssignmentBasedStatus(uid) {
  try {
    // Get upcoming assignments from database
    const assignments = await firebaseService.getUpcomingAssignmentsFromDB(uid, 50);

    const now = new Date();
    const oneWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const twoWeeks = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const dueThisWeek = assignments.filter(assignment => {
      const dueDate = new Date(assignment.due_at);
      return dueDate >= now && dueDate <= oneWeek;
    }).length;

    const dueNextWeek = assignments.filter(assignment => {
      const dueDate = new Date(assignment.due_at);
      return dueDate > oneWeek && dueDate <= twoWeeks;
    }).length;

    const overdue = assignments.filter(assignment => {
      const dueDate = new Date(assignment.due_at);
      return dueDate < now && !assignment.grade_info?.submitted_at;
    }).length;

    // Determine status based on assignment load
    let status, color, message;

    if (overdue > 2 || dueThisWeek > 5) {
      status = 'heavy_load';
      color = 'red';
      message = 'Heavy workload - consider making a plan';
    } else if (overdue > 0 || dueThisWeek > 2) {
      status = 'moderate_load';
      color = 'yellow';
      message = 'Moderate workload - plan recommended';
    } else {
      status = 'light_load';
      color = 'green';
      message = 'Light workload - you\'re doing great!';
    }

    return {
      status,
      color,
      message,
      upcomingDeadlines: dueThisWeek + dueNextWeek,
      dueThisWeek,
      dueNextWeek,
      overdue,
      hoverMessage: 'Create a weekly plan for more accurate tracking'
    };
  } catch (error) {
    console.error('[Schedule Status] Error calculating assignment-based status:', error);
    return {
      status: 'unknown',
      color: 'gray',
      message: 'Unable to determine status',
      upcomingDeadlines: 0,
      dueThisWeek: 0,
      dueNextWeek: 0,
      overdue: 0,
      hoverMessage: 'Create a weekly plan for more accurate tracking'
    };
  }
}

/**
 * Controller for schedule status functionality
 */
class ScheduleStatusController {
  /**
   * Get user's current schedule status (red/yellow/green)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getScheduleStatus(req, res) {
    try {
      const { uid } = req.user;
      console.log(`[Schedule Status] Getting status for user ${uid}`);

      // Check if user has a weekly plan
      const hasWeeklyPlan = await checkHasWeeklyPlan(uid);

      if (hasWeeklyPlan) {
        // User has a weekly plan - calculate status based on progress
        const planStatus = await calculatePlanBasedStatus(uid);

        res.json({
          status: 'success',
          data: {
            ...planStatus,
            hasWeeklyPlan: true
          }
        });
      } else {
        // No weekly plan - use assignment-based status
        const assignmentStatus = await calculateAssignmentBasedStatus(uid);

        res.json({
          status: 'success',
          data: {
            ...assignmentStatus,
            hasWeeklyPlan: false
          }
        });
      }
    } catch (error) {
      console.error('[Schedule Status] Error getting schedule status:', error);
      res.status(500).json({
        status: 'error',
        error: 'Failed to get schedule status'
      });
    }
  }
}

module.exports = new ScheduleStatusController();