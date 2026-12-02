'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';
import { Calendar, FileText, CheckCircle, XCircle, AlertCircle, Loader2, CalendarPlus, ExternalLink } from 'lucide-react';
import { getAssignmentDetails } from '../services/api';
import { useUserSettings } from '../context/UserSettingsContext';
import { getUserTimezone, formatDateForDisplay, formatTime } from '../utils/dateUtils';
import { hasPositiveGradeData, hasZeroGradeData } from '../utils/assignmentUtils';
import { useAuth } from '../context/AuthContext';
import { calendarIntegrationService } from '../services/calendarIntegrationService';
import { googleCalendarPermissionsService } from '../services/googleCalendarPermissionsService';
import { auth } from '../config/firebase';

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
  description?: string;
  submission_types?: string[];
  discussion_topic?: {
    id: number;
    title?: string;
  } | number | null;
  grade_info?: {
    score: number | null;
    grade: string | null;
    submitted_at: string | null;
    late: boolean;
    missing: boolean;
    graded: boolean;
    points_possible: number | null;
    percentage: string | null;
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

// Define API response interface
interface AssignmentResponse {
  assignment: Assignment;
}

interface AssignmentDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignment: Assignment | null;
}

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout?: () => Promise<void>;
}

export function AssignmentDetailsModal({
  open,
  onOpenChange,
  assignment
}: AssignmentDetailsModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailedAssignment, setDetailedAssignment] = useState<Assignment | null>(null);
  const [addingToCalendar, setAddingToCalendar] = useState(false);
  const [calendarSuccess, setCalendarSuccess] = useState<string | null>(null);
  const { settings } = useUserSettings();
  const { user } = useAuth() as AuthContextType;
  const userTimezone = getUserTimezone(settings.display);

  // Fetch detailed assignment information when the modal opens
  useEffect(() => {
    if (open && assignment) {
      const fetchAssignmentDetails = async () => {
        try {
          setLoading(true);
          setError(null);

          const response = await getAssignmentDetails(assignment.course_id!, assignment.id) as AssignmentResponse;
          setDetailedAssignment(response.assignment);
        } catch (err: unknown) {
          console.error('Failed to fetch assignment details:', err);
          setError(err instanceof Error ? err.message : 'Failed to fetch assignment details');
        } finally {
          setLoading(false);
        }
      };

      fetchAssignmentDetails();
    } else if (!open) {
      // Reset calendar-related state when modal closes
      setCalendarSuccess(null);
      setAddingToCalendar(false);
    }
  }, [open, assignment]);

  // Handle adding assignment to Google Calendar
  const handleAddToCalendar = async () => {
    if (!displayAssignment || !user) return;

    try {
      setAddingToCalendar(true);
      setCalendarSuccess(null);
      setError(null);

      // Check if user has Google Calendar permissions first
      const hasPermissions = await googleCalendarPermissionsService.checkCalendarPermissions();
      
      if (!hasPermissions) {
        // Try to grant permissions
        const permissionGranted = await googleCalendarPermissionsService.grantCalendarPermissions();
        
        if (!permissionGranted) {
          setError('Google Calendar permission is required to add assignments. Please grant access and try again.');
          return;
        }
      }

      // Get Firebase token for Google Calendar API calls
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Unable to authenticate. Please log in again.');
      }

      // Create calendar event from assignment
      const eventData = {
        title: displayAssignment.name,
        description: `Assignment for ${displayAssignment.course_name || displayAssignment.course_code || 'Course'}${displayAssignment.description ? `\n\n${displayAssignment.description}` : ''}`,
        start: displayAssignment.due_at || new Date().toISOString(),
        end: displayAssignment.due_at || new Date().toISOString(),
        allDay: !displayAssignment.due_at || !displayAssignment.due_at.includes('T'),
        color: '#dc2626', // Red color for assignments
        type: 'assignment',
        assignmentId: displayAssignment.id,
        courseId: displayAssignment.course_id,
        courseName: displayAssignment.course_name || displayAssignment.course_code
      };

      // Use calendar integration service to add to Google Calendar
      await calendarIntegrationService.createEvent(eventData, user.uid, token, true);
      setCalendarSuccess('Assignment added to Google Calendar successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => setCalendarSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to add assignment to Google Calendar:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      
      if (errorMessage.includes('Calendar authorization') || errorMessage.includes('permission')) {
        setError('Google Calendar permission required. Please grant calendar access and try again.');
      } else if (errorMessage.includes('Popup blocked')) {
        setError('Please allow popups and try again to grant Google Calendar permissions.');
      } else {
        setError('Failed to add assignment to Google Calendar. Please try again.');
      }
    } finally {
      setAddingToCalendar(false);
    }
  };

  // Use the detailed assignment if available, otherwise fall back to the passed assignment
  const displayAssignment = detailedAssignment || assignment;

  if (!assignment) {
    return null;
  }

  // Format due date using timezone-aware utilities
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'No due date';
    return formatDateForDisplay(dateString, {
      timezone: userTimezone,
      format: 'full'
    });
  };

  // Format due time using timezone-aware utilities
  const formatTimeDisplay = (dateString: string | null | undefined) => {
    if (!dateString) return '';
    return formatTime(dateString, userTimezone);
  };

  // Determine status and get appropriate icon with grade-based submission detection
  const getStatusInfo = () => {
    if (!displayAssignment || !displayAssignment.grade_info) {
      return {
        label: 'Not submitted',
        icon: <AlertCircle className="h-5 w-5 text-[var(--glide-blue-50)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
      };
    }

    // Rule 1: If has traditional Canvas submission, mark as submitted
    if (displayAssignment.grade_info.submitted_at) {
      if (displayAssignment.grade_info.graded) {
        return {
          label: 'Graded',
          icon: <CheckCircle className="h-5 w-5 text-[var(--glide-blue)]" />,
          color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
        };
      }
      return {
        label: 'Submitted',
        icon: <CheckCircle className="h-5 w-5 text-[var(--glide-blue)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
      };
    }

    // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
    if (hasPositiveGradeData(displayAssignment)) {
      if (displayAssignment.grade_info.graded) {
        return {
          label: 'Graded',
          icon: <CheckCircle className="h-5 w-5 text-[var(--glide-blue)]" />,
          color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
        };
      }
      return {
        label: 'Submitted',
        icon: <CheckCircle className="h-5 w-5 text-[var(--glide-blue)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
      };
    }

    // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing
    if (hasZeroGradeData(displayAssignment)) {
      return {
        label: 'Missing',
        icon: <XCircle className="h-5 w-5 text-[var(--secondary-color)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--white-grey)]'
      };
    }

    if (displayAssignment.grade_info.missing) {
      return {
        label: 'Missing',
        icon: <XCircle className="h-5 w-5 text-[var(--secondary-color)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--white-grey)]'
      };
    }

    if (displayAssignment.grade_info.late) {
      return {
        label: 'Late',
        icon: <AlertCircle className="h-5 w-5 text-[var(--secondary-color)]" />,
        color: 'text-[var(--primary-color)] bg-[var(--white-grey)]'
      };
    }

    return {
      label: 'Not submitted',
      icon: <AlertCircle className="h-5 w-5 text-[var(--glide-blue-50)]" />,
      color: 'text-[var(--primary-color)] bg-[var(--glide-blue-10)]'
    };
  };

  const statusInfo = getStatusInfo();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader className="!flex-row !items-start !justify-between !text-left">
          <div className="flex-1">
            <DialogTitle className="text-xl font-bold text-[var(--primary-color)]">
              {displayAssignment?.name || 'Assignment Details'}
            </DialogTitle>
            <DialogDescription className="text-[var(--secondary-color)]">
              {displayAssignment?.course_name || displayAssignment?.course_code || 'Course'}
            </DialogDescription>
          </div>
          <button
            onClick={handleAddToCalendar}
            disabled={addingToCalendar}
            className="ml-4 p-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
            title="Add to Google Calendar"
          >
            {addingToCalendar ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarPlus className="h-4 w-4" />
            )}
          </button>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 text-[var(--glide-blue)] animate-spin mb-4" />
            <p className="text-[var(--secondary-color)]">Loading assignment details...</p>
          </div>
        ) : error ? (
          <div className="py-8 text-center">
            <div className="bg-[var(--white-grey)] text-[var(--primary-color)] p-4 rounded-md mb-4 border border-[var(--border)]">
              <p className="font-medium">Error loading assignment details</p>
              <p className="text-sm mt-1 text-[var(--secondary-color)]">{error}</p>
            </div>
            <p className="text-[var(--secondary-color)]">
              You can still view basic assignment information below.
            </p>
          </div>
        ) : (
          <div className="py-4">
            {/* Status badge */}
            <div className="mb-6">
              <div className={`inline-flex items-center px-3 py-1 rounded-full ${statusInfo.color}`}>
                {statusInfo.icon}
                <span className="ml-2 text-sm font-medium">{statusInfo.label}</span>
              </div>
            </div>

            {/* Due date and points */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="flex items-start">
                <Calendar className="h-5 w-5 text-[var(--secondary-color)] mr-2 mt-0.5" />
                <div>
                  <h4 className="text-sm font-medium text-[var(--primary-color)]">Due Date</h4>
                  <p className="text-[var(--secondary-color)]">{formatDate(displayAssignment?.due_at)}</p>
                  {displayAssignment?.due_at && (
                    <p className="text-[var(--secondary-color)] text-sm">{formatTimeDisplay(displayAssignment.due_at)}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start">
                <FileText className="h-5 w-5 text-[var(--secondary-color)] mr-2 mt-0.5" />
                <div>
                  <h4 className="text-sm font-medium text-[var(--primary-color)]">Points</h4>
                  <p className="text-[var(--secondary-color)]">
                    {displayAssignment?.points_possible !== null && displayAssignment?.points_possible !== undefined
                      ? `${displayAssignment.points_possible} points possible`
                      : 'No points assigned'}
                  </p>
                  {displayAssignment?.grade_info?.score !== null && displayAssignment?.grade_info?.score !== undefined && (
                    <p className="text-[var(--primary-color)] font-medium">
                      Your score: {displayAssignment.grade_info.score}
                      {displayAssignment.grade_info.percentage && ` (${displayAssignment.grade_info.percentage}%)`}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* External Tool Assignment Notice */}
            {(displayAssignment?.is_external_tool || displayAssignment?.submission_types?.includes('external_tool')) && (
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <ExternalLink className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h3 className="font-medium text-blue-900 mb-1">External Tool Assignment</h3>
                    <p className="text-sm text-blue-700 mb-3">
                      This assignment uses an external tool (like McGraw Hill, Pearson, etc.).
                      Click the button below to open the assignment.
                    </p>
                    <a
                      href={displayAssignment.external_tool_url || displayAssignment.html_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open Assignment
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Assignment description */}
            <div className="mb-6">
              <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">Description</h3>
              {displayAssignment?.description ? (
                <div
                  className="prose max-w-none text-[var(--secondary-color)]"
                  dangerouslySetInnerHTML={{ __html: displayAssignment.description }}
                />
              ) : (
                <p className="text-[var(--secondary-color)]">No description available.</p>
              )}
            </div>

            {/* Submission types */}
            {displayAssignment?.submission_types && displayAssignment.submission_types.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">Submission Type</h3>
                <ul className="list-disc pl-5 text-[var(--secondary-color)]">
                  {displayAssignment.submission_types.map((type, index) => (
                    <li key={index} className="capitalize">{type.replace('_', ' ')}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex justify-between items-center">
          <div>
            {displayAssignment?.grade_info?.submitted_at && (
              <p className="text-sm text-[var(--secondary-color)]">
                Submitted: {formatDateForDisplay(displayAssignment.grade_info.submitted_at, {
                  timezone: userTimezone,
                  format: 'long',
                  includeTime: true
                })}
              </p>
            )}
            {calendarSuccess && (
              <p className="text-sm text-green-600 mt-1">{calendarSuccess}</p>
            )}
          </div>
          <div className="flex gap-2">
            {displayAssignment?.html_url && (
              <a
                href={displayAssignment.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                View in Canvas
              </a>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
