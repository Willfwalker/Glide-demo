const firebaseService = require('../services/firebaseService');
const { getCurrentSemesterCourses } = require('../../expressjs-backend/utils/semesterFilters');

/**
 * Chatbot Context Utilities
 * Provides utility functions to fetch context data for the chatbot
 */

/**
 * Get upcoming assignments for chatbot context
 * Uses the same logic as the dashboard's "Upcoming Assignments" component
 * @param {string} uid - User ID
 * @param {number} limit - Maximum number of assignments to return (default: 10)
 * @returns {Promise<Array>} Upcoming assignments sorted by due date
 */
async function getUpcomingAssignments(uid, limit = 10) {
  try {
    // Get all user assignments from Firebase (same as dashboard)
    const allAssignments = await firebaseService.getAllUserAssignments(uid);

    // Filter for upcoming assignments (due_at > now)
    const now = new Date();
    const upcomingAssignments = allAssignments.filter(assignment => {
      if (!assignment.due_at) return false;

      try {
        const dueDate = new Date(assignment.due_at);
        return dueDate > now; // Only future assignments
      } catch (e) {
        console.error('Error parsing due date:', assignment.due_at, e);
        return false;
      }
    });

    // Sort by due date (earliest first)
    const sortedAssignments = upcomingAssignments.sort((a, b) => {
      const dateA = new Date(a.due_at);
      const dateB = new Date(b.due_at);
      return dateA - dateB;
    });

    // Limit to specified number
    return sortedAssignments.slice(0, limit);
  } catch (error) {
    console.error('Error fetching upcoming assignments for chatbot:', error);
    throw error;
  }
}

/**
 * Get current courses for chatbot context
 * Uses the same logic as the dashboard's courses display
 * @param {string} uid - User ID
 * @returns {Promise<Array>} Current semester courses
 */
async function getCurrentCourses(uid) {
  try {
    // Get all user courses from Firebase
    const allCourses = await firebaseService.getUserCourses(uid);

    // Filter to current semester courses (same as dashboard)
    const currentSemesterCourses = getCurrentSemesterCourses(allCourses);

    return currentSemesterCourses;
  } catch (error) {
    console.error('Error fetching current courses for chatbot:', error);
    throw error;
  }
}

/**
 * Get complete chatbot context including assignments and courses
 * @param {string} uid - User ID
 * @param {Object} options - Options for context retrieval
 * @param {number} options.assignmentLimit - Max assignments to fetch (default: 10)
 * @returns {Promise<Object>} Context object with assignments and courses
 */
async function getChatbotContext(uid, options = {}) {
  const { assignmentLimit = 10 } = options;

  try {
    console.log(`[ChatbotContext] Fetching context for user: ${uid}`);

    // Fetch assignments and courses in parallel
    const [upcomingAssignments, currentCourses] = await Promise.all([
      getUpcomingAssignments(uid, assignmentLimit),
      getCurrentCourses(uid)
    ]);

    console.log(`[ChatbotContext] Found ${upcomingAssignments.length} upcoming assignments and ${currentCourses.length} current courses`);

    return {
      upcomingAssignments,
      currentCourses,
      metadata: {
        fetchedAt: new Date().toISOString(),
        assignmentCount: upcomingAssignments.length,
        courseCount: currentCourses.length
      }
    };
  } catch (error) {
    console.error('Error fetching chatbot context:', error);
    throw error;
  }
}

/**
 * Format context data as text for AI prompt
 * @param {Object} context - Context object from getChatbotContext
 * @returns {string} Formatted context text
 */
function formatContextForPrompt(context) {
  const { upcomingAssignments, currentCourses } = context;

  let contextText = '';

  // Format courses
  if (currentCourses && currentCourses.length > 0) {
    contextText += 'ENROLLED COURSES:\n';
    currentCourses.forEach(course => {
      const grade = course.enrollments?.[0]?.computed_current_score
        ? `${course.enrollments[0].computed_current_score}%`
        : 'No grade';
      contextText += `- ${course.name} (${course.course_code}) - Current Grade: ${grade}\n`;
    });
    contextText += '\n';
  }

  // Format upcoming assignments
  if (upcomingAssignments && upcomingAssignments.length > 0) {
    contextText += 'UPCOMING ASSIGNMENTS:\n';
    upcomingAssignments.forEach(assignment => {
      const dueDate = new Date(assignment.due_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      const points = assignment.points_possible ? `${assignment.points_possible} pts` : '';
      contextText += `- ${assignment.name} (${assignment.course_name}) - Due: ${dueDate} ${points}\n`;
    });
    contextText += '\n';
  }

  return contextText;
}

/**
 * Get plannable assignments for weekly planning
 * Includes overdue/missing assignments and upcoming assignments within the planning window
 * @param {string} uid - User ID
 * @param {Object} options - Options for filtering
 * @param {number} options.lookbackDays - Days to look back for overdue assignments (default: 14)
 * @param {number} options.lookaheadDays - Days to look ahead for upcoming assignments (default: 21)
 * @returns {Promise<Array>} Plannable assignments sorted by priority and due date
 */
async function getPlannableAssignments(uid, options = {}) {
  try {
    const {
      lookbackDays = 14,  // 2 weeks back for overdue
      lookaheadDays = 21  // 3 weeks ahead for upcoming
    } = options;

    console.log(`[PlannableAssignments] Fetching assignments for user: ${uid}`);
    console.log(`[PlannableAssignments] Window: ${lookbackDays} days back to ${lookaheadDays} days ahead`);

    // Get all user assignments from Firebase (same as dashboard/chatbot)
    const allAssignments = await firebaseService.getAllUserAssignments(uid);

    console.log(`[PlannableAssignments] Total assignments from Firebase: ${allAssignments.length}`);
    console.log(`[PlannableAssignments] Assignment names: ${allAssignments.map(a => a.name).join(', ')}`);

    // Debug: Log each assignment's details
    allAssignments.forEach((a, idx) => {
      console.log(`[PlannableAssignments] Assignment ${idx + 1}:`, {
        name: a.name,
        due_at: a.due_at,
        course_name: a.course_name,
        course_code: a.course_code
      });
    });

    // Calculate time window
    const now = new Date();
    const twoWeeksAgo = new Date(now.getTime() - (lookbackDays * 24 * 60 * 60 * 1000));
    const threeWeeksFromNow = new Date(now.getTime() + (lookaheadDays * 24 * 60 * 60 * 1000));

    console.log(`[PlannableAssignments] Time window: ${twoWeeksAgo.toISOString()} to ${threeWeeksFromNow.toISOString()}`);

    // Filter for assignments within planning window
    const plannableAssignments = allAssignments.filter(assignment => {
      if (!assignment.due_at) {
        console.log(`[PlannableAssignments] Filtering out "${assignment.name}" - no due_at`);
        return false;
      }

      try {
        // Handle both string dates and Firestore Timestamp objects
        let dueDate;
        if (assignment.due_at.toDate && typeof assignment.due_at.toDate === 'function') {
          // Firestore Timestamp
          dueDate = assignment.due_at.toDate();
          console.log(`[PlannableAssignments] Converted Firestore Timestamp for "${assignment.name}": ${dueDate.toISOString()}`);
        } else {
          // String or Date object
          dueDate = new Date(assignment.due_at);
        }

        // Check if date is valid
        if (isNaN(dueDate.getTime())) {
          console.error(`[PlannableAssignments] Invalid date for "${assignment.name}":`, assignment.due_at);
          return false;
        }

        const inRange = dueDate >= twoWeeksAgo && dueDate <= threeWeeksFromNow;

        console.log(`[PlannableAssignments] "${assignment.name}" - due ${dueDate.toISOString()} - In range: ${inRange} (window: ${twoWeeksAgo.toISOString()} to ${threeWeeksFromNow.toISOString()})`);

        return inRange;
      } catch (e) {
        console.error(`[PlannableAssignments] Error parsing due date for "${assignment.name}":`, assignment.due_at, e);
        return false;
      }
    });

    // Sort by due date (earliest first)
    const sortedAssignments = plannableAssignments.sort((a, b) => {
      const dateA = new Date(a.due_at);
      const dateB = new Date(b.due_at);
      return dateA - dateB;
    });

    const overdueCount = sortedAssignments.filter(a => new Date(a.due_at) < now).length;
    console.log(`[PlannableAssignments] Found ${sortedAssignments.length} total assignments (${overdueCount} overdue/past due)`);

    return sortedAssignments;
  } catch (error) {
    console.error('Error fetching plannable assignments:', error);
    throw error;
  }
}

module.exports = {
  getUpcomingAssignments,
  getCurrentCourses,
  getChatbotContext,
  formatContextForPrompt,
  getPlannableAssignments
};
