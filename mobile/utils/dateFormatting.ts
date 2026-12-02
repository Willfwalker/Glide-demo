/**
 * Date formatting utility functions for the mobile app
 */

/**
 * Get the difference in days between a date and now
 * Positive = future, Negative = past
 */
export function getDaysDifference(date: Date): number {
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Get the difference in days since a date (for past dates)
 */
export function getDaysSince(date: Date): number {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Check if a date is today
 */
export function isToday(date: Date): boolean {
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

/**
 * Format a due date for assignments
 * Returns text like "Due Dec 5", "Due Jan 15"
 */
export function formatDueDate(dueAt: string | null): string {
  if (!dueAt) return "No due date";

  const due = new Date(dueAt);
  return `Due ${due.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}`;
}

/**
 * Format a posted date for announcements
 * Returns relative text like "Today 2:30 PM", "Yesterday", "Mon", "Dec 5"
 */
export function formatPostedDate(postedAt: string): string {
  if (!postedAt) return "";

  const posted = new Date(postedAt);
  const diffDays = getDaysSince(posted);

  // Today - show time
  if (isToday(posted)) {
    return posted.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  // Yesterday
  if (diffDays === 1) return "Yesterday";

  // Within a week - show day name
  if (diffDays < 7) {
    return posted.toLocaleDateString([], { weekday: "short" });
  }

  // Otherwise show date
  return posted.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Format a full date with time for detailed views
 */
export function formatFullDate(dateString: string): string {
  if (!dateString) return "";

  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type DueStatus = "overdue" | "urgent" | "upcoming" | "normal";

/**
 * Get the status color for a due date
 */
export function getDueStatus(dueAt: string | null): DueStatus {
  if (!dueAt) return "normal";

  const due = new Date(dueAt);
  const diffDays = getDaysDifference(due);

  if (diffDays < 0) return "overdue";
  if (diffDays <= 1) return "urgent";
  if (diffDays <= 3) return "upcoming";
  return "normal";
}

/**
 * Get the color hex for a due date status
 */
export function getDueStatusColor(dueAt: string | null): string {
  if (!dueAt) return "#94A3B8"; // gray - no due date

  const due = new Date(dueAt);
  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "#EF4444"; // red - overdue
  if (diffDays <= 2) return "#F59E0B"; // amber - due soon
  return "#10B981"; // green - plenty of time
}
