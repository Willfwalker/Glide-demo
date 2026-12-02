'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Calendar, FileIcon, MessageSquare, CheckCircle } from 'lucide-react';
import { formatDateForDisplay, getUserTimezone } from '../utils/dateUtils';
import { isAssignmentSubmitted } from '../utils/assignmentUtils';
import { isDiscussionAssignment, getDiscussionRoute } from '../utils/discussionUtils';
import { useRouter } from 'next/navigation';
import { useUserSettings } from '../context/UserSettingsContext';

interface Assignment {
  id: number;
  name: string;
  description?: string;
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

interface DateAssignmentsModalProps {
  selectedDate: string | null;
  assignments: Assignment[];
  isOpen: boolean;
  onClose: () => void;
  onAddEvent: (date: string) => void;
}

export function DateAssignmentsModal({ 
  selectedDate, 
  assignments, 
  isOpen, 
  onClose, 
  onAddEvent 
}: DateAssignmentsModalProps) {
  const router = useRouter();
  const { settings } = useUserSettings();
  const [mounted, setMounted] = useState(false);

  // Ensure component is mounted before rendering portal
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle escape key press
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Handle assignment click
  const handleAssignmentClick = (assignment: Assignment) => {
    if (assignment.course_id) {
      // Check if this is a discussion assignment
      if (isDiscussionAssignment(assignment)) {
        const discussionRoute = getDiscussionRoute(assignment.course_id, assignment);
        if (discussionRoute) {
          router.push(discussionRoute);
          onClose();
          return;
        }
      }

      // Check if this is a quiz assignment
      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;

      if (isQuizAssignment) {
        router.push(`/courses/${assignment.course_id}/quizzes/${assignment.id}`);
      } else {
        router.push(`/courses/${assignment.course_id}/assignments/${assignment.id}`);
      }
      onClose();
    }
  };

  // Handle add event click
  const handleAddEventClick = () => {
    if (selectedDate) {
      onAddEvent(selectedDate);
      onClose();
    }
  };

  // Get assignment icon
  const getAssignmentIcon = (assignment: Assignment) => {
    const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
    const isDiscussion = isDiscussionAssignment(assignment);

    if (isQuizAssignment) {
      return <FileIcon className="w-4 h-4 text-purple-600" />;
    }
    if (isDiscussion) {
      return <MessageSquare className="w-4 h-4 text-blue-600" />;
    }
    return <FileIcon className="w-4 h-4 text-[var(--text-secondary)]" />;
  };

  // Get icon background color
  const getIconBackgroundColor = (assignment: Assignment) => {
    const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
    const isDiscussion = isDiscussionAssignment(assignment);

    if (isQuizAssignment) {
      return 'bg-purple-50';
    }
    if (isDiscussion) {
      return 'bg-blue-50';
    }
    return 'bg-[var(--muted)]';
  };

  if (!isOpen || !selectedDate || !mounted) return null;

  const userTimezone = getUserTimezone(settings.display);
  const formattedDate = formatDateForDisplay(selectedDate, {
    timezone: userTimezone,
    format: 'long'
  });

  // Filter assignments for the selected date
  const dateAssignments = assignments.filter(assignment => {
    if (!assignment.due_at) return false;
    
    const assignmentDate = new Date(assignment.due_at);
    // Format assignment date in local timezone
    const assignmentYear = assignmentDate.getFullYear();
    const assignmentMonth = String(assignmentDate.getMonth() + 1).padStart(2, '0');
    const assignmentDay = String(assignmentDate.getDate()).padStart(2, '0');
    const assignmentDateStr = `${assignmentYear}-${assignmentMonth}-${assignmentDay}`;
    
    return assignmentDateStr === selectedDate;
  });

  // Render modal using portal
  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9000] flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] rounded-lg shadow-xl w-[90vw] max-w-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <div className="flex items-center space-x-3">
            <Calendar className="w-5 h-5 text-[var(--glide-blue)]" />
            <div>
              <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                {dateAssignments.length === 1 ? '1 Assignment Due' : `${dateAssignments.length} Assignments Due`}
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">{formattedDate}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="overflow-y-auto flex-1 p-4">
            {dateAssignments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-12 h-12 bg-[var(--muted)] rounded-full flex items-center justify-center mb-3">
                  <Calendar className="w-5 h-5 text-[var(--text-secondary)]" />
                </div>
                <h3 className="text-base font-medium text-[var(--text-primary)] mb-1">
                  No assignments due
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                  No assignments are due on this date.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {dateAssignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    onClick={() => handleAssignmentClick(assignment)}
                    className="flex items-center p-3 bg-[var(--muted)] hover:bg-[var(--muted)] rounded-lg transition-colors duration-200 cursor-pointer group"
                  >
                    {/* Icon container */}
                    <div className={`w-10 h-10 ${getIconBackgroundColor(assignment)} rounded-lg flex items-center justify-center mr-3 flex-shrink-0`}>
                      {getAssignmentIcon(assignment)}
                    </div>

                    {/* Assignment info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-0.5">
                        <h4 className="text-base font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--glide-blue)]">
                          {assignment.name}
                        </h4>
                        {/* Submission status icon */}
                        {isAssignmentSubmitted(assignment) && (
                          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                        )}
                      </div>
                      
                      {/* Course name and points */}
                      <div className="flex items-center space-x-2">
                        <p className="text-sm text-[var(--text-secondary)] truncate">
                          {assignment.course_name || assignment.course_code || 'Unknown Course'}
                        </p>
                        {assignment.points_possible && (
                          <span className="text-xs text-[var(--text-secondary)]">
                            {assignment.points_possible} pts
                          </span>
                        )}
                      </div>

                      {/* Assignment type badges */}
                      <div className="flex items-center space-x-2 mt-1">
                        {assignment.is_quiz_assignment && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100">
                            Quiz
                          </span>
                        )}
                        {isDiscussionAssignment(assignment) && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                            Discussion
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer with Add Event button */}
          <div className="p-4 border-t border-[var(--border)] bg-[var(--muted)]">
            <button
              type="button"
              onClick={handleAddEventClick}
              className="w-full flex items-center justify-center space-x-2 py-3 px-4 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors duration-200 cursor-pointer font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Add Event</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}