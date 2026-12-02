/**
 * Date utility functions for timezone-aware date handling
 */

import { DisplaySettings } from '@/context/UserSettingsContext';

/**
 * Get the user's timezone - either from settings or browser
 */
export function getUserTimezone(settings?: DisplaySettings): string {
  // If user has selected automatic detection or no settings provided
  if (!settings || settings.timezone === 'auto') {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  
  // Map settings to IANA timezone identifiers
  const timezoneMap: Record<string, string> = {
    'ET': 'America/New_York',
    'CT': 'America/Chicago',
    'MT': 'America/Denver',
    'PT': 'America/Los_Angeles'
  };
  
  return timezoneMap[settings.timezone] || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Convert a UTC date string to a Date object in the user's timezone
 */
export function getLocalDate(dateString: string | null): Date | null {
  if (!dateString) return null;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return null;
  
  return date;
}

/**
 * Get the start of today in the user's timezone
 */
export function getStartOfToday(timezone?: string): Date {
  const now = new Date();
  const userTimezone = timezone || getUserTimezone();
  
  // Get the current date in the user's timezone
  const dateInTz = now.toLocaleDateString('en-US', { 
    timeZone: userTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [month, day, year] = dateInTz.split('/');
  
  // Create date at midnight in local time
  // This correctly represents midnight in the browser's local timezone
  const midnightLocal = new Date(Number(year), Number(month) - 1, Number(day), 0, 0, 0, 0);
  
  return midnightLocal;
}

/**
 * Get the end of today in the user's timezone
 */
export function getEndOfToday(timezone?: string): Date {
  const startOfToday = getStartOfToday(timezone);
  const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000 - 1);
  return endOfToday;
}


/**
 * Check if a date is today in the user's timezone
 */
export function isToday(dateString: string | null, timezone?: string): boolean {
  if (!dateString) return false;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return false;
  
  const userTimezone = timezone || getUserTimezone();
  const startOfToday = getStartOfToday(userTimezone);
  const endOfToday = getEndOfToday(userTimezone);
  
  return date >= startOfToday && date <= endOfToday;
}

/**
 * Check if a date is tomorrow in the user's timezone
 */
export function isTomorrow(dateString: string | null, timezone?: string): boolean {
  if (!dateString) return false;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return false;
  
  const userTimezone = timezone || getUserTimezone();
  const startOfTomorrow = new Date(getStartOfToday(userTimezone).getTime() + 24 * 60 * 60 * 1000);
  const endOfTomorrow = new Date(startOfTomorrow.getTime() + 24 * 60 * 60 * 1000 - 1);
  
  return date >= startOfTomorrow && date <= endOfTomorrow;
}

/**
 * Check if a date is in the past (before today) in the user's timezone
 */
export function isPastDue(dateString: string | null, timezone?: string): boolean {
  if (!dateString) return false;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return false;
  
  const userTimezone = timezone || getUserTimezone();
  const startOfToday = getStartOfToday(userTimezone);
  
  return date < startOfToday;
}

/**
 * Get the number of days until a due date in the user's timezone
 */
export function getDaysUntilDue(dateString: string | null, timezone?: string): number | null {
  if (!dateString) return null;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return null;
  
  const userTimezone = timezone || getUserTimezone();
  const startOfToday = getStartOfToday(userTimezone);
  const startOfDueDate = getStartOfDay(date, userTimezone);
  
  const diffMs = startOfDueDate.getTime() - startOfToday.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Get the start of a specific day in the user's timezone
 */
function getStartOfDay(date: Date, timezone?: string): Date {
  const userTimezone = timezone || getUserTimezone();
  
  // Get the date in the user's timezone
  const dateInTz = date.toLocaleDateString('en-US', { 
    timeZone: userTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [month, day, year] = dateInTz.split('/');
  
  // Create date at midnight in local time
  const midnightLocal = new Date(Number(year), Number(month) - 1, Number(day), 0, 0, 0, 0);
  
  return midnightLocal;
}

/**
 * Format a date for display in the user's timezone
 */
export function formatDateForDisplay(
  dateString: string | null,
  options?: {
    timezone?: string;
    format?: 'short' | 'long' | 'full';
    includeTime?: boolean;
  }
): string {
  if (!dateString) return 'No date';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';
  
  const userTimezone = options?.timezone || getUserTimezone();
  const format = options?.format || 'short';
  const includeTime = options?.includeTime || false;
  
  // Check for relative dates first
  if (isToday(dateString, userTimezone)) {
    if (includeTime) {
      return `Today at ${formatTime(dateString, userTimezone)}`;
    }
    return 'Due Today';
  }
  
  if (isTomorrow(dateString, userTimezone)) {
    if (includeTime) {
      return `Tomorrow at ${formatTime(dateString, userTimezone)}`;
    }
    return 'Due Tomorrow';
  }
  
  const daysUntil = getDaysUntilDue(dateString, userTimezone);
  if (daysUntil !== null) {
    if (daysUntil < 0) {
      return `Overdue by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) !== 1 ? 's' : ''}`;
    } else if (daysUntil <= 7) {
      return `Due in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`;
    }
  }
  
  // Format based on requested format
  let dateOptions: Intl.DateTimeFormatOptions = {
    timeZone: userTimezone
  };
  
  switch (format) {
    case 'short':
      dateOptions = {
        ...dateOptions,
        month: 'short',
        day: 'numeric'
      };
      break;
    case 'long':
      dateOptions = {
        ...dateOptions,
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      };
      break;
    case 'full':
      dateOptions = {
        ...dateOptions,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      };
      break;
  }
  
  if (includeTime) {
    dateOptions = {
      ...dateOptions,
      hour: 'numeric',
      minute: '2-digit'
    };
  }
  
  return date.toLocaleString('en-US', dateOptions);
}

/**
 * Format time only in the user's timezone
 */
export function formatTime(dateString: string | null, timezone?: string): string {
  if (!dateString) return '';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  
  const userTimezone = timezone || getUserTimezone();
  
  return date.toLocaleTimeString('en-US', {
    timeZone: userTimezone,
    hour: 'numeric',
    minute: '2-digit'
  });
}

/**
 * Format an assignment due date with time for planning views.
 */
export function formatAssignmentDueDateTime(
  dateString: string | null,
  options?: {
    timezone?: string;
    includeWeekday?: boolean;
  }
): string {
  if (!dateString) return 'No due date';

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid due date';

  const userTimezone = options?.timezone || getUserTimezone();
  const includeWeekday = options?.includeWeekday ?? false;

  const datePart = date.toLocaleDateString('en-US', {
    timeZone: userTimezone,
    month: 'short',
    day: 'numeric',
    ...(includeWeekday ? { weekday: 'short' as const } : {})
  });

  const timePart = formatTime(dateString, userTimezone);

  return `${datePart} at ${timePart}`;
}

/**
 * Check if a date is within the next N days in the user's timezone
 */
export function isWithinDays(dateString: string | null, days: number, timezone?: string): boolean {
  const daysUntil = getDaysUntilDue(dateString, timezone);
  if (daysUntil === null) return false;
  
  return daysUntil >= 0 && daysUntil <= days;
}

/**
 * Sort assignments by due date (earliest first)
 */
export function sortByDueDate<T extends { due_at: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (!a.due_at) return 1;
    if (!b.due_at) return -1;

    const dateA = new Date(a.due_at).getTime();
    const dateB = new Date(b.due_at).getTime();

    return dateA - dateB;
  });
}

/**
 * Create a timezone-aware ISO datetime string from date and time components
 * This ensures the datetime is interpreted in the user's local timezone
 *
 * @param dateStr - Date string in YYYY-MM-DD format
 * @param timeStr - Time string in HH:MM format
 * @returns ISO datetime string with timezone offset (e.g., "2025-01-20T09:00:00-05:00")
 */
export function createLocalDateTimeString(dateStr: string, timeStr: string): string {
  // Create a date object from the date and time strings
  // This interprets the datetime in the browser's local timezone
  const dateTime = new Date(`${dateStr}T${timeStr}`);

  // Get the timezone offset in minutes
  const tzOffset = -dateTime.getTimezoneOffset();

  // Calculate hours and minutes for the offset
  const tzHours = Math.floor(Math.abs(tzOffset) / 60);
  const tzMinutes = Math.abs(tzOffset) % 60;
  const tzSign = tzOffset >= 0 ? '+' : '-';

  // Format the timezone offset as +/-HH:MM
  const tzString = `${tzSign}${String(tzHours).padStart(2, '0')}:${String(tzMinutes).padStart(2, '0')}`;

  // Get the date/time components
  const year = dateTime.getFullYear();
  const month = String(dateTime.getMonth() + 1).padStart(2, '0');
  const day = String(dateTime.getDate()).padStart(2, '0');
  const hours = String(dateTime.getHours()).padStart(2, '0');
  const minutes = String(dateTime.getMinutes()).padStart(2, '0');
  const seconds = String(dateTime.getSeconds()).padStart(2, '0');

  // Return the full ISO string with timezone
  const result = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tzString}`;

  // Debug logging

  return result;
}
