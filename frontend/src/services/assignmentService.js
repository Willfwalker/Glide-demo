import { getAllAssignmentsData } from './api';
import { cacheService, cacheKeys } from './cacheService';
import { isAssignmentSubmitted } from '../utils/assignmentUtils';

/**
 * Format a Date object to local date string (YYYY-MM-DD)
 */
const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Format a Date object to local datetime string (YYYY-MM-DDTHH:mm:ss)
 */
const formatLocalDateTime = (date) => {
  const dateStr = formatLocalDate(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${dateStr}T${hours}:${minutes}:${seconds}`;
};

/**
 * Service for managing assignments from Firestore
 */
export const assignmentService = {
  /**
   * Get all assignments for a user with caching
   * @param {string} userId - User ID
   * @param {boolean} forceRefresh - Whether to force refresh from Canvas API
   * @returns {Promise<Array>} List of assignments
   */
  async getUserAssignments(userId, forceRefresh = false) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      const cacheKey = cacheKeys.assignments(userId, { forceRefresh });

      // If not forcing refresh, try cache first
      if (!forceRefresh) {
        const cached = cacheService.get(cacheKey);
        if (cached) {
          return cached;
        }
      }

      
      // Use the same API as the assignments page
      const assignmentsResponse = await getAllAssignmentsData(500, forceRefresh);
      const assignments = assignmentsResponse.assignments || [];


      // Filter assignments with due dates for calendar
      const assignmentsWithDueDates = assignments
        .filter(assignment => assignment.due_at)
        .map(assignment => ({
          ...assignment,
          type: 'assignment'
        }));


      // Cache the result for 5 minutes
      cacheService.set(cacheKey, assignmentsWithDueDates, 5 * 60 * 1000);

      return assignmentsWithDueDates;
    } catch (error) {
      console.error('[ASSIGNMENTS] Error fetching user assignments:', error);
      
      // Try to return cached data as fallback if available
      const cacheKey = cacheKeys.assignments(userId, { forceRefresh: false });
      const cached = cacheService.get(cacheKey);
      if (cached) {
        return cached;
      }
      
      throw error;
    }
  },

  /**
   * Subscribe to real-time updates for user assignments with caching
   * @param {string} userId - User ID
   * @param {Function} callback - Callback function to handle updates
   * @returns {Function} Unsubscribe function
   */
  subscribeToUserAssignments(userId, callback) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }


      // Initial load from cache or API
      const loadInitialData = async () => {
        try {
          const assignments = await this.getUserAssignments(userId, false);
          callback(assignments);
        } catch (error) {
          console.error('[ASSIGNMENTS] Error in initial load:', error);
          callback([], { code: error.code, message: error.message });
        }
      };

      // Load initial data immediately
      loadInitialData();

      // POLLING DISABLED TEMPORARILY
      // Set up periodic refresh (every 10 minutes from cache, 30 minutes forced refresh)
      // let refreshCount = 0;
      // const pollAssignments = async () => {
      //   try {
      //     // Every 3rd refresh (30 minutes), force refresh from Canvas API
      //     const forceRefresh = refreshCount % 3 === 2;
      //     refreshCount++;

          
      //     const assignments = await this.getUserAssignments(userId, forceRefresh);
      //     callback(assignments);
      //   } catch (error) {
      //     console.error('[ASSIGNMENTS] Error polling assignments:', error);
      //     callback([], { code: error.code, message: error.message });
      //   }
      // };

      // Poll every 10 minutes for cached data, forced refresh every 30 minutes
      // const intervalId = setInterval(pollAssignments, 10 * 60 * 1000);
      const intervalId = null; // Polling disabled


      // Return unsubscribe function that cleans up cache
      return () => {
        if (intervalId) {
          clearInterval(intervalId);
        }
        // Optionally clear cache when unsubscribing
        cacheService.clear(`assignments_${userId}`);
      };
    } catch (error) {
      console.error('[ASSIGNMENTS] Error setting up assignments subscription:', error);
      throw error;
    }
  },

  /**
   * Force refresh assignments and invalidate cache
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Fresh assignments data
   */
  async refreshAssignments(userId) {
    try {
      
      // Clear cache first
      cacheService.clear(`assignments_${userId}`);
      
      // Fetch fresh data
      const assignments = await this.getUserAssignments(userId, true);
      
      return assignments;
    } catch (error) {
      console.error('[ASSIGNMENTS] Error in force refresh:', error);
      throw error;
    }
  },

  /**
   * Format assignment for calendar display
   * @param {Object} assignment - Assignment object
   * @returns {Object} Formatted calendar event
   */
  formatAssignmentForCalendar(assignment) {
    try {
      // Handle different date formats
      let dueDate;
      if (assignment.due_at) {
        if (typeof assignment.due_at === 'string') {
          dueDate = new Date(assignment.due_at);
        } else if (assignment.due_at.toDate) {
          // Firestore Timestamp
          dueDate = assignment.due_at.toDate();
        } else {
          dueDate = new Date(assignment.due_at);
        }
      }

      // If no due date or invalid due date, don't show on calendar
      // This is correct behavior - assignments without due dates shouldn't appear on calendar
      if (!dueDate || isNaN(dueDate.getTime())) {
        return null;
      }

      // Create a clean title without icons
      const assignmentName = assignment.name || 'Assignment';
      
      // Truncate long assignment names for better display
      const maxTitleLength = 40;
      const truncatedName = assignmentName.length > maxTitleLength 
        ? `${assignmentName.substring(0, maxTitleLength)}...` 
        : assignmentName;
      
      const compactTitle = truncatedName;

      // Determine if assignment is overdue
      const now = new Date();
      const isOverdue = dueDate < now;
      const isDueSoon = dueDate < new Date(now.getTime() + (24 * 60 * 60 * 1000)); // Due within 24 hours
      const isSubmitted = isAssignmentSubmitted(assignment);

      // Color coding based on submission status and urgency
      let backgroundColor, borderColor, textColor, className;
      if (isSubmitted) {
        // Green for submitted assignments regardless of due date
        backgroundColor = '#f0fdf4'; // Very light green background
        borderColor = '#bbf7d0'; // Light green border
        textColor = '#166534'; // Dark green text
        className = 'assignment-event submitted';
      } else if (isOverdue) {
        backgroundColor = '#fef2f2'; // Very light red background
        borderColor = '#fecaca'; // Light red border
        textColor = '#991b1b'; // Dark red text
        className = 'assignment-event overdue';
      } else if (isDueSoon) {
        backgroundColor = '#fff7ed'; // Very light orange background
        borderColor = '#fed7aa'; // Light orange border
        textColor = '#9a3412'; // Dark orange text
        className = 'assignment-event due-soon';
      } else {
        backgroundColor = '#f8fafc'; // Very light gray background
        borderColor = '#e2e8f0'; // Light gray border
        textColor = '#475569'; // Dark gray text
        className = 'assignment-event normal';
      }

      // Check if assignment has a specific due time (not midnight)
      const hasSpecificTime = assignment.due_at.includes('T') &&
                              !assignment.due_at.includes('T00:00:00') &&
                              !assignment.due_at.endsWith('T00:00:00.000Z');

      const isAllDay = !hasSpecificTime;

      // Format dates using local timezone to ensure correct day display
      let startDateTime, endDateTime;
      if (isAllDay) {
        startDateTime = formatLocalDate(dueDate);
        endDateTime = undefined;
      } else {
        startDateTime = formatLocalDateTime(dueDate);
        // Add 30-minute duration for proper display in week/day view
        const endDate = new Date(dueDate.getTime() + 30 * 60 * 1000);
        endDateTime = formatLocalDateTime(endDate);
      }

      return {
        id: `assignment-${assignment.id}`,
        title: compactTitle,
        start: startDateTime,
        end: endDateTime,
        allDay: isAllDay,
        backgroundColor,
        borderColor,
        textColor,
        className,
        extendedProps: {
          type: 'assignment',
          assignmentId: assignment.id,
          courseId: assignment.course_id,
          courseName: assignment.course_name || 'Unknown Course',
          courseCode: assignment.course_code || '',
          description: assignment.description || '',
          points: assignment.points_possible || null,
          submissionTypes: assignment.submission_types || [],
          htmlUrl: assignment.html_url || '',
          dueAt: dueDate,
          hasSpecificTime,
          isAssignment: true,
          isOverdue,
          isDueSoon,
          isSubmitted,
          submission: assignment.submission,
          grade_info: assignment.grade_info
        }
      };
    } catch (error) {
      console.error('Error formatting assignment for calendar:', error);
      return null;
    }
  },

  /**
   * Format multiple assignments for calendar display
   * Creates TWO events for each timed assignment:
   * 1. All-day summary event in the header (for "what's due today" overview)
   * 2. Timed event at the actual due time in the timeline
   * @param {Array} assignments - Array of assignment objects
   * @returns {Array} Array of formatted calendar events
   */
  formatAssignmentsForCalendar(assignments) {
    const events = [];

    for (const assignment of assignments) {
      const baseEvent = this.formatAssignmentForCalendar(assignment);
      if (!baseEvent) continue;

      // Add the due time event for the timeline
      events.push(baseEvent);

      // For timed assignments, also create an all-day summary for the header
      if (baseEvent.extendedProps.hasSpecificTime) {
        events.push({
          ...baseEvent,
          id: `${baseEvent.id}-allday`,
          start: baseEvent.start.split('T')[0],
          end: undefined,
          allDay: true,
          className: `${baseEvent.className} allday-summary`
        });
      }
    }

    return events;
  }
};
