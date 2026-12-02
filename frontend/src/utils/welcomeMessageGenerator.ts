/**
 * Welcome Message Generator
 * Generates personalized welcome messages based on user's upcoming assignments
 */

import { isToday, isTomorrow, getDaysUntilDue, sortByDueDate } from './dateUtils';
import { shouldCountAsSubmitted } from './assignmentUtils';

export interface Assignment {
  id: string | number;
  name: string;
  due_at: string | null;
  course_name?: string;
  points_possible?: number;
  submission?: {
    submitted_at?: string | null;
    workflow_state?: string;
    score?: number;
  };
  grade_info?: {
    submitted_at?: string | null;
    score?: number;
  };
}

/**
 * Filter assignments to get only unsubmitted ones with due dates
 */
function getUnsubmittedAssignments(assignments: Assignment[]): Assignment[] {
  return assignments.filter(assignment => {
    return assignment.due_at && !shouldCountAsSubmitted(assignment);
  });
}

/**
 * Get assignments due today
 */
function getAssignmentsDueToday(assignments: Assignment[], timezone?: string): Assignment[] {
  return assignments.filter(assignment => {
    if (!assignment.due_at) return false;
    return isToday(assignment.due_at, timezone);
  });
}

/**
 * Get assignments due this week (next 7 days, excluding today)
 */
function getAssignmentsDueThisWeek(assignments: Assignment[], timezone?: string): Assignment[] {
  return assignments.filter(assignment => {
    if (!assignment.due_at) return false;
    const daysUntil = getDaysUntilDue(assignment.due_at, timezone);
    return daysUntil !== null && daysUntil > 0 && daysUntil <= 7;
  });
}

/**
 * Get the next upcoming assignment (earliest due date)
 */
function getNextUpcomingAssignment(assignments: Assignment[]): Assignment | null {
  if (assignments.length === 0) return null;
  const sorted = sortByDueDate(assignments);
  return sorted[0] || null;
}

/**
 * Format an assignment for display in the welcome message
 */
function formatAssignmentForMessage(assignment: Assignment, timezone?: string): string {
  const daysUntil = getDaysUntilDue(assignment.due_at, timezone);
  const courseName = assignment.course_name || 'your course';
  const points = assignment.points_possible ? ` (${assignment.points_possible} points)` : '';

  let timeInfo = '';
  if (assignment.due_at) {
    if (isToday(assignment.due_at, timezone)) {
      timeInfo = 'due today';
    } else if (isTomorrow(assignment.due_at, timezone)) {
      timeInfo = 'due tomorrow';
    } else if (daysUntil !== null && daysUntil > 0) {
      timeInfo = `due in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`;
    }
  }

  return `**${assignment.name}** from ${courseName}${points}${timeInfo ? ` (${timeInfo})` : ''}`;
}

/**
 * Generate a personalized welcome message based on upcoming assignments
 */
export function generateWelcomeMessage(assignments: Assignment[], timezone?: string): string {
  // Filter to only unsubmitted assignments with due dates
  const unsubmittedAssignments = getUnsubmittedAssignments(assignments);

  // Get assignments due today
  const assignmentsDueToday = getAssignmentsDueToday(unsubmittedAssignments, timezone);

  // Get assignments due this week
  const assignmentsDueThisWeek = getAssignmentsDueThisWeek(unsubmittedAssignments, timezone);

  // Get the next upcoming assignment
  const nextAssignment = getNextUpcomingAssignment(unsubmittedAssignments);

  let greeting = "Hey there! I'm your Learning Assistant. ";
  let recommendation = "";
  let generalInfo = "";

  // SCENARIO 1: Multiple assignments due today (high urgency)
  if (assignmentsDueToday.length >= 3) {
    greeting += `I see you have **${assignmentsDueToday.length} assignments due today** - that's quite a workload! `;

    // Sort by points to prioritize high-value assignments
    const sortedByPriority = [...assignmentsDueToday].sort((a, b) => {
      const pointsA = a.points_possible || 0;
      const pointsB = b.points_possible || 0;
      return pointsB - pointsA;
    });

    const top3 = sortedByPriority.slice(0, 3);
    recommendation = "I'd recommend tackling them in this order:\n\n";
    top3.forEach((assignment, index) => {
      recommendation += `${index + 1}. ${formatAssignmentForMessage(assignment, timezone)}\n`;
    });

    recommendation += "\nLet's focus on getting these done efficiently. Would you like help with any of them?";
  }
  // SCENARIO 2: 1-2 assignments due today (moderate urgency)
  else if (assignmentsDueToday.length > 0) {
    greeting += `I see you have **${assignmentsDueToday.length} assignment${assignmentsDueToday.length > 1 ? 's' : ''} due today**. `;

    recommendation = "Here's what needs your attention:\n\n";
    assignmentsDueToday.forEach((assignment) => {
      recommendation += `• ${formatAssignmentForMessage(assignment, timezone)}\n`;
    });

    if (assignmentsDueThisWeek.length > 0) {
      recommendation += `\nYou also have **${assignmentsDueThisWeek.length} assignment${assignmentsDueThisWeek.length > 1 ? 's' : ''} coming up this week**. `;
      recommendation += "Once you finish today's work, we can plan ahead for those!";
    } else {
      recommendation += "\nLet me know if you'd like help getting started!";
    }
  }
  // SCENARIO 3: No assignments due today, but some due this week
  else if (assignmentsDueThisWeek.length > 0) {
    greeting += `Great news - you have no assignments due today! `;

    const nextAssignmentThisWeek = getNextUpcomingAssignment(assignmentsDueThisWeek);

    if (assignmentsDueThisWeek.length >= 3) {
      recommendation = `However, you have **${assignmentsDueThisWeek.length} assignments coming up this week**. `;
      recommendation += "I'd recommend getting ahead by starting on:\n\n";
      recommendation += `• ${formatAssignmentForMessage(nextAssignmentThisWeek!, timezone)}\n`;
      recommendation += "\nStaying ahead of your deadlines will reduce stress later!";
    } else {
      recommendation = `You have ${assignmentsDueThisWeek.length} assignment${assignmentsDueThisWeek.length > 1 ? 's' : ''} coming up this week:\n\n`;
      assignmentsDueThisWeek.slice(0, 3).forEach((assignment) => {
        recommendation += `• ${formatAssignmentForMessage(assignment, timezone)}\n`;
      });
      recommendation += "\nThis is a great time to get ahead! Would you like help with any of these?";
    }
  }
  // SCENARIO 4: No assignments due soon, but there are future assignments
  else if (nextAssignment) {
    greeting += `You're in great shape - no assignments due in the next week! `;

    const daysUntil = getDaysUntilDue(nextAssignment.due_at, timezone);

    if (daysUntil !== null && daysUntil > 7) {
      recommendation = `Your next assignment is:\n\n`;
      recommendation += `• ${formatAssignmentForMessage(nextAssignment, timezone)}\n`;
      recommendation += "\nYou have plenty of time, but it never hurts to start early. Want to explore the material together?";
    }
  }
  // SCENARIO 5: No upcoming assignments at all
  else {
    greeting += `You're all caught up - no upcoming assignments on your radar! `;
    recommendation = "This is the perfect time to:\n\n";
    recommendation += "• Review previous material and reinforce your understanding\n";
    recommendation += "• Get ahead on readings or course content\n";
    recommendation += "• Practice challenging concepts you've encountered\n";
    recommendation += "\nWhat would you like to work on today?";
  }

  // Add general capabilities information
  generalInfo = "\n\n**I can help you with:**\n";
  generalInfo += "• Understanding difficult concepts\n";
  generalInfo += "• Breaking down complex problems into manageable steps\n";
  generalInfo += "• Study strategies and time management\n";
  generalInfo += "• Reviewing course material\n";
  generalInfo += "• Analyzing images, diagrams, and screenshots";

  return greeting + recommendation + generalInfo;
}
