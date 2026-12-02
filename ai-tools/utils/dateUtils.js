/**
 * Date utility functions for consistent date handling across the application
 */

/**
 * Ensure day name matches the provided date
 * @param {string} day - Day name (Monday, Tuesday, etc.)
 * @param {string} date - Date in YYYY-MM-DD format
 * @returns {Object} Consistent day and date
 */
function ensureDayDateConsistency(day, date) {
  if (!date) {
    // If no date provided, calculate from day
    const today = new Date();
    const targetDate = getNextDateForDay(day, today);
    return {
      day,
      date: targetDate.toISOString().split('T')[0]
    };
  }

  if (!day) {
    // If no day provided, calculate from date
    const dateObj = new Date(date + 'T00:00:00.000Z'); // Ensure UTC to avoid timezone issues
    const calculatedDay = dateObj.toLocaleDateString('en-US', { 
      weekday: 'long',
      timeZone: 'UTC'
    });
    return {
      day: calculatedDay,
      date
    };
  }

  // Both provided - verify consistency
  const dateObj = new Date(date + 'T00:00:00.000Z');
  const actualDay = dateObj.toLocaleDateString('en-US', { 
    weekday: 'long',
    timeZone: 'UTC'
  });

  if (actualDay !== day) {
    console.warn(`Day/date mismatch detected: ${day} vs ${actualDay} for ${date}. Using date as source of truth.`);
    return {
      day: actualDay,
      date
    };
  }

  return { day, date };
}

/**
 * Get the next occurrence of a specific day of the week
 * @param {string} targetDay - Target day name (Monday, Tuesday, etc.)
 * @param {Date} fromDate - Starting date (defaults to today)
 * @returns {Date} Next occurrence of the target day
 */
function getNextDateForDay(targetDay, fromDate = new Date()) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const targetDayIndex = days.indexOf(targetDay);
  
  if (targetDayIndex === -1) {
    throw new Error(`Invalid day name: ${targetDay}`);
  }

  const currentDayIndex = fromDate.getDay();
  let daysUntilTarget = targetDayIndex - currentDayIndex;
  
  // If the target day is today or in the past this week, get next week's occurrence
  if (daysUntilTarget <= 0) {
    daysUntilTarget += 7;
  }

  const targetDate = new Date(fromDate);
  targetDate.setDate(fromDate.getDate() + daysUntilTarget);
  
  return targetDate;
}

/**
 * Format a date for consistent display
 * @param {string|Date} date - Date to format
 * @param {Object} options - Formatting options
 * @returns {string} Formatted date string
 */
function formatDateForDisplay(date, options = {}) {
  const { 
    includeDay = true, 
    includeTime = false,
    timeZone = 'UTC'
  } = options;

  const dateObj = date instanceof Date ? date : new Date(date);
  
  const formatOptions = {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  };

  if (includeDay) {
    formatOptions.weekday = 'short';
  }

  if (includeTime) {
    formatOptions.hour = '2-digit';
    formatOptions.minute = '2-digit';
  }

  return dateObj.toLocaleDateString('en-US', formatOptions);
}

/**
 * Create a Date object from date string without timezone conversion issues
 * @param {string} dateStr - Date string in YYYY-MM-DD format
 * @returns {Date} Date object in UTC
 */
function createUTCDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Convert task data for Firebase with consistent date handling
 * @param {Object} task - Task object from AI response
 * @returns {Object} Task object with consistent date/day fields
 */
function prepareTaskForSaving(task) {
  // Ensure date/day consistency
  const { day, date } = ensureDayDateConsistency(task.day, task.date);
  
  // Create a proper date object for dueDate field (if needed)
  let dueDate = null;
  if (date) {
    // Create date at start of day in UTC to avoid timezone shifts
    const utcDate = createUTCDate(date);
    dueDate = utcDate.toISOString();
  }

  return {
    ...task,
    day,
    date,
    plannedDay: day,
    plannedDate: date,
    dueDate // For compatibility with existing todo structure
  };
}

/**
 * Validate that a date string is in the correct format
 * @param {string} dateStr - Date string to validate
 * @returns {boolean} True if valid YYYY-MM-DD format
 */
function isValidDateFormat(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) return false;
  
  // Verify it's a valid date
  const date = new Date(dateStr + 'T00:00:00.000Z');
  return !isNaN(date.getTime());
}

/**
 * Get today's date in YYYY-MM-DD format
 * @returns {string} Today's date
 */
function getTodayString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

module.exports = {
  ensureDayDateConsistency,
  getNextDateForDay,
  formatDateForDisplay,
  createUTCDate,
  prepareTaskForSaving,
  isValidDateFormat,
  getTodayString
};
