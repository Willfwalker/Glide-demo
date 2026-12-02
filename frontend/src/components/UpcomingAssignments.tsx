'use client';

import React, { useState } from 'react';
import { FileIcon, CheckCircle, MessageSquare, BookOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { isDiscussionAssignment, getDiscussionRoute } from '@/utils/discussionUtils';
import { useUserSettings } from '@/context/UserSettingsContext';
import { getUserTimezone, formatDateForDisplay, isWithinDays, sortByDueDate, isToday, isTomorrow, getDaysUntilDue } from '@/utils/dateUtils';
import { isAssignmentSubmitted } from '@/utils/assignmentUtils';
import { getCurrentSemesterCourses } from '@/utils/courseFilters';

// Define the assignment interface
interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  points_possible?: number | null;
  html_url?: string;
  course_name?: string;
  course_code?: string;
  course_id?: number;
  submission_types?: string[];
  is_quiz_assignment?: boolean;
  quiz_id?: number;
  discussion_topic?: {
    id: number;
    title?: string;
  } | number | null;
  submission?: {
    submitted_at?: string;
    score?: number;
    grade?: string;
    late?: boolean;
    missing?: boolean;
  };
  // External tool (LTI) assignment properties
  is_external_tool?: boolean;
  external_tool_url?: string | null;
  external_tool_tag_attributes?: {
    url?: string;
    new_tab?: boolean;
    resource_link_id?: string;
  } | null;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
}

interface FavoriteCourse {
  id: number;
  color?: string;
  displayName?: string;
}

interface UpcomingAssignmentsProps {
  assignments: Assignment[];
  loading: boolean;
  disableSkeleton?: boolean;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
}

type ViewMode = 'upcoming' | 'missing';

export function UpcomingAssignments({
  assignments = [],
  loading = false,
  disableSkeleton = false,
  courses = [],
  favoriteCourses = []
}: UpcomingAssignmentsProps) {
  const router = useRouter();
  const { settings } = useUserSettings();
  const userTimezone = getUserTimezone(settings.display);
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');

  // Function to handle assignment click
  const handleAssignmentClick = (assignment: Assignment) => {
    if (assignment.course_id) {
      // Check if this is a discussion assignment using utility function
      if (isDiscussionAssignment(assignment)) {
        const discussionRoute = getDiscussionRoute(assignment.course_id, assignment);
        if (discussionRoute) {
          router.push(discussionRoute);
          return;
        }
      }

      // Check if this is a quiz assignment
      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;

      if (isQuizAssignment) {
        // Route to native quiz interface
        router.push(`/courses/${assignment.course_id}/quizzes/${assignment.id}`);
      } else {
        // Route to regular assignment page
        router.push(`/courses/${assignment.course_id}/assignments/${assignment.id}`);
      }
    }
  };

  // If loading and skeleton not disabled, show skeleton
  if (loading && !disableSkeleton) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm h-full flex flex-col">
        <div className="h-6 w-40 bg-[var(--muted)] rounded-lg mb-4 animate-pulse"></div>
        <div className="flex-1 flex flex-col">
          <div className="space-y-1 flex-1">
            {/* Show 5 skeleton items with iOS-style spacing */}
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center px-4 py-3 animate-pulse">
                <div className="h-8 w-8 bg-[var(--muted)] rounded-lg mr-3 flex-shrink-0"></div>
                <div className="flex-1 min-w-0">
                  <div className="h-4 w-32 bg-[var(--muted)] rounded mb-1"></div>
                  <div className="h-3 w-20 bg-[var(--muted)] rounded"></div>
                </div>
                <div className="h-6 w-16 bg-[var(--muted)] rounded-full ml-3"></div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-2">
            <div className="w-full h-12 bg-[var(--muted)] rounded-xl animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  // Filter for upcoming assignments (no semester restriction like assignments page)
  let upcomingAssignments = assignments.filter(assignment => {
    if (!assignment.due_at) return false;

    try {
      // Use timezone-aware check - assignment is upcoming if not past due
      const dueDate = new Date(assignment.due_at);
      const now = new Date();
      return dueDate > now; // Still valid as we're comparing absolute times
    } catch (e) {
      console.error('Error parsing due date:', assignment.due_at, e);
      return false;
    }
  });

  // Sort assignments by due date (earliest first) and limit to 10 items
  upcomingAssignments = sortByDueDate(upcomingAssignments).slice(0, 10);

  // Filter for missing assignments (current semester only)
  const currentSemesterCourseIds = new Set(getCurrentSemesterCourses(courses).map(c => c.id));
  const missingAssignments = assignments.filter(assignment => {
    if (assignment.course_id && !currentSemesterCourseIds.has(assignment.course_id)) return false;
    return assignment.submission?.missing === true;
  }).slice(0, 10);

  const displayedAssignments = viewMode === 'upcoming' ? upcomingAssignments : missingAssignments;

  // Empty state
  const hasNoAssignments = displayedAssignments.length === 0;

  return (
    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm h-full flex flex-col">
      {/* Header with toggle */}
      <div className="flex items-center justify-between mb-4 px-1">
        <h2 className="text-xl md:text-2xl font-semibold text-[var(--text-primary)]">
          {viewMode === 'upcoming' ? 'Upcoming' : 'Missing'} Assignments
        </h2>
        {/* Toggle pill */}
        <div className="flex bg-[var(--muted)] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('upcoming')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-all duration-200 cursor-pointer ${
              viewMode === 'upcoming'
                ? 'bg-[var(--card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setViewMode('missing')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-all duration-200 cursor-pointer flex items-center gap-1 ${
              viewMode === 'missing'
                ? 'bg-[var(--card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Missing
            {missingAssignments.length > 0 && (
              <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-semibold ${
                viewMode === 'missing'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-red-100 text-red-600'
              }`}>
                {missingAssignments.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <div key={viewMode} className="flex-1 flex flex-col animate-fadeIn">
        {hasNoAssignments ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center flex-1">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
              viewMode === 'missing' ? 'bg-green-50' : 'bg-[var(--muted)]'
            }`}>
              {viewMode === 'missing' ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <BookOpen className="w-5 h-5 text-[var(--text-secondary)]" />
              )}
            </div>
            <h3 className="text-base font-medium text-[var(--text-primary)] mb-1">
              {viewMode === 'missing' ? 'Nothing missing!' : 'All caught up!'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {viewMode === 'missing'
                ? 'You have no missing assignments.'
                : 'No upcoming assignments at the moment.'}
            </p>
          </div>
        ) : (
          <>
            {/* iOS-style list - flexible content area */}
            <div className="space-y-1 flex-1">
              {displayedAssignments.map((assignment: Assignment, index) => (
                <div key={assignment.id}>
                  <AssignmentItem
                    assignment={assignment}
                    onClick={() => handleAssignmentClick(assignment)}
                    courses={courses}
                    favoriteCourses={favoriteCourses}
                    userTimezone={userTimezone}
                    showMissingBadge={viewMode === 'missing'}
                  />
                  {/* Subtle separator line, except for last item */}
                  {index < displayedAssignments.length - 1 && (
                    <div className="h-px bg-[var(--muted)] ml-14" />
                  )}
                </div>
              ))}
            </div>

            {/* View All Assignments button - iOS style - pinned to bottom */}
            <div className="mt-4 pt-2">
              <button
                type="button"
                className="w-full flex items-center justify-center py-3 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-xl transition-colors duration-200 cursor-pointer font-medium text-sm hover:bg-[var(--muted)] active:bg-[var(--muted)]"
                onClick={() => window.location.href = '/assignments'}
              >
                View All Assignments
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Assignment Item Component - iOS Style
function AssignmentItem({
  assignment,
  onClick,
  courses = [],
  favoriteCourses = [],
  userTimezone,
  showMissingBadge = false
}: {
  assignment: Assignment;
  onClick: () => void;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
  userTimezone: string;
  showMissingBadge?: boolean;
}) {
  // Format the due date - compact format for mobile, full format for desktop
  const getCompactDueDate = () => {
    if (!assignment.due_at) return 'No date';

    const date = new Date(assignment.due_at);
    if (isNaN(date.getTime())) return 'Invalid';

    // Check for relative dates first
    if (isToday(assignment.due_at, userTimezone)) {
      return 'Today';
    }

    if (isTomorrow(assignment.due_at, userTimezone)) {
      return 'Tomorrow';
    }

    const daysUntil = getDaysUntilDue(assignment.due_at, userTimezone);
    if (daysUntil !== null) {
      if (daysUntil < 0) {
        return `${Math.abs(daysUntil)}d ago`;
      } else if (daysUntil <= 7) {
        return `${daysUntil}d`;
      }
    }

    // For dates beyond 7 days, show month and day
    return date.toLocaleDateString('en-US', {
      timeZone: userTimezone,
      month: 'short',
      day: 'numeric'
    });
  };

  // Desktop format - use the original formatDateForDisplay
  const dueDateDesktop = formatDateForDisplay(assignment.due_at, {
    timezone: userTimezone,
    format: 'short'
  });

  const dueDateMobile = getCompactDueDate();

  // Check assignment type for proper icons
  const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
  const isDiscussion = isDiscussionAssignment(assignment);

  // Get the appropriate icon for the assignment type
  const getAssignmentIcon = () => {
    if (isQuizAssignment) {
      return <FileIcon className="w-4 h-4 text-purple-600" />;
    }
    if (isDiscussion) {
      return <MessageSquare className="w-4 h-4 text-blue-600" />;
    }
    return <FileIcon className="w-4 h-4 text-[var(--text-secondary)]" />;
  };

  // Get icon background color
  const getIconBackgroundColor = () => {
    if (isQuizAssignment) {
      return 'bg-purple-50';
    }
    if (isDiscussion) {
      return 'bg-blue-50';
    }
    return 'bg-[var(--muted)]';
  };

  // Extract course name using the same logic as announcements
  const getCourseDisplayName = () => {
    // First check for custom display name in favorites
    if (assignment.course_id && favoriteCourses.length > 0) {
      const favorite = favoriteCourses.find(fav => fav.id === assignment.course_id);
      if (favorite?.displayName) {
        return favorite.displayName;
      }
    }

    // Then try to find the course in the courses array using course_id
    if (assignment.course_id && courses.length > 0) {
      const course = courses.find(c => c.id === assignment.course_id);
      if (course) {
        return course.name || course.course_code;
      }
    }

    // Fallback to assignment data
    return assignment.course_name ||
           assignment.course_code ||
           'Unknown Course';
  };

  const courseName = getCourseDisplayName();

  // Determine if the assignment is due soon (within 3 days)
  const isDueSoon = () => {
    return isWithinDays(assignment.due_at, 3, userTimezone);
  };

  // Get due date badge styling
  const getDueDateBadgeStyle = () => {
    // If assignment is submitted, show green regardless of due date
    if (isAssignmentSubmitted(assignment)) {
      return 'bg-green-50 text-green-700 border border-green-100';
    }
    // If not submitted and due soon, show red
    if (isDueSoon()) {
      return 'bg-red-50 text-red-700 border border-red-100';
    }
    // Default gray for not submitted and not due soon
    return 'bg-[var(--muted)] text-[var(--text-primary)] border border-gray-100';
  };

  return (
    <div
      className="flex items-center px-4 py-3 hover:bg-[var(--muted)] transition-colors duration-200 cursor-pointer min-h-[60px] active:bg-[var(--muted)]"
      onClick={onClick}
    >
      {/* Icon container - iOS style */}
      <div className={`w-10 h-10 ${getIconBackgroundColor()} rounded-lg flex items-center justify-center mr-3 flex-shrink-0`}>
        {getAssignmentIcon()}
      </div>

      {/* Content - iOS style layout */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          {/* Assignment info */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-2 mb-0.5">
              <h3 className="text-sm md:text-base font-medium text-[var(--text-primary)] truncate">
                {assignment.name}
              </h3>
              {/* Submission status icon */}
              {assignment.submission?.submitted_at && (
                <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
              )}
            </div>

            {/* Course name and badges row */}
            <div className="flex items-center space-x-2">
              <p className="text-xs md:text-sm text-[var(--text-secondary)] truncate">
                {courseName}
              </p>
              {/* Quiz badge - smaller and more subtle */}
              {isQuizAssignment && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100 flex-shrink-0">
                  Quiz
                </span>
              )}
              {/* Discussion badge */}
              {isDiscussion && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100 flex-shrink-0">
                  Discussion
                </span>
              )}
            </div>
          </div>

          {/* Due date badge - iOS style - compact on mobile, full on desktop */}
          <div className={`px-2 md:px-3 py-1 md:py-1.5 rounded-full text-xs md:text-sm font-medium whitespace-nowrap ml-3 flex-shrink-0 ${
            showMissingBadge
              ? 'bg-red-50 text-red-700 border border-red-100'
              : getDueDateBadgeStyle()
          }`}>
            <span className="md:hidden">{dueDateMobile}</span>
            <span className="hidden md:inline">{dueDateDesktop}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
