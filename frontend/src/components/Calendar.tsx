'use client';

import React, { useState, useEffect, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { useAuth } from '../context/AuthContext';
import { calendarIntegrationService } from '../services/calendarIntegrationService';
import { assignmentService } from '../services/assignmentService';
import { CalendarModal } from './CalendarModal';
import { AddClassScheduleModal } from './AddClassScheduleModal';
import { Loader2, AlertCircle, CalendarPlus } from 'lucide-react';
import { auth } from '../config/firebase';
import { createLocalDateTimeString } from '../utils/dateUtils';

// Custom hook for mobile detection
function useIsMobile(breakpoint: number = 768) {
  // Initialize with actual window width if available (SSR-safe)
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < breakpoint;
    }
    return false;
  });

  useEffect(() => {
    // Initial check
    const checkMobile = () => {
      setIsMobile(window.innerWidth < breakpoint);
    };

    checkMobile();

    // Debounced resize handler
    let timeoutId: NodeJS.Timeout;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(checkMobile, 150);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeoutId);
    };
  }, [breakpoint]);

  return isMobile;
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

interface CalendarEvent {
  id: string;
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
    syncStatus?: 'synced' | 'pending' | 'failed' | 'conflict';
    // Assignment-specific properties
    type?: string;
    assignmentId?: string;
    courseId?: string;
    courseName?: string;
    courseCode?: string;
    points?: number;
    submissionTypes?: string[];
    htmlUrl?: string;
    dueAt?: Date;
    isAssignment?: boolean;
  };
}

interface RawAssignment {
  id: number;
  name: string;
  due_at: string | null;
  course_id?: number;
  course_name?: string;
  course_code?: string;
  description?: string;
  points_possible?: number | null;
  html_url?: string;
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

interface EventData {
  title: string;
  description?: string;
  location?: string;
  start: string;
  end?: string;
  allDay?: boolean;
  color: string;
}

interface CalendarProps {
  className?: string;
}

export default function Calendar({ className = '' }: CalendarProps) {
  const { user } = useAuth() as AuthContextType;
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [assignments, setAssignments] = useState<CalendarEvent[]>([]);

  const [rawAssignments, setRawAssignments] = useState<RawAssignment[]>([]); // Store raw assignment data
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalView, setModalView] = useState<'assignment-detail' | 'create-event' | 'date-assignments' | 'split-assignment' | 'split-create' | 'event-detail' | 'split-event'>('date-assignments');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<RawAssignment | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [viewedDateRange, setViewedDateRange] = useState<{ start: Date; end: Date } | null>(null);
  const [classScheduleModalOpen, setClassScheduleModalOpen] = useState(false);

  // Mobile detection
  const isMobile = useIsMobile(768);


  const loadEvents = useCallback(async (dateRange?: { start: Date; end: Date }) => {
    if (!user?.uid) return;

    try {
      setLoading(true);
      setError('');

      // Use provided date range or fall back to current month
      let startOfRange: Date;
      let endOfRange: Date;

      if (dateRange) {
        startOfRange = dateRange.start;
        endOfRange = dateRange.end;
      } else {
        const now = new Date();
        startOfRange = new Date(now.getFullYear(), now.getMonth(), 1);
        endOfRange = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      }

      const startDate = startOfRange.toISOString().split('T')[0];
      const endDate = endOfRange.toISOString().split('T')[0];

      // Get Firebase auth token
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();

      // Load merged events (internal + Google Calendar)
      const mergedEvents = await calendarIntegrationService.getEventsForDateRange(
        user.uid,
        startDate,
        endDate,
        token
      );

      setEvents(mergedEvents as CalendarEvent[]);
    } catch (error: unknown) {
      console.error('Error loading events:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (errorMessage.includes('Permission denied')) {
        setError('Permission denied. Please set up Firestore security rules for calendar_events collection.');
      } else {
        setError('Failed to load events: ' + errorMessage);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  const loadAssignments = useCallback(async () => {
    if (!user?.uid) return;

    try {
      // Use the improved assignment service with caching
      const userAssignments = await assignmentService.getUserAssignments(user.uid, false);
      setRawAssignments(userAssignments); // Store raw assignments for modal
      const formattedAssignments = assignmentService.formatAssignmentsForCalendar(userAssignments);
      setAssignments(formattedAssignments);
    } catch (error: unknown) {
      console.error('Error loading assignments:', error);
      // Don't set error state for assignments to avoid overriding event errors
    }
  }, [user?.uid]);

  // Load events and assignments when component mounts or user changes
  useEffect(() => {
    if (user?.uid) {
      loadEvents();
      loadAssignments();
    } else {
      setEvents([]);
      setAssignments([]);
      setLoading(false);
    }
  }, [user, loadEvents, loadAssignments]);




  interface DateClickArg {
    dateStr: string;
  }

  interface EventClickArg {
    event: {
      id: string;
      title: string;
      start: Date | null;
      end?: Date | null;
      allDay?: boolean;
      backgroundColor?: string;
      extendedProps?: Record<string, unknown>;
    };
  }


  const handleDateClick = (arg: DateClickArg) => {
    if (!user) {
      return;
    }

    
    // Check if there are assignments on this date
    const assignmentsOnDate = assignments.filter(assignment => {
      if (!assignment.start) return false;
      const assignmentDate = new Date(assignment.start);
      // Use local date formatting to avoid timezone issues
      const year = assignmentDate.getFullYear();
      const month = String(assignmentDate.getMonth() + 1).padStart(2, '0');
      const day = String(assignmentDate.getDate()).padStart(2, '0');
      const assignmentDateStr = `${year}-${month}-${day}`;
      return assignmentDateStr === arg.dateStr;
    });
    
    setSelectedDate(arg.dateStr);
    setSelectedAssignment(null);
    setSelectedEvent(null);
    
    // If there are assignments, show the date assignments modal
    if (assignmentsOnDate.length > 0) {
      setModalView('date-assignments');
    } else {
      // If no assignments on this date, open the create event modal
      setModalView('create-event');
    }
    setModalOpen(true);
  };

  const handleSelect = () => {
    // Do nothing on drag select for now
  };

  const handleEventClick = (arg: EventClickArg) => {
    // Convert FullCalendar event to our CalendarEvent format
    const calendarEvent: CalendarEvent = {
      id: arg.event.id,
      title: arg.event.title,
      start: arg.event.start ? arg.event.start.toISOString() : '',
      end: arg.event.end ? arg.event.end.toISOString() : undefined,
      allDay: arg.event.allDay,
      backgroundColor: arg.event.backgroundColor,
      extendedProps: arg.event.extendedProps as CalendarEvent['extendedProps']
    };

    const eventDate = calendarEvent.start ? new Date(calendarEvent.start) : null;
    const eventDateStr = eventDate ? 
      `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}-${String(eventDate.getDate()).padStart(2, '0')}` : 
      'no date';

    // Check if this is an assignment
    if (calendarEvent.extendedProps?.isAssignment) {
      // For assignments, find the full assignment data from rawAssignments to include submission/grade info
      const assignmentId = parseInt(calendarEvent.extendedProps.assignmentId || '0');
      const fullAssignmentData = rawAssignments.find(assignment => assignment.id === assignmentId);

      if (fullAssignmentData) {
        // Use the full assignment data which includes submission and grade_info
        setSelectedAssignment(fullAssignmentData);
      } else {
        // Fallback to creating minimal assignment data if not found in rawAssignments
        const assignmentData = {
          id: assignmentId,
          name: calendarEvent.title,
          due_at: calendarEvent.start,
          course_id: parseInt(calendarEvent.extendedProps.courseId || '0'),
          course_name: calendarEvent.extendedProps.courseName,
          course_code: calendarEvent.extendedProps.courseCode,
          description: calendarEvent.extendedProps.description,
          points_possible: calendarEvent.extendedProps.points,
          html_url: calendarEvent.extendedProps.htmlUrl,
          submission_types: calendarEvent.extendedProps.submissionTypes
        };
        setSelectedAssignment(assignmentData);
      }
      setSelectedEvent(null);
      setSelectedDate(eventDateStr);
      setModalView('assignment-detail');
    } else {
      // Show regular event modal for user-created events
      setSelectedEvent(calendarEvent);
      setSelectedAssignment(null);
      setSelectedDate(eventDateStr);
      setModalView('event-detail');
    }
    setModalOpen(true);
  };


  const handleDeleteEvent = async (eventId: string) => {
    if (!user?.uid) {
      throw new Error('User not authenticated');
    }

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();
      await calendarIntegrationService.deleteEvent(eventId, user.uid, token);
      await loadEvents(viewedDateRange || undefined);
    } catch (error) {
      console.error('Error deleting event:', error);
      throw error;
    }
  };

  const handleSaveEvent = async (eventData: EventData, syncToGoogle: boolean = false) => {
    if (!user?.uid) {
      throw new Error('User not authenticated');
    }

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();
      await calendarIntegrationService.createEvent(eventData, user.uid, token, syncToGoogle);
      await loadEvents(viewedDateRange || undefined);
    } catch (error) {
      console.error('Error creating event:', error);
      throw error;
    }
  };

  const handleEditEvent = async (eventId: string, eventData: EventData) => {
    if (!user?.uid) {
      throw new Error('User not authenticated');
    }

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();
      await calendarIntegrationService.updateEvent(eventId, eventData, user.uid, token);
      await loadEvents(viewedDateRange || undefined);

      // Update the selectedEvent with the new data
      if (selectedEvent && selectedEvent.id === eventId) {
        setSelectedEvent({
          ...selectedEvent,
          title: eventData.title,
          start: eventData.start,
          end: eventData.end,
          allDay: eventData.allDay,
          backgroundColor: eventData.color,
          extendedProps: {
            ...selectedEvent.extendedProps,
            description: eventData.description,
            location: eventData.location
          }
        });
      }
    } catch (error) {
      console.error('Error updating event:', error);
      throw error;
    }
  };


  const handleSyncData = async () => {
    if (!user?.uid) return;

    try {
      setSyncing(true);

      // Use the assignment service's force refresh method
      const freshAssignments = await assignmentService.refreshAssignments(user.uid);
      const formattedAssignments = assignmentService.formatAssignmentsForCalendar(freshAssignments);
      setAssignments(formattedAssignments);
    } catch (error) {
      console.error('Error refreshing assignments:', error);
      setError('Failed to refresh assignments: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setSyncing(false);
    }
  };

  // Helper function to get semester end date
  const getSemesterEndDate = () => {
    const now = new Date();
    const month = now.getMonth() + 1; // 1-12
    const year = now.getFullYear();

    if (month >= 8 && month <= 12) {
      // Fall semester: ends December 31
      return new Date(year, 11, 31, 23, 59, 59);
    } else {
      // Spring semester: ends May 31
      return new Date(year, 4, 31, 23, 59, 59);
    }
  };

  // Helper function to get next occurrence of a day
  const getNextDayOfWeek = (dayName: string, fromDate: Date = new Date()): Date => {
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const targetDay = daysOfWeek.indexOf(dayName);
    const currentDay = fromDate.getDay();

    let daysUntilTarget = targetDay - currentDay;
    if (daysUntilTarget <= 0) {
      daysUntilTarget += 7;
    }

    const nextDate = new Date(fromDate);
    nextDate.setDate(fromDate.getDate() + daysUntilTarget);
    return nextDate;
  };

  const handleSaveClassSchedules = async (schedules: Array<{
    courseId: number;
    courseName: string;
    courseCode: string;
    days: string[];
    startTime: string;
    endTime: string;
  }>) => {
    if (!user?.uid) return;

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();

      const semesterEndDate = getSemesterEndDate();

      // Create recurring events for each course
      for (const schedule of schedules) {
        // For each day the class meets
        for (const day of schedule.days) {
          // Get the first occurrence of this day
          const firstOccurrence = getNextDayOfWeek(day);

          // Format the date as YYYY-MM-DD
          const dateStr = firstOccurrence.toISOString().split('T')[0];

          // Create timezone-aware datetime strings
          const startDateTimeStr = createLocalDateTimeString(dateStr, schedule.startTime);
          const endDateTimeStr = createLocalDateTimeString(dateStr, schedule.endTime);

          // Create the recurring event
          const eventData = {
            title: `${schedule.courseCode}`,
            description: schedule.courseName,
            start: startDateTimeStr,
            end: endDateTimeStr,
            allDay: false,
            color: '#8b5cf6', // Purple color for class events
            recurrence: {
              frequency: 'WEEKLY' as const,
              interval: 1,
              until: semesterEndDate.toISOString()
            }
          };

          await calendarIntegrationService.createEvent(eventData, user.uid, token);
        }
      }

      // Reload events to show the new class schedules
      await loadEvents();
    } catch (error) {
      console.error('Error saving class schedules:', error);
      throw error;
    }
  };

  // Handle more link click to show date assignments modal
  const handleMoreLinkClick = (info: { date: Date }): string => {
    const dateString = info.date.toISOString().split('T')[0];
    setSelectedDate(dateString);
    setSelectedAssignment(null);
    setSelectedEvent(null);
    setModalView('date-assignments');
    setModalOpen(true);
    return 'popover'; // Return a string as expected by FullCalendar
  };

  // Show authentication message if user is not logged in
  if (!user) {
    return (
      <div className={`bg-[var(--white-grey)] rounded-lg shadow-sm border border-[var(--border)] p-6 ${className}`}>
        <div className="flex items-center justify-center h-96 bg-[var(--muted)] rounded-lg border-2 border-dashed border-[var(--border)]">
          <div className="text-center">
            <AlertCircle className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
            <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">Authentication Required</h3>
            <p className="text-[var(--secondary-color)]">Please log in to view and manage your calendar events.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`modern-calendar ${className}`}>
      {/* Header with Create Event Button */}
      <div className="flex justify-between items-center mb-4 md:mb-8">
        <div className="flex items-center gap-2 md:gap-4">
          {loading && <Loader2 className="w-4 h-4 md:w-5 md:h-5 animate-spin text-[var(--glide-blue)]" />}
          {error && (
            <div className="flex items-center gap-2 md:gap-3 text-red-600">
              <AlertCircle className="w-4 h-4 md:w-5 md:h-5" />
              <span className="text-xs md:text-sm font-medium hidden sm:inline">{error}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => setClassScheduleModalOpen(true)}
            className="flex items-center gap-2 px-3 py-2 md:px-5 md:py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer btn-radius-20"
            title="Add recurring class schedule"
          >
            <CalendarPlus className="w-4 h-4" />
            <span className="hidden md:inline">Add Class Schedule</span>
          </button>
          <button
            type="button"
            onClick={handleSyncData}
            disabled={syncing}
            className="flex items-center gap-2 px-3 py-2 md:px-5 md:py-2.5 text-sm font-medium text-[var(--secondary-color)] bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 cursor-pointer btn-radius-20"
          >
            {syncing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            )}
            <span className="hidden md:inline">{syncing ? 'Refreshing...' : 'Refresh Assignments'}</span>
          </button>
        </div>
      </div>

      {/* Custom CSS for FullCalendar */}
      <style dangerouslySetInnerHTML={{
        __html: `
          /* Modern Calendar */
          .modern-calendar {
            max-width: 100%;
            margin: 0 auto;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: linear-gradient(135deg, var(--card) 0%, var(--muted) 100%);
            border-radius: 24px;
            padding: 2rem;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
            border: 1px solid var(--border);
            transition: opacity 0.3s ease;
            isolation: isolate;
          }

          .modern-calendar .fc {
            font-family: inherit;
            height: 100%;
          }

          .modern-calendar .fc-view {
            height: 100%;
          }

          .modern-calendar .fc-toolbar {
            margin-bottom: 2rem;
            padding: 1rem 1.5rem;
            background: var(--muted);
            border-radius: 16px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
            border: 1px solid var(--border);
            display: flex;
            align-items: center;
          }

          .modern-calendar .fc-toolbar-chunk {
            display: flex;
            align-items: center;
            gap: 1rem;
          }

          .modern-calendar .fc-toolbar-title {
            font-size: 1.75rem;
            font-weight: 800;
            color: var(--text-primary);
            margin: 0;
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            letter-spacing: -0.025em;
            line-height: 1;
            display: flex;
            align-items: center;
          }

          /* Navigation buttons (prev, next, today) - styled as pill slider */
          .modern-calendar .fc-toolbar-chunk:first-child .fc-button-group {
            background: var(--muted);
            border-radius: 30px;
            padding: 0.375rem;
            border: 2px solid var(--border);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            display: flex;
            gap: 0;
            transition: opacity 0.2s ease;
            backdrop-filter: none !important;
            filter: none !important;
          }

          .modern-calendar .fc-toolbar-chunk:first-child .fc-button {
            background-color: transparent !important;
            border: 2px solid transparent !important;
            color: var(--text-primary) !important;
            border-radius: 25px !important;
            padding: 0.625rem 1.25rem;
            font-weight: 700;
            font-size: 0.875rem;
            letter-spacing: 0.025em;
            transition: background-color 0.2s ease, color 0.2s ease;
            box-shadow: none !important;
            margin: 0 2px;
            backdrop-filter: none !important;
            filter: none !important;
            cursor: pointer;
          }

          .modern-calendar .fc-toolbar-chunk:first-child .fc-button:hover {
            background: linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%) !important;
            color: var(--glide-blue) !important;
            backdrop-filter: none !important;
            filter: none !important;
          }

          .modern-calendar .fc-toolbar-chunk:first-child .fc-button:active,
          .modern-calendar .fc-toolbar-chunk:first-child .fc-button.fc-button-active {
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%) !important;
            color: white !important;
            border: 2px solid var(--glide-blue-20) !important;
            backdrop-filter: none !important;
            filter: none !important;
          }

          /* View selector buttons (month, week, day) - styled as slider */
          .modern-calendar .fc-toolbar-chunk:last-child .fc-button-group {
            background: var(--muted);
            border-radius: 30px;
            padding: 0.375rem;
            border: 2px solid var(--border);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            transition: opacity 0.2s ease;
            backdrop-filter: none !important;
            filter: none !important;
          }

          .modern-calendar .fc-toolbar-chunk:last-child .fc-button {
            background-color: transparent !important;
            border: none !important;
            color: var(--text-primary) !important;
            border-radius: 25px !important;
            padding: 0.625rem 1.25rem;
            font-weight: 700;
            font-size: 0.875rem;
            letter-spacing: 0.025em;
            transition: background-color 0.2s ease, color 0.2s ease;
            box-shadow: none !important;
            margin: 0 2px;
            backdrop-filter: none !important;
            filter: none !important;
            cursor: pointer;
          }

          .modern-calendar .fc-toolbar-chunk:last-child .fc-button:hover {
            background: linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%) !important;
            color: var(--glide-blue) !important;
            backdrop-filter: none !important;
            filter: none !important;
          }

          .modern-calendar .fc-toolbar-chunk:last-child .fc-button-active {
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%) !important;
            color: white !important;
            border: 2px solid var(--glide-blue-20) !important;
            backdrop-filter: none !important;
            filter: none !important;
          }

          .modern-calendar .fc-button:focus {
            box-shadow: 0 0 0 3px var(--glide-blue-20) !important;
            outline: none;
          }

          .modern-calendar .fc-daygrid-day {
            background-color: var(--card);
            border-color: var(--border);
            aspect-ratio: 1;
            transition: background-color 0.2s ease;
            position: relative;
            cursor: pointer;
          }

          .modern-calendar .fc-daygrid-day:hover {
            background-color: var(--glide-blue-10);
          }

          /* Style for days that have assignments */
          .modern-calendar .fc-daygrid-day.has-assignments {
            position: relative;
          }

          .modern-calendar .fc-daygrid-day.has-assignments:hover {
            background-color: var(--glide-blue-10);
            cursor: pointer;
          }

          .modern-calendar .fc-daygrid-day.has-assignments::after {
            content: '';
            position: absolute;
            bottom: 4px;
            right: 4px;
            width: 6px;
            height: 6px;
            background-color: var(--glide-blue);
            border-radius: 50%;
            opacity: 0.7;
          }


          .modern-calendar .fc-day-today {
            background: linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%) !important;
          }

          .modern-calendar .fc-event {
            border-radius: 12px;
            padding: 6px 10px;
            font-size: 0.75rem;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.2s ease, filter 0.2s ease;
            border: none;
            border-left: 4px solid var(--glide-blue);
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%);
            color: white;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          }

          .modern-calendar .fc-event:hover {
            filter: brightness(1.1);
            transform: translateY(-1px);
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
          }

          /* Assignment-specific event styles - subtle like UpcomingAssignments */
          .modern-calendar .fc-event.assignment-event {
            border: 1px solid;
            border-left-width: 3px;
            padding: 3px 6px;
            font-size: 0.65rem;
            font-weight: 500;
            line-height: 1.1;
            min-height: 16px;
            max-height: 20px;
            display: block !important;
            border-radius: 6px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
            /* Debug: Ensure assignment events are always visible */
            background: #fee2e2 !important;
            border-color: #f87171 !important;
            color: #7f1d1d !important;
            opacity: 1 !important;
            visibility: visible !important;
            position: relative !important;
            z-index: 1 !important;
            margin-bottom: 1px !important;
          }

          .modern-calendar .fc-event.assignment-event.overdue {
            background: #fef2f2 !important;
            border-color: #fecaca !important;
            border-left-color: #f87171 !important;
            color: #991b1b !important;
          }

          .modern-calendar .fc-event.assignment-event.due-soon {
            background: #fff7ed !important;
            border-color: #fed7aa !important;
            border-left-color: #fb923c !important;
            color: #9a3412 !important;
          }

          .modern-calendar .fc-event.assignment-event.submitted {
            background: #f0fdf4 !important;
            border-color: #bbf7d0 !important;
            border-left-color: #22c55e !important;
            color: #166534 !important;
          }

          .modern-calendar .fc-event.assignment-event.normal {
            background: #f8fafc !important;
            border-color: #e2e8f0 !important;
            border-left-color: #64748b !important;
            color: #475569 !important;
          }

          /* Better event title display */
          .modern-calendar .fc-event.assignment-event .fc-event-title {
            font-size: 0.65rem;
            font-weight: 500;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            text-shadow: none;
          }

          .modern-calendar .fc-daygrid-day-events {
            margin-top: 0.5rem;
            padding: 0 0.25rem;
            flex-grow: 1;
            display: flex;
            flex-direction: column;
            gap: 1px;
          }

          .modern-calendar .fc-daygrid-event {
            margin-bottom: 1px;
            border-radius: 6px;
            overflow: hidden;
            transition: opacity 0.2s ease, transform 0.2s ease;
          }

          .modern-calendar .fc-daygrid-event:hover {
            transform: translateY(-1px);
            opacity: 0.95;
          }

          .modern-calendar .fc-event-title {
            font-weight: 700;
            font-size: 0.75rem;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
            line-height: 1.2;
          }

          .modern-calendar .fc-event-time {
            font-weight: 600;
            font-size: 0.7rem;
            opacity: 0.95;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
          }

          .modern-calendar .fc-col-header-cell {
            background: var(--muted);
            font-weight: 700;
            color: var(--text-primary);
            padding: 1.25rem 0;
            border-color: var(--border);
            font-size: 0.875rem;
            letter-spacing: 0.025em;
            text-transform: uppercase;
          }

          /* Week/Day View Column Headers - Better Alignment */
          .modern-calendar .fc-timegrid .fc-col-header-cell {
            padding: 1rem;
            text-align: center;
          }

          .modern-calendar .fc-timegrid .fc-col-header-cell-cushion {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 0.25rem;
            padding: 0.5rem;
          }

          /* Highlight Today's Column Header */
          .modern-calendar .fc-timegrid .fc-day-today.fc-col-header-cell {
            background: linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%) !important;
            color: var(--glide-blue);
            font-weight: 800;
          }

          .modern-calendar .fc-scrollgrid {
            border: 1px solid var(--border);
            border-radius: 20px;
            overflow: hidden;
            background: var(--card);
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            width: 100%;
          }

          /* Month view scrollgrid should fill container */
          .modern-calendar .fc-dayGridMonth-view .fc-scrollgrid {
            height: 100%;
            background: var(--card);
          }

          .modern-calendar .fc-dayGridMonth-view .fc-scrollgrid-section {
            height: 100%;
          }

          .modern-calendar .fc-dayGridMonth-view .fc-scrollgrid-section-body {
            height: 100%;
          }

          .modern-calendar .fc-dayGridMonth-view .fc-scroller-harness {
            height: 100%;
          }

          .modern-calendar .fc-scrollgrid-section > * {
            border-color: var(--border);
          }

          .modern-calendar .fc-daygrid-day-number {
            color: var(--text-primary);
            font-weight: 600;
            padding: 1rem;
            font-size: 0.875rem;
            transition: all 0.2s ease;
          }

          .modern-calendar .fc-day-today .fc-daygrid-day-number {
            color: var(--glide-blue);
            font-weight: 700;
            font-size: 1rem;
          }

          .modern-calendar .fc-day-other .fc-daygrid-day-number {
            color: var(--text-tertiary);
            opacity: 0.4;
          }

          .modern-calendar .fc-daygrid-day-frame {
            min-height: 120px;
            aspect-ratio: 1;
            width: 100%;
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            align-items: stretch;
            overflow: hidden;
          }

          .modern-calendar .fc-more-link {
            color: var(--glide-blue);
            font-weight: 700;
            font-size: 0.7rem;
            padding: 3px 8px;
            border-radius: 10px;
            background: linear-gradient(135deg, var(--glide-blue-10) 0%, var(--glide-blue-20) 100%);
            border: 1.5px solid var(--glide-blue-30);
            transition: all 0.2s ease;
            cursor: pointer;
            margin: 2px 0;
            text-align: center;
            min-height: 16px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 1px 3px rgba(8, 145, 178, 0.2);
          }

          .modern-calendar .fc-more-link:hover {
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%);
            color: white;
            text-decoration: none;
            transform: translateY(-1px);
            box-shadow: 0 2px 6px rgba(8, 145, 178, 0.3);
          }


          .modern-calendar .fc-popover {
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
            position: absolute !important;
            left: -9999px !important;
            top: -9999px !important;
          }

          .modern-calendar .fc-popover-header {
            background: linear-gradient(135deg, var(--glide-blue) 0%, var(--blue-accent-hover) 100%);
            border-bottom: 1px solid var(--border);
            padding: 1rem 1.25rem;
            font-weight: 700;
            color: white;
            border-radius: 16px 16px 0 0;
          }

          /* Custom button radius classes */
          .btn-radius-25 {
            border-radius: 25px;
          }

          .btn-radius-20 {
            border-radius: 20px;
          }

          /* ========================================
             WEEK & DAY VIEW - APPLE-INSPIRED DESIGN
             ======================================== */

          /* VIEW STRUCTURE */
          .modern-calendar .fc-timeGridWeek-view,
          .modern-calendar .fc-timeGridDay-view {
            background: var(--card);
          }

          .modern-calendar .fc-timeGridWeek-view .fc-view-harness,
          .modern-calendar .fc-timeGridDay-view .fc-view-harness {
            min-height: 800px;
            height: 800px;
          }

          /* GRID CONTAINER */
          .modern-calendar .fc-timeGridWeek-view .fc-scrollgrid,
          .modern-calendar .fc-timeGridDay-view .fc-scrollgrid {
            border: none !important;
            border-radius: 0 !important;
            background: var(--card) !important;
          }

          /* SCROLLBAR - MINIMAL APPLE STYLE */
          .modern-calendar .fc-timeGridWeek-view .fc-scroller::-webkit-scrollbar,
          .modern-calendar .fc-timeGridDay-view .fc-scroller::-webkit-scrollbar {
            width: 8px;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-scroller::-webkit-scrollbar-track,
          .modern-calendar .fc-timeGridDay-view .fc-scroller::-webkit-scrollbar-track {
            background: transparent;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-scroller::-webkit-scrollbar-thumb,
          .modern-calendar .fc-timeGridDay-view .fc-scroller::-webkit-scrollbar-thumb {
            background: var(--muted);
            border-radius: 4px;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-scroller::-webkit-scrollbar-thumb:hover,
          .modern-calendar .fc-timeGridDay-view .fc-scroller::-webkit-scrollbar-thumb:hover {
            background: var(--text-tertiary);
          }

          /* TIME AXIS - CLEAN & MINIMAL */
          .modern-calendar .fc-timegrid-axis {
            width: 50px !important;
            min-width: 50px !important;
            background: var(--card) !important;
            border-right: 1px solid var(--border) !important;
          }

          .modern-calendar .fc-timegrid-slot-label {
            vertical-align: top !important;
            padding-top: 8px !important;
          }

          .modern-calendar .fc-timegrid-slot-label-cushion {
            text-align: right !important;
            padding-right: 12px !important;
            font-size: 11px !important;
            color: var(--text-tertiary) !important;
            font-weight: 400 !important;
            letter-spacing: 0.01em !important;
          }

          /* TIME SLOTS - HOURLY WITH BETTER HEIGHT */
          .modern-calendar .fc-timegrid-slot {
            height: 60px !important;
            border-bottom: 1px solid var(--border) !important;
          }

          .modern-calendar .fc-timegrid-slot:hover {
            background: var(--muted) !important;
          }

          /* GRID LINES */
          .modern-calendar .fc-timegrid-col {
            border-left: 1px solid var(--border) !important;
            border-right: none !important;
          }

          .modern-calendar .fc-timegrid-col.fc-day-today {
            background: var(--glide-blue-10) !important;
          }

          /* COLUMN HEADERS - APPLE STYLE */
          .modern-calendar .fc-timeGridWeek-view .fc-col-header-cell,
          .modern-calendar .fc-timeGridDay-view .fc-col-header-cell {
            background: var(--card) !important;
            border-bottom: 1px solid var(--border) !important;
            border-right: 1px solid var(--border) !important;
            padding: 12px 8px !important;
            text-align: center !important;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-col-header-cell-cushion,
          .modern-calendar .fc-timeGridDay-view .fc-col-header-cell-cushion {
            font-size: 11px !important;
            font-weight: 600 !important;
            color: var(--text-secondary) !important;
            text-transform: uppercase !important;
            letter-spacing: 0.05em !important;
          }

          .modern-calendar .fc-col-header-cell.fc-day-today {
            background: var(--glide-blue-10) !important;
          }

          .modern-calendar .fc-col-header-cell.fc-day-today .fc-col-header-cell-cushion {
            color: var(--glide-blue) !important;
          }

          /* EVENTS - IMPROVED VISIBILITY */
          .modern-calendar .fc-timegrid-event-harness {
            margin: 0 2px !important;
          }

          .modern-calendar .fc-timegrid-event {
            border: none !important;
            border-radius: 6px !important;
            padding: 8px 10px !important;
            margin: 0 !important;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1) !important;
            cursor: pointer !important;
            overflow: hidden !important;
            min-height: 40px !important;
          }

          .modern-calendar .fc-timegrid-event:hover {
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15) !important;
            transform: translateY(-1px);
          }

          .modern-calendar .fc-timegrid-event .fc-event-main {
            padding: 0 !important;
          }

          /* INTERNAL EVENTS */
          .modern-calendar .fc-timegrid-event.internal-calendar-event {
            background: var(--glide-blue) !important;
            color: #ffffff !important;
          }

          /* GOOGLE CALENDAR EVENTS */
          .modern-calendar .fc-timegrid-event.google-calendar-event {
            background: var(--glide-blue-10) !important;
            color: var(--glide-blue) !important;
          }

          .modern-calendar .fc-timegrid-event.google-calendar-event * {
            color: var(--glide-blue) !important;
          }

          /* ASSIGNMENT STATUS COLORS - SUBTLE */
          .modern-calendar .fc-timegrid-event.assignment-event.submitted {
            background: #d1fae5 !important;
            color: #065f46 !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.submitted * {
            color: #065f46 !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.overdue {
            background: #fee2e2 !important;
            color: #991b1b !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.overdue * {
            color: #991b1b !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.due-soon {
            background: #fed7aa !important;
            color: #9a3412 !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.due-soon * {
            color: #9a3412 !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.normal {
            background: #f1f5f9 !important;
            color: #475569 !important;
          }

          .modern-calendar .fc-timegrid-event.assignment-event.normal * {
            color: #475569 !important;
          }

          /* EVENT TEXT - READABLE TYPOGRAPHY */
          .modern-calendar .fc-timegrid-event .fc-event-time {
            font-size: 12px !important;
            font-weight: 600 !important;
            display: block !important;
            margin-bottom: 4px !important;
            opacity: 0.9 !important;
          }

          .modern-calendar .fc-timegrid-event .fc-event-title {
            font-size: 14px !important;
            font-weight: 500 !important;
            line-height: 1.4 !important;
            display: block !important;
            white-space: normal !important;
            overflow: visible !important;
          }

          /* NOW INDICATOR - SUBTLE */
          .modern-calendar .fc-timegrid-now-indicator-line {
            border-top: 1px solid #ef4444 !important;
            opacity: 1 !important;
          }

          .modern-calendar .fc-timegrid-now-indicator-arrow {
            border-color: #ef4444 !important;
            border-width: 5px !important;
          }

          /* ALL-DAY SECTION */
          .modern-calendar .fc-timegrid-divider {
            background: var(--border) !important;
            height: 1px !important;
          }

          /* All-Day Slot Styling - ONLY for week/day views */
          .modern-calendar .fc-timeGridWeek-view .fc-timegrid-axis-frame,
          .modern-calendar .fc-timeGridDay-view .fc-timegrid-axis-frame {
            justify-content: center !important;
          }

          /* All-day section header text - ONLY for week/day views */
          .modern-calendar .fc-timeGridWeek-view .fc-timegrid-axis-cushion,
          .modern-calendar .fc-timeGridDay-view .fc-timegrid-axis-cushion {
            font-size: 10px !important;
            color: var(--text-secondary) !important;
            font-weight: 600 !important;
            text-transform: uppercase !important;
            letter-spacing: 0.05em !important;
            padding: 4px 8px !important;
          }

          /* All-day slot - grow naturally, only scroll when exceeding threshold */
          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-body,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-body {
            max-height: 120px !important;
            overflow-y: auto !important;
            min-height: 0 !important;
          }

          /* Remove FullCalendar's default height constraints on all-day section */
          .modern-calendar .fc-timeGridWeek-view .fc-scrollgrid-section-liquid,
          .modern-calendar .fc-timeGridDay-view .fc-scrollgrid-section-liquid {
            height: auto !important;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-scroller-harness-liquid,
          .modern-calendar .fc-timeGridDay-view .fc-scroller-harness-liquid {
            height: auto !important;
            min-height: 0 !important;
          }

          /* Style scrollbar for all-day section - minimal and subtle */
          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-body::-webkit-scrollbar,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-body::-webkit-scrollbar {
            width: 6px;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-body::-webkit-scrollbar-track,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-body::-webkit-scrollbar-track {
            background: transparent;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-body::-webkit-scrollbar-thumb,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-body::-webkit-scrollbar-thumb {
            background: var(--muted);
            border-radius: 3px;
          }

          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-body::-webkit-scrollbar-thumb:hover,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-body::-webkit-scrollbar-thumb:hover {
            background: var(--text-tertiary);
          }

          /* All-day events in week/day view */
          .modern-calendar .fc-timeGridWeek-view .fc-daygrid-event,
          .modern-calendar .fc-timeGridDay-view .fc-daygrid-event {
            border-radius: 4px !important;
            font-size: 11px !important;
            padding: 2px 6px !important;
            margin: 1px 2px !important;
          }

          /* ========================================
             END APPLE-INSPIRED DESIGN
             ======================================== */

          /* ========================================
             MONTH VIEW - PRESERVE FLEXIBLE HEIGHT
             ======================================== */

          .modern-calendar .fc-dayGridMonth-view .fc-view-harness {
            height: auto !important;
            min-height: auto !important;
          }

          .modern-calendar .fc-dayGridMonth-view .fc-scrollgrid {
            height: 100% !important;
            background: var(--card) !important;
          }

          .modern-calendar .fc-dayGridMonth-view {
            background: var(--card) !important;
            min-height: 500px !important;
          }

          .modern-calendar .fc-dayGridMonth-view .fc-daygrid-body {
            background: var(--card) !important;
          }

          /* ========================================
             END MONTH VIEW
             ======================================== */

          /* Responsive design for screens with height ≤865px */
          @media screen and (max-height: 865px) {
            /* Reduce overall calendar padding */
            .modern-calendar {
              padding: 1rem;
            }

            /* Reduce toolbar margin and padding */
            .modern-calendar .fc-toolbar {
              margin-bottom: 1rem;
              padding: 0.75rem 1rem;
            }

            /* Reduce day frame minimum height */
            .modern-calendar .fc-daygrid-day-frame {
              min-height: 80px;
            }

            /* Reduce day number padding significantly */
            .modern-calendar .fc-daygrid-day-number {
              padding: 0.25rem 0.5rem;
              font-size: 0.8rem;
            }

            /* Reduce today's day number font size */
            .modern-calendar .fc-day-today .fc-daygrid-day-number {
              font-size: 0.875rem;
            }

            /* Reduce day events container spacing - eliminate top margin and reduce padding */
            .modern-calendar .fc-daygrid-day-events {
              margin-top: 0;
              padding: 0 0.125rem;
              gap: 0.5px;
            }

            /* Ensure day frame has minimal internal spacing */
            .modern-calendar .fc-daygrid-day-frame {
              padding: 0;
            }

            /* Reduce any internal spacing in day top area */
            .modern-calendar .fc-daygrid-day-top {
              margin-bottom: 0;
            }

            /* Make assignment events more compact */
            .modern-calendar .fc-event.assignment-event {
              padding: 2px 4px;
              font-size: 0.6rem;
              min-height: 14px;
              max-height: 18px;
              line-height: 1;
            }

            /* Make Google Calendar events more compact - identical to assignments */
            .modern-calendar .fc-event.google-calendar-event {
              padding: 2px 4px;
              font-size: 0.6rem;
              min-height: 14px;
              max-height: 18px;
              line-height: 1;
            }

            /* Reduce event title font size */
            .modern-calendar .fc-event.assignment-event .fc-event-title {
              font-size: 0.6rem;
              line-height: 1;
            }

            /* Reduce Google Calendar event title font size */
            .modern-calendar .fc-event.google-calendar-event .fc-event-title {
              font-size: 0.6rem;
              line-height: 1;
            }

            /* Make regular events more compact too */
            .modern-calendar .fc-event {
              padding: 4px 6px;
              font-size: 0.7rem;
            }

            /* Reduce event margins */
            .modern-calendar .fc-daygrid-event {
              margin-bottom: 0.5px;
            }

            /* Make more link more compact */
            .modern-calendar .fc-more-link {
              font-size: 0.65rem;
              padding: 2px 6px;
              min-height: 14px;
              margin: 1px 0;
            }

            /* Reduce column header padding */
            .modern-calendar .fc-col-header-cell {
              padding: 0.75rem 0;
              font-size: 0.8rem;
            }

            /* Reduce toolbar title size */
            .modern-calendar .fc-toolbar-title {
              font-size: 1.5rem;
            }

            /* Make navigation and view buttons more compact */
            .modern-calendar .fc-toolbar-chunk:first-child .fc-button,
            .modern-calendar .fc-toolbar-chunk:last-child .fc-button {
              padding: 0.5rem 1rem;
              font-size: 0.8rem;
            }
          }

          /* Mobile Responsive Design - Width-based */
          @media screen and (max-width: 768px) {
            /* Hide month view button completely on mobile */
            .modern-calendar .fc-dayGridMonth-button {
              display: none !important;
            }

            /* Compact calendar padding */
            .modern-calendar {
              padding: 0.75rem;
              border-radius: 16px;
            }

            /* Toolbar adjustments */
            .modern-calendar .fc-toolbar {
              margin-bottom: 1rem;
              padding: 0.75rem 0.5rem;
              flex-wrap: wrap;
              gap: 0.5rem;
              display: flex;
              align-items: center;
            }

            /* Toolbar title - smaller and centered */
            .modern-calendar .fc-toolbar-title {
              font-size: 1.125rem;
              letter-spacing: -0.015em;
              line-height: 1;
              display: flex;
              align-items: center;
            }

            /* Navigation buttons - more compact */
            .modern-calendar .fc-toolbar-chunk:first-child .fc-button-group {
              padding: 0.25rem;
              border-width: 1px;
            }

            .modern-calendar .fc-toolbar-chunk:first-child .fc-button {
              padding: 0.5rem 0.875rem;
              font-size: 0.75rem;
              margin: 0 1px;
            }

            /* View selector buttons - more compact */
            .modern-calendar .fc-toolbar-chunk:last-child .fc-button-group {
              padding: 0.25rem;
              border-width: 1px;
            }

            .modern-calendar .fc-toolbar-chunk:last-child .fc-button {
              padding: 0.5rem 0.75rem;
              font-size: 0.75rem;
            }

            /* Week view optimizations */
            .modern-calendar .fc-timegrid-slot {
              height: 3rem;
            }

            .modern-calendar .fc-timegrid-slot-label {
              font-size: 0.7rem;
              padding: 0 0.25rem;
            }

            /* Column headers in week view */
            .modern-calendar .fc-col-header-cell {
              padding: 0.5rem 0.25rem;
              font-size: 0.75rem;
            }

            /* Day view optimizations */
            .modern-calendar .fc-timeGridDay-view .fc-col-header-cell {
              padding: 0.75rem 0.5rem;
            }

            /* Event styling for mobile */
            .modern-calendar .fc-timegrid-event {
              font-size: 0.7rem;
              padding: 2px 4px;
            }

            .modern-calendar .fc-event-title {
              font-size: 0.7rem;
            }

            .modern-calendar .fc-event-time {
              font-size: 0.65rem;
            }

            /* Scrollgrid border radius */
            .modern-calendar .fc-scrollgrid {
              border-radius: 12px;
            }

            /* Reduce now indicator thickness */
            .modern-calendar .fc-timegrid-now-indicator-line {
              border-top-width: 1px;
            }
          }

          /* Extra small mobile devices */
          @media screen and (max-width: 480px) {
            .modern-calendar {
              padding: 0.5rem;
            }

            .modern-calendar .fc-toolbar {
              padding: 0.5rem 0.25rem;
            }

            .modern-calendar .fc-toolbar-title {
              font-size: 1rem;
            }

            .modern-calendar .fc-toolbar-chunk:first-child .fc-button,
            .modern-calendar .fc-toolbar-chunk:last-child .fc-button {
              padding: 0.375rem 0.625rem;
              font-size: 0.7rem;
            }

            /* Hide "today" button text on very small screens */
            .modern-calendar .fc-today-button {
              font-size: 0;
              padding: 0.375rem 0.5rem;
            }

            .modern-calendar .fc-today-button::after {
              content: "•";
              font-size: 1.25rem;
            }

            /* More compact time slots */
            .modern-calendar .fc-timegrid-slot {
              height: 2.5rem;
            }

            .modern-calendar .fc-timegrid-slot-label {
              font-size: 0.65rem;
            }

            /* Smaller column headers */
            .modern-calendar .fc-col-header-cell {
              padding: 0.375rem 0.125rem;
              font-size: 0.7rem;
            }
          }

          /* Google Calendar Event Styling - Identical to assignment events */
          .modern-calendar .fc-event.google-calendar-event {
            border: 1px solid;
            border-left-width: 3px;
            padding: 3px 6px;
            font-size: 0.65rem;
            font-weight: 500;
            line-height: 1.1;
            min-height: 16px;
            max-height: 20px;
            display: flex;
            align-items: center;
            border-radius: 6px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
            /* Google Calendar specific colors */
            background: var(--glide-blue-10) !important;
            border-color: var(--glide-blue-20) !important;
            border-left-color: var(--glide-blue) !important;
            color: var(--glide-blue) !important;
          }

          /* Override FullCalendar's default white text color for Google Calendar events */
          .modern-calendar .fc-event.google-calendar-event .fc-event-title,
          .modern-calendar .fc-event.google-calendar-event .fc-event-time {
            color: var(--glide-blue) !important;
          }

          /* Google Calendar event title styling */
          .modern-calendar .fc-event.google-calendar-event .fc-event-title {
            font-size: 0.65rem;
            font-weight: 500;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            text-shadow: none;
          }

          /* Internal Event Styling */
          .internal-calendar-event {
            background: var(--glide-blue) !important;
            border: 1px solid var(--glide-blue) !important;
          }

          /* Sync Status Indicators */
          .sync-pending::after {
            content: "⏳";
            position: absolute;
            top: 2px;
            right: 2px;
            font-size: 0.6rem;
            opacity: 0.7;
          }

          .sync-failed::after {
            content: "⚠️";
            position: absolute;
            top: 2px;
            right: 2px;
            font-size: 0.6rem;
            opacity: 0.8;
          }

          .sync-conflict::after {
            content: "⚡";
            position: absolute;
            top: 2px;
            right: 2px;
            font-size: 0.6rem;
            opacity: 0.8;
          }
        `
      }} />

      <FullCalendar
        key={isMobile ? 'mobile' : 'desktop'}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={isMobile ? "timeGridWeek" : "dayGridMonth"}
        timeZone="local"
        headerToolbar={{
          left: isMobile ? 'prev,next' : 'prev,next today',
          center: 'title',
          right: isMobile ? 'timeGridWeek,timeGridDay' : 'dayGridMonth,timeGridWeek,timeGridDay'
        }}
        events={[...events, ...assignments]}
        dateClick={handleDateClick}
        eventClick={handleEventClick}
        select={handleSelect}

        /* LAYOUT CONFIGURATION */
        height="auto"
        aspectRatio={isMobile ? 1.0 : 1.6}

        /* MONTH VIEW SETTINGS */
        dayMaxEvents={3}
        moreLinkClick={handleMoreLinkClick}
        fixedWeekCount={false}

        /* TIME GRID (WEEK/DAY) SETTINGS - APPLE STYLE */
        slotDuration="01:00:00"
        slotLabelInterval="01:00:00"
        slotMinTime="00:00:00"
        slotMaxTime="24:00:00"
        scrollTime="07:00:00"
        slotLabelFormat={{
          hour: 'numeric',
          minute: undefined,
          omitZeroMinute: true,
          meridiem: false,
          hour12: false
        }}
        allDaySlot={true}
        expandRows={false}
        dayHeaderFormat={{ weekday: 'short', day: 'numeric' }}

        /* EVENT DISPLAY */
        eventDisplay="block"
        displayEventTime={true}
        eventTimeFormat={{
          hour: 'numeric',
          minute: '2-digit',
          omitZeroMinute: true,
          hour12: true
        }}
        eventMinHeight={50}
        eventShortHeight={50}

        /* INTERACTION */
        stickyHeaderDates={true}
        eventConstraint={{
          start: '00:00:00',
          end: '24:00:00'
        }}
        businessHours={false}
        nowIndicator={true}
        selectable={true}
        selectMirror={true}
        datesSet={(dateInfo) => {
          // Track the viewed date range and reload events for the new month
          const newRange = { start: dateInfo.start, end: dateInfo.end };
          setViewedDateRange(newRange);
          loadEvents(newRange);
        }}
        dayPopoverFormat={{ month: 'long', day: 'numeric', year: 'numeric' }}
        eventClassNames={(arg) => {
          const event = arg.event;
          const source = event.extendedProps?.source;
          const syncStatus = event.extendedProps?.syncStatus;

          const classes = ['calendar-event'];

          // Add source-based classes
          if (source === 'google_calendar') {
            classes.push('google-calendar-event');
          } else if (source === 'internal') {
            classes.push('internal-calendar-event');
          } else {
            // Default to internal for backwards compatibility
            classes.push('internal-calendar-event');
          }

          // Add sync status classes for internal events
          if (source === 'internal' && syncStatus) {
            if (syncStatus === 'pending') {
              classes.push('sync-pending');
            } else if (syncStatus === 'failed') {
              classes.push('sync-failed');
            } else if (syncStatus === 'conflict') {
              classes.push('sync-conflict');
            }
          }

          // Add assignment class and status if it's an assignment
          if (event.extendedProps?.isAssignment) {
            classes.push('assignment-event');

            // Add assignment status classes (now available in extendedProps)
            const isSubmitted = event.extendedProps?.isSubmitted;
            const isOverdue = event.extendedProps?.isOverdue;
            const isDueSoon = event.extendedProps?.isDueSoon;

            if (isSubmitted) {
              classes.push('submitted');
            } else if (isOverdue) {
              classes.push('overdue');
            } else if (isDueSoon) {
              classes.push('due-soon');
            } else {
              classes.push('normal');
            }
          }

          return classes;
        }}
      />

      {/* Unified Calendar Modal */}
      <CalendarModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        view={modalView}
        selectedDate={selectedDate}
        selectedAssignment={selectedAssignment}
        selectedEvent={selectedEvent}
        assignments={rawAssignments}
        events={events}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onEditEvent={handleEditEvent}
      />

      {/* Add Class Schedule Modal */}
      {user?.uid && (
        <AddClassScheduleModal
          isOpen={classScheduleModalOpen}
          onClose={() => setClassScheduleModalOpen(false)}
          onSave={handleSaveClassSchedules}
          userId={user.uid}
        />
      )}
    </div>
  );
}

