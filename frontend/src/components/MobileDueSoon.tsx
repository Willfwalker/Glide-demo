'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle } from 'lucide-react';
import { isWithinDays, isToday, isTomorrow, formatTime, sortByDueDate } from '@/utils/dateUtils';
import { isAssignmentSubmitted } from '@/utils/assignmentUtils';
import { getCurrentSemesterCourses } from '@/utils/courseFilters';
import { isDiscussionAssignment, getDiscussionRoute } from '@/utils/discussionUtils';
import { getCourseDisplayName } from '@/utils/displayUtils';
import type { Assignment, Course, FavoriteCourse } from '@/types/dashboard';

interface MobileDueSoonProps {
  assignments: Assignment[];
  courses: Course[];
  favoriteCourses: FavoriteCourse[];
  loading: boolean;
  userTimezone: string;
}

type ViewMode = 'upcoming' | 'missing';

export function MobileDueSoon({
  assignments = [],
  courses = [],
  favoriteCourses = [],
  loading = false,
  userTimezone
}: MobileDueSoonProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');

  const handleAssignmentClick = (assignment: Assignment) => {
    if (!assignment.course_id) return;

    if (isDiscussionAssignment(assignment)) {
      const discussionRoute = getDiscussionRoute(assignment.course_id, assignment);
      if (discussionRoute) {
        router.push(discussionRoute);
        return;
      }
    }

    const isQuiz = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
    const path = isQuiz
      ? `/courses/${assignment.course_id}/quizzes/${assignment.id}`
      : `/courses/${assignment.course_id}/assignments/${assignment.id}`;
    router.push(path);
  };

  const formatRelativeDue = (dueAt: string | null): string => {
    if (!dueAt) return 'No date';

    if (isToday(dueAt, userTimezone)) {
      return `Today ${formatTime(dueAt, userTimezone)}`;
    }

    if (isTomorrow(dueAt, userTimezone)) {
      return `Tomorrow ${formatTime(dueAt, userTimezone)}`;
    }

    const date = new Date(dueAt);
    const dayName = date.toLocaleDateString('en-US', { timeZone: userTimezone, weekday: 'short' });
    return `${dayName} ${formatTime(dueAt, userTimezone)}`;
  };

  if (loading) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
        <div className="h-5 w-32 bg-[var(--muted)] rounded mb-3 animate-pulse" />
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center py-2 animate-pulse">
              <div className="h-2 w-2 bg-[var(--muted)] rounded-full mr-2" />
              <div className="flex-1">
                <div className="h-4 w-40 bg-[var(--muted)] rounded mb-1" />
                <div className="h-3 w-24 bg-[var(--muted)] rounded" />
              </div>
            </div>
          ))}
        </div>
        <div className="h-10 w-full bg-[var(--muted)] rounded-lg mt-3 animate-pulse" />
      </div>
    );
  }

  const urgentAssignments = assignments.filter(assignment => {
    if (!assignment.due_at) return false;
    if (!isWithinDays(assignment.due_at, 2, userTimezone)) return false;
    if (isAssignmentSubmitted(assignment)) return false;
    return new Date(assignment.due_at) > new Date();
  });

  const sortedAssignments = sortByDueDate(urgentAssignments);

  // Filter for missing assignments (current semester only)
  const currentSemesterCourseIds = new Set(getCurrentSemesterCourses(courses).map(c => c.id));
  const missingAssignments = assignments.filter(assignment => {
    if (assignment.course_id && !currentSemesterCourseIds.has(assignment.course_id)) return false;
    return assignment.submission?.missing === true;
  }).slice(0, 10);

  const displayedAssignments = viewMode === 'upcoming' ? sortedAssignments : missingAssignments;
  const isEmpty = displayedAssignments.length === 0;

  const formatMissingDue = (dueAt: string | null): string => {
    if (!dueAt) return 'No date';
    const date = new Date(dueAt);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return '1 day ago';
    return `${diffDays}d ago`;
  };

  return (
    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
      {/* Header with toggle */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {viewMode === 'upcoming' ? 'Due Soon' : 'Missing'}
        </h2>
        <div className="flex bg-[var(--muted)] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('upcoming')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200 cursor-pointer ${
              viewMode === 'upcoming'
                ? 'bg-[var(--card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setViewMode('missing')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200 cursor-pointer flex items-center gap-1 ${
              viewMode === 'missing'
                ? 'bg-[var(--card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Missing
            {missingAssignments.length > 0 && (
              <span className={`inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-semibold ${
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

      <div key={viewMode} className="animate-fadeIn">
      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
            viewMode === 'missing' ? 'bg-green-50 dark:bg-green-900/20' : 'bg-green-50 dark:bg-green-900/20'
          }`}>
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            {viewMode === 'missing'
              ? 'No missing assignments!'
              : 'Nothing due in the next 48 hours!'}
          </p>
        </div>
      ) : (
        <div className="space-y-0">
          {displayedAssignments.map((assignment, index) => {
            const isDueToday = viewMode === 'upcoming' && isToday(assignment.due_at, userTimezone);
            const courseName = getCourseDisplayName(assignment.course_id, courses, favoriteCourses, {
              course_name: assignment.course_name,
              course_code: assignment.course_code
            });

            return (
              <div key={assignment.id}>
                <button
                  type="button"
                  onClick={() => handleAssignmentClick(assignment)}
                  className="w-full flex items-start py-2.5 px-1 hover:bg-[var(--muted)] active:bg-[var(--muted)] rounded-lg transition-colors duration-150 cursor-pointer text-left"
                >
                  <div className={`w-2 h-2 rounded-full mt-1.5 mr-2 flex-shrink-0 ${
                    viewMode === 'missing'
                      ? 'bg-red-500'
                      : isDueToday ? 'bg-red-500' : 'bg-orange-400'
                  }`} />

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${
                      viewMode === 'missing'
                        ? 'text-[var(--text-primary)]'
                        : isDueToday ? 'text-red-700 dark:text-red-400' : 'text-[var(--text-primary)]'
                    }`}>
                      {assignment.name}
                    </p>

                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-xs text-[var(--text-secondary)] truncate">
                        {courseName}
                      </span>
                      <span className="text-xs text-[var(--text-tertiary)]">·</span>
                      <span className={`text-xs font-medium flex-shrink-0 ${
                        viewMode === 'missing'
                          ? 'text-red-600 dark:text-red-400'
                          : isDueToday ? 'text-red-600 dark:text-red-400' : 'text-orange-600 dark:text-orange-400'
                      }`}>
                        {viewMode === 'missing'
                          ? formatMissingDue(assignment.due_at)
                          : formatRelativeDue(assignment.due_at)}
                      </span>
                    </div>
                  </div>
                </button>

                {index < displayedAssignments.length - 1 && (
                  <div className="h-px bg-[var(--muted)] mx-1" />
                )}
              </div>
            );
          })}
        </div>
      )}
      </div>

      <button
        type="button"
        onClick={() => router.push('/assignments')}
        className="w-full mt-3 py-2.5 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
      >
        View All Assignments
      </button>
    </div>
  );
}
