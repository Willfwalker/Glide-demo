'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Plus, Calendar, FileIcon, MessageSquare, CheckCircle,
  Clock, MapPin, Repeat,
  FileText, ChevronRight, ArrowLeft, CalendarPlus, Loader2, ExternalLink
} from 'lucide-react';
import { formatDateForDisplay, getUserTimezone, isToday, isPastDue, isWithinDays } from '../utils/dateUtils';
import { isAssignmentSubmitted } from '../utils/assignmentUtils';
import { isDiscussionAssignment, getDiscussionRoute } from '../utils/discussionUtils';
import { useRouter } from 'next/navigation';
import { useUserSettings } from '../context/UserSettingsContext';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { calendarIntegrationService } from '../services/calendarIntegrationService';
import { googleCalendarPermissionsService } from '../services/googleCalendarPermissionsService';
import { auth } from '../config/firebase';

// Type definitions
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

interface CalendarEvent {
  id?: string;
  title: string;
  start: string;
  end?: string;
  allDay?: boolean;
  backgroundColor?: string;
  extendedProps?: {
    description?: string;
    location?: string;
    created_at?: Date | { toDate(): Date } | string;
    updated_at?: Date | { toDate(): Date } | string;
    // Google Calendar integration properties
    source?: 'internal' | 'google_calendar';
    googleEventId?: string;
    syncStatus?: 'synced' | 'pending' | 'failed' | 'conflict' | 'local';
    // Recurrence properties
    recurrence?: {
      frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'NONE';
      interval?: number;
      count?: number;
      until?: string;
    };
  };
}

type ModalView = 
  | 'assignment-detail'  // View 1: Individual assignment detail
  | 'create-event'      // View 2: Create event/assignment
  | 'date-assignments'  // View 3: List of assignments for a date
  | 'split-assignment'  // View 4: Split view with list and assignment
  | 'split-create'      // View 5: Split view with list and create
  | 'event-detail'      // View 6: Individual event detail
  | 'split-event';      // View 7: Split view with list and event detail

interface CalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  view: ModalView;
  selectedDate?: string | null;
  selectedAssignment?: Assignment | null;
  selectedEvent?: CalendarEvent | null;
  assignments?: Assignment[];
  events?: CalendarEvent[];
  onSaveEvent?: (eventData: any, syncToGoogle?: boolean) => Promise<void>;
  onDeleteEvent?: (eventId: string) => Promise<void>;
  onEditEvent?: (eventId: string, eventData: any) => Promise<void>;
}


export function CalendarModal({
  isOpen,
  onClose,
  view: initialView,
  selectedDate,
  selectedAssignment: initialAssignment,
  selectedEvent: initialSelectedEvent,
  assignments = [],
  events = [],
  onSaveEvent,
  onDeleteEvent,
  onEditEvent
}: CalendarModalProps) {
  
  const router = useRouter();
  const { settings } = useUserSettings();
  const { user } = useTypedAuth();
  const [mounted, setMounted] = useState(false);
  const [currentView, setCurrentView] = useState<ModalView>(initialView);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(initialAssignment || null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(initialSelectedEvent || null);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [addingToCalendar, setAddingToCalendar] = useState(false);
  const [calendarSuccess, setCalendarSuccess] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  
  // Create event form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventStartDate, setEventStartDate] = useState('');
  const [eventStartTime, setEventStartTime] = useState('');
  const [eventEndDate, setEventEndDate] = useState('');
  const [eventEndTime, setEventEndTime] = useState('');
  const eventColor = '#3b82f6'; // Fixed blue color
  const [eventAllDay, setEventAllDay] = useState(false);
  const [eventLocation, setEventLocation] = useState('');
  const [saving, setSaving] = useState(false);

  // Recurrence state
  const [eventRecurrence, setEventRecurrence] = useState<'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'>('NONE');
  const [recurrenceInterval, setRecurrenceInterval] = useState(1);
  const [recurrenceEndType, setRecurrenceEndType] = useState<'never' | 'on' | 'after'>('never');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [recurrenceCount, setRecurrenceCount] = useState(10);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [googleSyncEnabled, setGoogleSyncEnabled] = useState(true); // Default to ON
  const [hasGoogleCalendar, setHasGoogleCalendar] = useState(false);
  const [checkingGoogleAccess, setCheckingGoogleAccess] = useState(true);
  

  // Initialize form data
  useEffect(() => {
    if (initialSelectedEvent && (currentView === 'create-event' || currentView === 'split-create')) {
      // Editing existing event
      setEventTitle(initialSelectedEvent.title || '');
      setEventDescription(initialSelectedEvent.extendedProps?.description || '');
      
      if (initialSelectedEvent.start) {
        const startDateTime = new Date(initialSelectedEvent.start);
        setEventStartDate(startDateTime.toISOString().split('T')[0]);
        if (!initialSelectedEvent.allDay) {
          setEventStartTime(startDateTime.toTimeString().slice(0, 5));
        }
      }
      
      if (initialSelectedEvent.end) {
        const endDateTime = new Date(initialSelectedEvent.end);
        setEventEndDate(endDateTime.toISOString().split('T')[0]);
        if (!initialSelectedEvent.allDay) {
          setEventEndTime(endDateTime.toTimeString().slice(0, 5));
        }
      }
      
      setEventAllDay(initialSelectedEvent.allDay || false);
      setEventLocation(initialSelectedEvent.extendedProps?.location || '');

      // Load recurrence settings if they exist
      if (initialSelectedEvent.extendedProps?.recurrence) {
        setEventRecurrence(initialSelectedEvent.extendedProps.recurrence.frequency);
        setRecurrenceInterval(initialSelectedEvent.extendedProps.recurrence.interval || 1);
        if (initialSelectedEvent.extendedProps.recurrence.until) {
          setRecurrenceEndType('on');
          setRecurrenceEndDate(initialSelectedEvent.extendedProps.recurrence.until.split('T')[0]);
        } else if (initialSelectedEvent.extendedProps.recurrence.count) {
          setRecurrenceEndType('after');
          setRecurrenceCount(initialSelectedEvent.extendedProps.recurrence.count);
        } else {
          setRecurrenceEndType('never');
        }
      } else {
        setEventRecurrence('NONE');
        setRecurrenceEndType('never');
      }
    } else if (currentView === 'create-event' || currentView === 'split-create') {
      // Creating new event
      setEventTitle('');
      setEventDescription('');
      setEventAllDay(false);
      setEventLocation('');

      // Ensure selectedDate is valid, otherwise use today's date
      const dateToUse = selectedDate || new Date().toISOString().split('T')[0];
      setEventStartDate(dateToUse);
      setEventEndDate(dateToUse);
      setEventStartTime('09:00');
      setEventEndTime('10:00');

      // Reset recurrence settings
      setEventRecurrence('NONE');
      setRecurrenceInterval(1);
      setRecurrenceEndType('never');
      setRecurrenceEndDate('');
      setRecurrenceCount(10);
    }
  }, [initialSelectedEvent, selectedDate, currentView]);

  // Update view when prop changes
  useEffect(() => {
    setCurrentView(initialView);
  }, [initialView]);


  // Update selected assignment when prop changes
  useEffect(() => {
    setSelectedAssignment(initialAssignment || null);
  }, [initialAssignment]);

  // Update selected event when prop changes
  useEffect(() => {
    setSelectedEvent(initialSelectedEvent || null);
  }, [initialSelectedEvent]);

  // Check Google Calendar access when modal opens
  useEffect(() => {
    const checkGoogleAccess = async () => {
      if (!user?.uid || !isOpen) {
        setCheckingGoogleAccess(false);
        return;
      }

      try {
        setCheckingGoogleAccess(true);
        const token = await auth.currentUser?.getIdToken();
        if (token) {
          const hasAccess = await calendarIntegrationService.hasGoogleCalendarAccess(token);
          setHasGoogleCalendar(hasAccess);
          // Default Google Sync to ON if user has access
          setGoogleSyncEnabled(hasAccess);
        }
      } catch (error) {
        console.error('Error checking Google Calendar access:', error);
        setHasGoogleCalendar(false);
        setGoogleSyncEnabled(false);
      } finally {
        setCheckingGoogleAccess(false);
      }
    };

    checkGoogleAccess();
  }, [user?.uid, isOpen]);

  // Ensure component is mounted before rendering portal
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle escape key and body scroll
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

  // Navigate to assignment detail in split view
  const handleAssignmentSelect = (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    setSelectedEvent(null);
    setSlideDirection('right');
    setCurrentView('split-assignment');
  };

  // Navigate to create event in split view
  const handleAddEventFromList = () => {
    setSelectedAssignment(null);
    setSelectedEvent(null);
    setSlideDirection('right');
    setCurrentView('split-create');
  };

  // Navigate back to list view
  const handleBackToList = () => {
    setSlideDirection('left');
    setCurrentView('date-assignments');
    setTimeout(() => {
      setSelectedAssignment(null);
    }, 500);
  };

  // Handle assignment click (navigation)
  const handleAssignmentClick = (assignment: Assignment) => {
    if (assignment.course_id) {
      if (isDiscussionAssignment(assignment)) {
        const discussionRoute = getDiscussionRoute(assignment.course_id, assignment);
        if (discussionRoute) {
          router.push(discussionRoute);
          onClose();
          return;
        }
      }

      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
      if (isQuizAssignment) {
        router.push(`/courses/${assignment.course_id}/quizzes/${assignment.id}`);
      } else {
        router.push(`/courses/${assignment.course_id}/assignments/${assignment.id}`);
      }
      onClose();
    }
  };

  // Handle save event
  const handleSaveEvent = async (): Promise<void> => {
    setError('');
    setSaving(true);

    try {
      if (!eventTitle.trim()) {
        throw new Error('Event title is required');
      }

      if (!eventStartDate) {
        throw new Error('Start date is required');
      }

      const eventData: any = {
        title: eventTitle.trim(),
        description: eventDescription.trim(),
        color: eventColor,
        location: eventLocation.trim()
      };

      if (eventAllDay) {
        // For all-day events, use date-only format (YYYY-MM-DD) to avoid timezone issues
        eventData.start = eventStartDate;

        if (eventEndDate && eventEndDate !== eventStartDate) {
          eventData.end = eventEndDate;
        }
        eventData.allDay = true;
      } else {
        // For timed events, use local date/time components to prevent timezone shifts
        // CRITICAL: Do NOT use toISOString() as it converts to UTC and shifts dates

        // Validate date and time before creating Date object
        if (!eventStartTime) {
          throw new Error('Start time is required for timed events');
        }

        const startDateTime = new Date(`${eventStartDate}T${eventStartTime}`);

        // Check if the date is valid
        if (isNaN(startDateTime.getTime())) {
          throw new Error(`Invalid start date/time: ${eventStartDate} ${eventStartTime}`);
        }

        // Extract local date/time components
        const year = startDateTime.getFullYear();
        const month = String(startDateTime.getMonth() + 1).padStart(2, '0');
        const day = String(startDateTime.getDate()).padStart(2, '0');
        const hours = String(startDateTime.getHours()).padStart(2, '0');
        const minutes = String(startDateTime.getMinutes()).padStart(2, '0');
        const seconds = String(startDateTime.getSeconds()).padStart(2, '0');

        // Get user's timezone offset
        const tzOffset = -startDateTime.getTimezoneOffset(); // Negative because getTimezoneOffset returns opposite sign
        const tzHours = Math.floor(Math.abs(tzOffset) / 60);
        const tzMinutes = Math.abs(tzOffset) % 60;
        const tzSign = tzOffset >= 0 ? '+' : '-';
        const tzString = `${tzSign}${String(tzHours).padStart(2, '0')}:${String(tzMinutes).padStart(2, '0')}`;

        // Create ISO-like string with local date/time and timezone offset
        eventData.start = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tzString}`;

        if (eventEndDate && eventEndTime) {
          const endDateTime = new Date(`${eventEndDate}T${eventEndTime}`);

          // Check if the end date is valid
          if (isNaN(endDateTime.getTime())) {
            throw new Error(`Invalid end date/time: ${eventEndDate} ${eventEndTime}`);
          }

          if (endDateTime <= startDateTime) {
            throw new Error('End time must be after start time');
          }

          // Extract local date/time components for end time
          const endYear = endDateTime.getFullYear();
          const endMonth = String(endDateTime.getMonth() + 1).padStart(2, '0');
          const endDay = String(endDateTime.getDate()).padStart(2, '0');
          const endHours = String(endDateTime.getHours()).padStart(2, '0');
          const endMinutes = String(endDateTime.getMinutes()).padStart(2, '0');
          const endSeconds = String(endDateTime.getSeconds()).padStart(2, '0');

          // Use the same timezone offset as start time
          eventData.end = `${endYear}-${endMonth}-${endDay}T${endHours}:${endMinutes}:${endSeconds}${tzString}`;
        }
      }

      // Add recurrence data if not NONE
      if (eventRecurrence !== 'NONE') {
        eventData.recurrence = {
          frequency: eventRecurrence,
          interval: recurrenceInterval
        };

        if (recurrenceEndType === 'on' && recurrenceEndDate) {
          eventData.recurrence.until = new Date(`${recurrenceEndDate}T23:59:59`).toISOString();
        } else if (recurrenceEndType === 'after') {
          eventData.recurrence.count = recurrenceCount;
        }
      }

      if (selectedEvent?.id && onEditEvent) {
        // Editing existing event
        await onEditEvent(selectedEvent.id, eventData);
        
        // Update the selectedEvent with new data
        const updatedEvent: CalendarEvent = {
          ...selectedEvent,
          title: eventData.title,
          start: eventData.start,
          end: eventData.end,
          allDay: eventData.allDay,
          backgroundColor: eventData.color,
          extendedProps: {
            ...selectedEvent.extendedProps,
            description: eventData.description,
            location: eventData.location,
            recurrence: eventData.recurrence
          }
        };
        setSelectedEvent(updatedEvent);
        
        // Return to detail view
        if (currentView === 'split-create') {
          setCurrentView('split-event');
        } else {
          setCurrentView('event-detail');
        }
      } else if (onSaveEvent) {
        // Creating new event
        // Pass googleSyncEnabled flag to determine where to create the event
        await onSaveEvent(eventData, googleSyncEnabled);
        onClose();
      }
    } catch (error) {
      console.error('Error saving event:', error);
      setError(error instanceof Error ? error.message : 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  // Get assignment type info
  const getAssignmentTypeInfo = (assignment: Assignment) => {
    const isQuiz = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
    const isDiscussion = isDiscussionAssignment(assignment);
    
    if (isQuiz) {
      return { icon: <FileIcon className="w-4 h-4 text-purple-600" />, label: 'Quiz', color: 'purple' };
    }
    if (isDiscussion) {
      return { icon: <MessageSquare className="w-4 h-4 text-blue-600" />, label: 'Discussion', color: 'blue' };
    }
    return { icon: <FileIcon className="w-4 h-4 text-[var(--text-secondary)]" />, label: 'Assignment', color: 'gray' };
  };

  // Get status badge
  const getStatusBadge = (assignment: Assignment) => {
    const userTimezone = getUserTimezone(settings.display);

    // Use comprehensive submission check
    if (isAssignmentSubmitted(assignment)) {
      if (assignment.submission?.late || assignment.grade_info?.late) {
        return <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">Late</span>;
      }
      return <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">Submitted</span>;
    }

    if (isPastDue(assignment.due_at, userTimezone)) {
      return <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">Missing</span>;
    }

    if (isToday(assignment.due_at, userTimezone)) {
      return <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs font-medium rounded-full">Due Today</span>;
    }
    
    if (isWithinDays(assignment.due_at, 7, userTimezone)) {
      return <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">Due Soon</span>;
    }
    
    return null;
  };

  // Handle adding assignment to Google Calendar
  const handleAddToCalendar = async (assignment: Assignment) => {
    if (!assignment || !user) return;

    try {
      setAddingToCalendar(true);
      setCalendarSuccess(null);
      setCalendarError(null);

      // Check if user has Google Calendar permissions first
      const hasPermissions = await googleCalendarPermissionsService.checkCalendarPermissions();
      
      if (!hasPermissions) {
        // Try to grant permissions
        const permissionGranted = await googleCalendarPermissionsService.grantCalendarPermissions();
        
        if (!permissionGranted) {
          setCalendarError('Google Calendar permission is required to add assignments. Please grant access and try again.');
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
        title: assignment.name,
        description: `Assignment for ${assignment.course_name || assignment.course_code || 'Course'}${assignment.description ? `\n\n${assignment.description}` : ''}`,
        start: assignment.due_at || new Date().toISOString(),
        end: assignment.due_at || new Date().toISOString(),
        allDay: !assignment.due_at || !assignment.due_at.includes('T'),
        color: '#dc2626', // Red color for assignments
        type: 'assignment',
        assignmentId: assignment.id,
        courseId: assignment.course_id,
        courseName: assignment.course_name || assignment.course_code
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
        setCalendarError('Google Calendar permission required. Please grant calendar access and try again.');
      } else if (errorMessage.includes('Popup blocked')) {
        setCalendarError('Please allow popups and try again to grant Google Calendar permissions.');
      } else {
        setCalendarError('Failed to add assignment to Google Calendar. Please try again.');
      }
    } finally {
      setAddingToCalendar(false);
    }
  };

  // Render assignment detail view
  const renderAssignmentDetail = (assignment: Assignment, isInSplitView = false) => {
    const typeInfo = getAssignmentTypeInfo(assignment);
    const userTimezone = getUserTimezone(settings.display);
    
    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {isInSplitView && (
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                  aria-label="Back to list"
                >
                  <ArrowLeft className="w-5 h-5 text-[var(--text-secondary)]" />
                </button>
              )}
              <div className={`w-10 h-10 bg-${typeInfo.color}-50 rounded-xl flex items-center justify-center`}>
                {typeInfo.icon}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">{assignment.name}</h3>
                <p className="text-sm text-[var(--text-secondary)]">{assignment.course_name || 'Unknown Course'}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleAddToCalendar(assignment)}
                disabled={addingToCalendar}
                className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                title="Add to Google Calendar"
              >
                {addingToCalendar ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CalendarPlus className="w-4 h-4" />
                )}
              </button>
              {!isInSplitView && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5 text-[var(--text-secondary)]" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 bg-[var(--muted)]">
          {/* Status and Due Date */}
          <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Due Date</span>
              </div>
              {getStatusBadge(assignment)}
            </div>
            <p className="text-base text-[var(--text-primary)]">
              {formatDateForDisplay(assignment.due_at, {
                timezone: userTimezone,
                format: 'long'
              })}
            </p>
          </div>

          {/* Calendar Success/Error Messages */}
          {calendarSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-green-700">{calendarSuccess}</p>
            </div>
          )}
          {calendarError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-red-700">{calendarError}</p>
            </div>
          )}

          {/* Points */}
          {assignment.points_possible && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-2">
                <CheckCircle className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Points</span>
              </div>
              <p className="text-base text-[var(--text-primary)]">{assignment.points_possible} points</p>
              {assignment.submission?.score !== undefined && (
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Score: {assignment.submission.score} / {assignment.points_possible}
                </p>
              )}
            </div>
          )}

          {/* External Tool Assignment Notice */}
          {(assignment.is_external_tool || assignment.submission_types?.includes('external_tool')) && (
            <div className="bg-blue-50 rounded-xl p-4 mb-4 border border-blue-200">
              <div className="flex items-start gap-3">
                <ExternalLink className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-medium text-blue-900 block mb-1">External Tool Assignment</span>
                  <p className="text-sm text-blue-700 mb-3">
                    This assignment uses an external tool. Click below to open it.
                  </p>
                  <a
                    href={assignment.external_tool_url || assignment.html_url || '#'}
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

          {/* Description */}
          {assignment.description && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-2">
                <FileText className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Description</span>
              </div>
              <div
                className="text-sm text-[var(--text-primary)] prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: assignment.description }}
              />
            </div>
          )}

          {/* Submission Types */}
          {assignment.submission_types && assignment.submission_types.length > 0 && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-2">
                <FileIcon className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Submission Types</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {assignment.submission_types.map((type, index) => (
                  <span 
                    key={index}
                    className="px-3 py-1 bg-[var(--muted)] text-[var(--text-primary)] text-sm rounded-lg"
                  >
                    {type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--card)]">
          <button
            type="button"
            onClick={() => handleAssignmentClick(assignment)}
            className="w-full py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
          >
            Go to Assignment
          </button>
        </div>
      </div>
    );
  };

  // Render create event form
  const renderCreateEventForm = (isInSplitView = false) => {
    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {isInSplitView && (
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                  aria-label="Back to list"
                >
                  <ArrowLeft className="w-5 h-5 text-[var(--text-secondary)]" />
                </button>
              )}
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Plus className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {selectedEvent?.id ? 'Edit Event' : 'Create New Event'}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">Add to your calendar</p>
              </div>
            </div>
            {!isInSplitView && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5 text-[var(--text-secondary)]" />
              </button>
            )}
          </div>
        </div>

        {/* Form Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 bg-[var(--muted)]">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Title */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Event Title *
            </label>
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
              placeholder="Enter event title..."
              required
            />
          </div>

          {/* Description */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Description
            </label>
            <textarea
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)] resize-none"
              placeholder="Add a description..."
            />
          </div>

          {/* Location */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              <MapPin className="inline w-4 h-4 mr-1" />
              Location
            </label>
            <input
              type="text"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
              placeholder="Add location..."
            />
          </div>

          {/* All Day Toggle */}
          <div className="mb-4">
            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={eventAllDay}
                onChange={(e) => setEventAllDay(e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded border-[var(--border)] focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-[var(--text-primary)]">All day event</span>
            </label>
          </div>

          {/* Google Sync Toggle - Only show if user has Google Calendar connected */}
          {hasGoogleCalendar && !checkingGoogleAccess && (
            <div className="mb-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={googleSyncEnabled}
                    onChange={(e) => setGoogleSyncEnabled(e.target.checked)}
                    className="w-5 h-5 text-blue-600 rounded border-[var(--border)] focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-sm font-medium text-[var(--text-primary)]">Google Calendar Sync</span>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {googleSyncEnabled
                        ? 'Event will be created in Google Calendar'
                        : 'Event will be stored locally only'}
                    </p>
                  </div>
                </div>
              </label>
            </div>
          )}

          {/* Date and Time */}
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                Start Date *
              </label>
              <input
                type="date"
                value={eventStartDate}
                onChange={(e) => setEventStartDate(e.target.value)}
                className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
                required
              />
            </div>
            {!eventAllDay && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  <Clock className="inline w-4 h-4 mr-1" />
                  Start Time
                </label>
                <input
                  type="time"
                  value={eventStartTime}
                  onChange={(e) => setEventStartTime(e.target.value)}
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                End Date
              </label>
              <input
                type="date"
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
                className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
              />
            </div>
            {!eventAllDay && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  End Time
                </label>
                <input
                  type="time"
                  value={eventEndTime}
                  onChange={(e) => setEventEndTime(e.target.value)}
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)]"
                />
              </div>
            )}
          </div>

          {/* Recurrence Section */}
          <div className="mb-4 pt-4 border-t border-[var(--border)]">
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-3">
              <Repeat className="inline w-4 h-4 mr-1" />
              Repeat
            </label>
            <select
              value={eventRecurrence}
              onChange={(e) => setEventRecurrence(e.target.value as any)}
              className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)] mb-3"
            >
              <option value="NONE">Does not repeat</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>

            {eventRecurrence !== 'NONE' && (
              <div className="space-y-3 pl-4 border-l-2 border-blue-200">
                {/* Interval */}
                <div>
                  <label className="block text-sm text-[var(--text-secondary)] mb-2">
                    Repeat every
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={recurrenceInterval}
                      onChange={(e) => setRecurrenceInterval(parseInt(e.target.value) || 1)}
                      className="w-20 px-3 py-2 border border-[var(--border)] rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                    <span className="text-sm text-[var(--text-secondary)]">
                      {eventRecurrence === 'DAILY' && (recurrenceInterval === 1 ? 'day' : 'days')}
                      {eventRecurrence === 'WEEKLY' && (recurrenceInterval === 1 ? 'week' : 'weeks')}
                      {eventRecurrence === 'MONTHLY' && (recurrenceInterval === 1 ? 'month' : 'months')}
                      {eventRecurrence === 'YEARLY' && (recurrenceInterval === 1 ? 'year' : 'years')}
                    </span>
                  </div>
                </div>

                {/* End Type */}
                <div>
                  <label className="block text-sm text-[var(--text-secondary)] mb-2">
                    Ends
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="recurrenceEnd"
                        value="never"
                        checked={recurrenceEndType === 'never'}
                        onChange={(e) => setRecurrenceEndType(e.target.value as any)}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm text-[var(--text-primary)]">Never</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="recurrenceEnd"
                        value="on"
                        checked={recurrenceEndType === 'on'}
                        onChange={(e) => setRecurrenceEndType(e.target.value as any)}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm text-[var(--text-primary)]">On</span>
                      {recurrenceEndType === 'on' && (
                        <input
                          type="date"
                          value={recurrenceEndDate}
                          onChange={(e) => setRecurrenceEndDate(e.target.value)}
                          min={eventStartDate}
                          className="ml-2 px-3 py-1.5 border border-[var(--border)] rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-sm"
                        />
                      )}
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="recurrenceEnd"
                        value="after"
                        checked={recurrenceEndType === 'after'}
                        onChange={(e) => setRecurrenceEndType(e.target.value as any)}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm text-[var(--text-primary)]">After</span>
                      {recurrenceEndType === 'after' && (
                        <div className="flex items-center gap-2 ml-2">
                          <input
                            type="number"
                            min="1"
                            max="999"
                            value={recurrenceCount}
                            onChange={(e) => setRecurrenceCount(parseInt(e.target.value) || 1)}
                            className="w-20 px-3 py-1.5 border border-[var(--border)] rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-sm"
                          />
                          <span className="text-sm text-[var(--text-secondary)]">occurrences</span>
                        </div>
                      )}
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--card)]">
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={() => {
                if (selectedEvent?.id) {
                  // If editing existing event, return to detail view
                  if (isInSplitView) {
                    setCurrentView('split-event');
                  } else {
                    setCurrentView('event-detail');
                  }
                } else if (isInSplitView) {
                  // If creating new event in split view, go back to list
                  handleBackToList();
                } else {
                  // If creating new event in regular view, close modal
                  onClose();
                }
              }}
              className="flex-1 py-3 border border-[var(--border)] text-[var(--text-primary)] font-medium rounded-xl hover:bg-[var(--muted)] transition-colors"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEvent}
              disabled={saving}
              className="flex-1 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                selectedEvent?.id ? 'Save Changes' : 'Create Event'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Render event detail view
  const renderEventDetail = (event: CalendarEvent, isInSplitView = false) => {
    const userTimezone = getUserTimezone(settings.display);
    
    // Format dates for display
    const formatEventDate = (date: Date | string | null) => {
      if (!date) return 'Not set';
      const dateStr = typeof date === 'string' ? date : date.toISOString();
      return formatDateForDisplay(dateStr, {
        timezone: userTimezone,
        format: 'long'
      });
    };

    // Format time for display
    const formatEventTime = (date: Date | string | null) => {
      if (!date) return '';
      const d = new Date(date);
      return d.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });
    };

    // Determine if event is all day
    const isAllDay = event.allDay || false;
    
    // Get color class - consistent blue for all user events
    const getColorClass = () => {
      return 'bg-blue-500';
    };

    const handleEditEvent = () => {
      setSelectedEvent(event);
      // Pre-fill form fields
      if (event.start) {
        const startDate = new Date(event.start);
        setEventStartDate(startDate.toISOString().split('T')[0]);
        if (!isAllDay) {
          setEventStartTime(startDate.toTimeString().slice(0, 5));
        }
      }
      if (event.end) {
        const endDate = new Date(event.end);
        setEventEndDate(endDate.toISOString().split('T')[0]);
        if (!isAllDay) {
          setEventEndTime(endDate.toTimeString().slice(0, 5));
        }
      }
      setEventTitle(event.title || '');
      setEventDescription(event.extendedProps?.description || '');
      setEventLocation(event.extendedProps?.location || '');
      setEventAllDay(isAllDay);

      // Load recurrence settings
      if (event.extendedProps?.recurrence) {
        setEventRecurrence(event.extendedProps.recurrence.frequency);
        setRecurrenceInterval(event.extendedProps.recurrence.interval || 1);
        if (event.extendedProps.recurrence.until) {
          setRecurrenceEndType('on');
          setRecurrenceEndDate(event.extendedProps.recurrence.until.split('T')[0]);
        } else if (event.extendedProps.recurrence.count) {
          setRecurrenceEndType('after');
          setRecurrenceCount(event.extendedProps.recurrence.count);
        } else {
          setRecurrenceEndType('never');
        }
      } else {
        setEventRecurrence('NONE');
        setRecurrenceEndType('never');
      }

      // Switch to edit view
      if (isInSplitView) {
        setCurrentView('split-create');
      } else {
        setCurrentView('create-event');
      }
    };

    const handleDeleteEvent = async () => {
      const isGoogleCalendarEvent = event.extendedProps?.source === 'google_calendar';
      const isRecurringEvent = event.extendedProps?.recurrence && event.extendedProps.recurrence.frequency !== 'NONE';

      // For recurring events, show a custom dialog to choose delete option
      if (isRecurringEvent) {
        const choice = await showRecurringDeleteDialog();
        if (!choice) {
          return; // User cancelled
        }

        // For now, we'll delete the entire series
        // In the future, we can implement single occurrence deletion
        const confirmMessage = isGoogleCalendarEvent
          ? 'Are you sure you want to delete this recurring event series? This will remove all occurrences from both Glide and Google Calendar.'
          : 'Are you sure you want to delete this recurring event series? This will remove all occurrences.';

        if (!window.confirm(confirmMessage)) {
          return;
        }
      } else {
        // Non-recurring event - simple confirmation
        const confirmMessage = isGoogleCalendarEvent
          ? 'Are you sure you want to delete this Google Calendar event? This will remove it from both Glide and Google Calendar.'
          : 'Are you sure you want to delete this event?';

        if (!window.confirm(confirmMessage)) {
          return;
        }
      }

      if (onDeleteEvent && event.id) {
        try {
          setDeleting(true);
          await onDeleteEvent(event.id);
          onClose();
        } catch (error) {
          console.error('Error deleting event:', error);

          const errorMessage = isGoogleCalendarEvent
            ? 'Failed to delete the event. It may have been removed from Glide but could still exist in Google Calendar. Please check Google Calendar and try again if needed.'
            : 'Failed to delete the event. Please try again.';

          alert(errorMessage);
        } finally {
          setDeleting(false);
        }
      }
    };

    // Helper function to show recurring event delete dialog
    const showRecurringDeleteDialog = (): Promise<'series' | null> => {
      return new Promise((resolve) => {
        // For now, we'll use a simple confirm dialog
        // In the future, this can be replaced with a custom modal
        const message = 'This is a recurring event.\n\nNote: Currently, only deleting the entire series is supported.\n\nClick OK to delete all occurrences, or Cancel to keep the event.';
        const result = window.confirm(message);
        resolve(result ? 'series' : null);
      });
    };
    
    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {isInSplitView && (
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                  aria-label="Back to list"
                >
                  <ArrowLeft className="w-5 h-5 text-[var(--text-secondary)]" />
                </button>
              )}
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getColorClass()}`}>
                <Calendar className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">{event.title || 'Untitled Event'}</h3>
                <div className="flex items-center space-x-2 flex-wrap">
                  <p className="text-sm text-[var(--text-secondary)]">
                    {event.extendedProps?.source === 'google_calendar' ? 'Google Calendar Event' : 'Personal Event'}
                  </p>
                  {event.extendedProps?.source === 'google_calendar' && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                      📅 Google
                    </span>
                  )}
                  {event.extendedProps?.recurrence && event.extendedProps.recurrence.frequency !== 'NONE' && (
                    <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs font-medium rounded-full flex items-center gap-1">
                      <Repeat className="w-3 h-3" />
                      Recurring
                    </span>
                  )}
                  {event.extendedProps?.source === 'internal' && event.extendedProps?.syncStatus && event.extendedProps.syncStatus !== 'local' && (
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      event.extendedProps.syncStatus === 'synced' ? 'bg-green-100 text-green-700' :
                      event.extendedProps.syncStatus === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                      event.extendedProps.syncStatus === 'failed' ? 'bg-red-100 text-red-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                      {event.extendedProps.syncStatus === 'synced' ? '✓ Synced' :
                       event.extendedProps.syncStatus === 'pending' ? '⏳ Syncing' :
                       event.extendedProps.syncStatus === 'failed' ? '⚠️ Sync Failed' :
                       '⚡ Conflict'}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {!isInSplitView && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5 text-[var(--text-secondary)]" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 bg-[var(--muted)]">
          {/* Date and Time */}
          <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
              <span className="text-sm font-medium text-[var(--text-primary)]">Date & Time</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--text-secondary)]">Start:</span>
                <span className="text-base text-[var(--text-primary)]">
                  {formatEventDate(event.start)}
                  {!isAllDay && event.start && (
                    <span className="ml-2 text-[var(--text-secondary)]">
                      at {formatEventTime(event.start)}
                    </span>
                  )}
                </span>
              </div>
              {event.end && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[var(--text-secondary)]">End:</span>
                  <span className="text-base text-[var(--text-primary)]">
                    {formatEventDate(event.end)}
                    {!isAllDay && (
                      <span className="ml-2 text-[var(--text-secondary)]">
                        at {formatEventTime(event.end)}
                      </span>
                    )}
                  </span>
                </div>
              )}
              {isAllDay && (
                <div className="mt-2">
                  <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                    All Day Event
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Recurrence */}
          {event.extendedProps?.recurrence && event.extendedProps.recurrence.frequency !== 'NONE' && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <Repeat className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Repeats</span>
              </div>
              <div className="space-y-1">
                <p className="text-base text-[var(--text-primary)]">
                  {event.extendedProps.recurrence.frequency === 'DAILY' &&
                    (event.extendedProps.recurrence.interval === 1 ? 'Daily' : `Every ${event.extendedProps.recurrence.interval} days`)}
                  {event.extendedProps.recurrence.frequency === 'WEEKLY' &&
                    (event.extendedProps.recurrence.interval === 1 ? 'Weekly' : `Every ${event.extendedProps.recurrence.interval} weeks`)}
                  {event.extendedProps.recurrence.frequency === 'MONTHLY' &&
                    (event.extendedProps.recurrence.interval === 1 ? 'Monthly' : `Every ${event.extendedProps.recurrence.interval} months`)}
                  {event.extendedProps.recurrence.frequency === 'YEARLY' &&
                    (event.extendedProps.recurrence.interval === 1 ? 'Yearly' : `Every ${event.extendedProps.recurrence.interval} years`)}
                </p>
                {event.extendedProps.recurrence.until && (
                  <p className="text-sm text-[var(--text-secondary)]">
                    Until {formatEventDate(event.extendedProps.recurrence.until)}
                  </p>
                )}
                {event.extendedProps.recurrence.count && (
                  <p className="text-sm text-[var(--text-secondary)]">
                    For {event.extendedProps.recurrence.count} occurrences
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Location */}
          {event.extendedProps?.location && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <MapPin className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Location</span>
              </div>
              <p className="text-base text-[var(--text-primary)]">{event.extendedProps.location}</p>
            </div>
          )}

          {/* Description */}
          {event.extendedProps?.description && (
            <div className="bg-[var(--card)] rounded-xl p-4 mb-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <FileText className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Description</span>
              </div>
              <p className="text-base text-[var(--text-primary)] whitespace-pre-wrap">
                {event.extendedProps.description}
              </p>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--card)]">
          {/* Recurring event warning */}
          {event.extendedProps?.recurrence && event.extendedProps.recurrence.frequency !== 'NONE' && (
            <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <div className="flex items-start gap-2">
                <Repeat className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-purple-800">
                  <strong>Recurring Event:</strong> Deleting this event will remove all occurrences in the series.
                </p>
              </div>
            </div>
          )}

          {event.extendedProps?.source === 'google_calendar' ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--text-secondary)] text-center">
                This is a Google Calendar event.
              </p>
              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={handleDeleteEvent}
                  disabled={deleting}
                  className="flex-1 py-3 border border-red-300 text-red-700 font-medium rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Event'
                  )}
                </button>
                <a
                  href="https://calendar.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors text-center inline-flex items-center justify-center"
                >
                  Open in Google Calendar
                  <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>
            </div>
          ) : (
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={handleDeleteEvent}
                disabled={deleting}
                className="flex-1 py-3 border border-red-300 text-red-700 font-medium rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Deleting...
                  </>
                ) : (
                  'Delete Event'
                )}
              </button>
              <button
                type="button"
                onClick={handleEditEvent}
                className="flex-1 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
              >
                Edit Event
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Render assignments list
  const renderAssignmentsList = (showActions = true) => {
    const userTimezone = getUserTimezone(settings.display);
    const formattedDate = formatDateForDisplay(selectedDate || '', {
      timezone: userTimezone,
      format: 'long'
    });

    // Helper function to format date consistently
    const formatDateForComparison = (dateInput: string | Date | null) => {
      if (!dateInput) return null;
      
      // Create date object
      const date = new Date(dateInput);
      
      // Check if the date is valid
      if (isNaN(date.getTime())) return null;
      
      // Use UTC methods to avoid timezone issues when comparing dates
      // But first, if it's a date-only string (no time), treat it as local date
      if (typeof dateInput === 'string' && dateInput.match(/^\d{4}-\d{2}-\d{2}$/)) {
        // This is a date-only string like "2023-12-20", treat as local date
        const [year, month, day] = dateInput.split('-');
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      }
      
      // For date-time strings, use local date extraction to match calendar behavior
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const dateAssignments = assignments.filter(assignment => {
      const assignmentDateStr = formatDateForComparison(assignment.due_at);
      return assignmentDateStr === selectedDate;
    });

    // Filter events for the selected date
    const dateEvents = events.filter(event => {
      const eventDateStr = formatDateForComparison(event.start);
      return eventDateStr === selectedDate;
    });

    const totalItems = dateAssignments.length + dateEvents.length;

    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Calendar className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {totalItems === 0 ? 'No Items' : 
                   totalItems === 1 ? '1 Item' : 
                   `${totalItems} Items`}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">{formattedDate}</p>
              </div>
            </div>
            {!showActions && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5 text-[var(--text-secondary)]" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--muted)]">
          {dateAssignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6">
              <div className="w-16 h-16 bg-[var(--muted)] rounded-full flex items-center justify-center mb-4">
                <Calendar className="w-8 h-8 text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                No items
              </h3>
              <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
                You don&apos;t have any assignments or events on this date.
              </p>
              {showActions && (
                <button
                  type="button"
                  onClick={handleAddEventFromList}
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Event</span>
                </button>
              )}
            </div>
          ) : (
            <div className="py-2">
              {dateAssignments.map((assignment, index) => {
                const typeInfo = getAssignmentTypeInfo(assignment);
                return (
                  <div key={assignment.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (showActions) {
                          handleAssignmentSelect(assignment);
                        } else {
                          // In split view, switch to assignment detail when clicking on assignment
                          if (selectedAssignment?.id !== assignment.id || currentView === 'split-event') {
                            setIsTransitioning(true);
                            setTimeout(() => {
                              setSelectedAssignment(assignment);
                              setSelectedEvent(null);
                              setCurrentView('split-assignment');
                              setTimeout(() => setIsTransitioning(false), 50);
                            }, 150);
                          }
                        }
                      }}
                      className={`w-full px-6 py-4 bg-[var(--card)] transition-all duration-200 ease-out flex items-center space-x-3 cursor-pointer ${
                        selectedAssignment?.id === assignment.id && !showActions && currentView === 'split-assignment'
                          ? 'bg-blue-50 border-r-2 border-blue-500'
                          : 'hover:bg-[var(--muted)]'
                      }`}
                    >
                      <div className={`w-10 h-10 bg-${typeInfo.color}-50 rounded-xl flex items-center justify-center flex-shrink-0`}>
                        {typeInfo.icon}
                      </div>
                      <div className="flex-1 text-left">
                        <h4 className="text-sm font-medium text-[var(--text-primary)] mb-0.5">
                          {assignment.name}
                        </h4>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {assignment.course_name || 'Unknown Course'}
                          {assignment.points_possible && (
                            <span className="ml-2">• {assignment.points_possible} pts</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        {getStatusBadge(assignment)}
                        {showActions && (
                          <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                        )}
                      </div>
                    </button>
                    {(index < dateAssignments.length - 1 || dateEvents.length > 0) && (
                      <div className="h-px bg-[var(--muted)] ml-16" />
                    )}
                  </div>
                );
              })}
              
              {/* Render Events */}
              {dateEvents.map((event, index) => {
                const isSelected = selectedEvent?.id === event.id;
                
                // Get event color styling - consistent blue for all user events
                const getEventColorInfo = () => {
                  return { bg: 'bg-blue-50', icon: 'text-blue-600', badge: 'bg-blue-100 text-blue-700' };
                };
                
                const colorInfo = getEventColorInfo();
                
                // Format event time for display
                const getEventTimeDisplay = () => {
                  if (event.allDay) return 'All day';
                  if (event.start) {
                    const startTime = new Date(event.start).toLocaleTimeString('en-US', { 
                      hour: 'numeric', 
                      minute: '2-digit', 
                      hour12: true 
                    });
                    if (event.end) {
                      const endTime = new Date(event.end).toLocaleTimeString('en-US', { 
                        hour: 'numeric', 
                        minute: '2-digit', 
                        hour12: true 
                      });
                      return `${startTime} - ${endTime}`;
                    }
                    return startTime;
                  }
                  return 'Event';
                };
                
                return (
                  <div key={`event-${event.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        if (showActions) {
                          // Navigate to event detail view
                          setSelectedEvent(event);
                          setSelectedAssignment(null);
                          setSlideDirection('right');
                          setCurrentView('split-event');
                        } else {
                          // In split view, switch to event detail when clicking on event
                          if (selectedEvent?.id !== event.id || currentView === 'split-assignment') {
                            setIsTransitioning(true);
                            setTimeout(() => {
                              setSelectedEvent(event);
                              setSelectedAssignment(null);
                              setCurrentView('split-event');
                              setTimeout(() => setIsTransitioning(false), 50);
                            }, 150);
                          }
                        }
                      }}
                      className={`w-full px-6 py-4 bg-[var(--card)] transition-all duration-200 ease-out flex items-center space-x-3 cursor-pointer ${
                        isSelected && !showActions && currentView === 'split-event'
                          ? 'bg-blue-50 border-r-2 border-blue-500'
                          : 'hover:bg-[var(--muted)]'
                      }`}
                    >
                      <div className={`w-10 h-10 ${colorInfo.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                        <Calendar className={`w-4 h-4 ${colorInfo.icon}`} />
                      </div>
                      <div className="flex-1 text-left">
                        <h4 className="text-sm font-medium text-[var(--text-primary)] mb-0.5">
                          {event.title}
                        </h4>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {getEventTimeDisplay()}
                          {event.extendedProps?.location && (
                            <span className="ml-2">• {event.extendedProps.location}</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 ${colorInfo.badge} text-xs font-medium rounded-full`}>
                          Personal
                        </span>
                        {showActions && (
                          <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                        )}
                      </div>
                    </button>
                    {index < dateEvents.length - 1 && (
                      <div className="h-px bg-[var(--muted)] ml-16" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {showActions && totalItems > 0 && (
          <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--card)]">
            <button
              type="button"
              onClick={handleAddEventFromList}
              className="w-full py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Event</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  if (!isOpen || !mounted) return null;

  // Determine modal width based on view
  const getModalClasses = () => {
    const isSplitView = currentView === 'split-assignment' || currentView === 'split-create' || currentView === 'split-event';
    
    if (isSplitView) {
      return 'max-w-6xl h-[65vh]'; // Wide for split view with fixed height
    }
    
    return 'max-w-2xl h-[65vh]'; // Normal width for single views with fixed height
  };

  // Render content based on current view
  const renderContent = () => {
    const baseTransition = 'transition-all duration-500 ease-out';
    
    switch (currentView) {
      case 'assignment-detail':
        return (
          <div className={`${baseTransition} h-full min-h-0`}>
            {selectedAssignment ? renderAssignmentDetail(selectedAssignment) : null}
          </div>
        );
      
      case 'create-event':
        return (
          <div className={`${baseTransition} h-full min-h-0`}>
            {renderCreateEventForm()}
          </div>
        );
      
      case 'date-assignments':
        return (
          <div className={`${baseTransition} h-full min-h-0`}>
            {renderAssignmentsList()}
          </div>
        );
      
      case 'event-detail':
        return (
          <div className={`${baseTransition} h-full min-h-0`}>
            {selectedEvent ? renderEventDetail(selectedEvent) : (
              <div className="p-6 text-center text-[var(--text-secondary)]">
                No event selected. Please try clicking on an event again.
              </div>
            )}
          </div>
        );
      
      case 'split-assignment':
        return (
          <div className="h-full relative overflow-hidden transition-all duration-500 ease-out">
            <div className="flex h-full">
              {/* List Panel - always visible on left */}
              <div className="w-1/2 border-r border-[var(--border)] flex-shrink-0">
                {renderAssignmentsList(false)}
              </div>
              {/* Detail Panel - slides in from right with smooth content transitions */}
              <div className={`w-1/2 flex-shrink-0 bg-[var(--card)] transition-all duration-500 ease-out ${
                slideDirection === 'right' ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
              }`}>
                <div className={`h-full transition-all duration-300 ease-out ${
                  isTransitioning ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                }`}>
                  {selectedAssignment && renderAssignmentDetail(selectedAssignment, true)}
                </div>
              </div>
            </div>
          </div>
        );
      
      case 'split-create':
        return (
          <div className="h-full relative overflow-hidden transition-all duration-500 ease-out">
            <div className="flex h-full">
              {/* List Panel - always visible on left */}
              <div className="w-1/2 border-r border-[var(--border)] flex-shrink-0">
                {renderAssignmentsList(false)}
              </div>
              {/* Create Panel - slides in from right */}
              <div className={`w-1/2 flex-shrink-0 bg-[var(--card)] transition-all duration-500 ease-out ${
                slideDirection === 'right' ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
              }`}>
                <div className="h-full transition-all duration-300 ease-out">
                  {renderCreateEventForm(true)}
                </div>
              </div>
            </div>
          </div>
        );
      
      case 'split-event':
        return (
          <div className="h-full relative overflow-hidden transition-all duration-500 ease-out">
            <div className="flex h-full">
              {/* List Panel - always visible on left */}
              <div className="w-1/2 border-r border-[var(--border)] flex-shrink-0">
                {renderAssignmentsList(false)}
              </div>
              {/* Event Detail Panel - slides in from right */}
              <div className={`w-1/2 flex-shrink-0 bg-[var(--card)] transition-all duration-500 ease-out ${
                slideDirection === 'right' ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
              }`}>
                <div className={`h-full transition-all duration-300 ease-out ${
                  isTransitioning ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                }`}>
                  {selectedEvent && renderEventDetail(selectedEvent, true)}
                </div>
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9000] flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`bg-[var(--card)] rounded-2xl shadow-2xl w-full overflow-hidden transition-all duration-500 ease-out transform-gpu ${getModalClasses()}`}
        onClick={(e) => e.stopPropagation()}
      >
        {renderContent()}
      </div>
    </div>,
    document.body
  );
}