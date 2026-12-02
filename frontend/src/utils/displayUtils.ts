/**
 * Shared display utilities for dashboard components
 */

import type { Course, FavoriteCourse } from '@/types/dashboard';

/**
 * Get course display name with fallback chain:
 * 1. Custom display name from favorites
 * 2. Course name from courses array
 * 3. Fallback properties (course_name, course_code, context_name)
 * 4. Default fallback string
 */
export function getCourseDisplayName(
  courseId: number | undefined,
  courses: Course[],
  favoriteCourses: FavoriteCourse[],
  fallback: { course_name?: string; course_code?: string; context_name?: string } = {}
): string {
  // Check for custom display name in favorites
  if (courseId && favoriteCourses.length > 0) {
    const favorite = favoriteCourses.find(fav => fav.id === courseId);
    if (favorite?.displayName) {
      return favorite.displayName;
    }
  }

  // Try to find the course in the courses array
  if (courseId && courses.length > 0) {
    const course = courses.find(c => c.id === courseId);
    if (course) {
      return course.name || course.course_code;
    }
  }

  // Use fallback properties
  return fallback.course_name || fallback.course_code || fallback.context_name || 'Unknown Course';
}

/**
 * Strip HTML tags and decode HTML entities
 */
export function stripHtml(html: string): string {
  if (!html) return '';

  // Create a temporary element to decode HTML entities
  const tmp = document.createElement('div');
  tmp.innerHTML = html;

  // Get text content which strips HTML tags
  const text = tmp.textContent || tmp.innerText || '';

  // Clean up extra whitespace
  return text.trim().replace(/\s+/g, ' ');
}

/**
 * Format a date string as a relative date for display
 * Returns: time (today), "Yesterday", weekday (within 7 days), or "Mon 5" format
 */
export function formatRelativeDate(dateString: string | undefined): string {
  if (!dateString) return '';

  try {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = today.getTime() - date.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    // Today - show time
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }

    // Yesterday
    if (diffDays === 1) {
      return 'Yesterday';
    }

    // Within a week - show day name
    if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }

    // Older - show month and day
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}
