'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { WeeklyPlanModal } from '../../components/WeeklyPlanModal';
import { CurrentWeeklyPlanModal } from '../../components/CurrentWeeklyPlanModal';
import { AddTodoModal } from '../../components/AddTodoModal';
import { CustomPromptsModal } from '../../components/CustomPromptsModal';
import { Button } from '../../components/ui/button';
import { LoadingDots } from '../../components/LoadingDots';

import WeeklyCalendar from '../../components/WeeklyCalendar';
import { EditPlanModal } from '../../components/EditPlanModal';

import { todoService } from '../../services/todoService';
import { weeklyPlanService } from '../../services/weeklyPlanService';
import { getAllAssignmentsData } from '../../services/api';
import { Plus, Calendar, Sparkles, CheckCircle, Circle, Clock, AlertCircle, ExternalLink, Settings, RefreshCw, MousePointer, X, Eye, EyeOff, Trash2, Edit3 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getAssignmentStatus as getAssignmentStatusUtil } from '../../utils/assignmentUtils';
import type { RelatedAssignment } from '@/types/planning';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout?: () => Promise<void>;
}

// Define the todo item interface for Goals & Tasks
export interface TodoItem {
  id: string;
  userId: string;
  title: string;
  description?: string;
  completed: boolean;
  dueDate?: string;
  priority: 'low' | 'medium' | 'high';
  type: 'custom';
  source?: string;
  weeklyPlanId?: string;
  plannedDay?: string;
  plannedDate?: string;
  estimatedHours?: number;
  relatedAssignment?: RelatedAssignment;
  createdAt: string;
  updatedAt: string;
}

// Define weekly plan task interface
interface WeeklyPlanTask {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  plannedDay?: string;
  plannedDate?: string;
  estimatedHours?: number;
  priority: 'high' | 'medium' | 'low';
  relatedAssignment?: RelatedAssignment;
}

// Define assignment interface for Week at a Glance
interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  points_possible?: number | null;
  html_url?: string;
  course_name?: string;
  course_code?: string;
  course_id?: number;
  submission?: {
    submitted_at?: string;
    score?: number;
    grade?: string;
    late?: boolean;
    missing?: boolean;
    workflow_state?: string;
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

// Define custom prompt interface
interface CustomPrompt {
  id: string;
  type: 'schedule' | 'preference' | 'constraint';
  title: string;
  description: string;
  days?: string[];
  priority: 'high' | 'medium' | 'low';
}

// Define plan task interface
interface PlanTask {
  id: string;
  title: string;
  description?: string;
  day: string;
  date: string;
  estimatedHours: number;
  priority: 'high' | 'medium' | 'low';
  type: 'homework' | 'study' | 'review' | 'project' | 'custom';
  relatedAssignment?: RelatedAssignment;
  isCustom?: boolean;
  completed?: boolean;
}

export default function NotesAndPlanningPage() {
  const { user } = useAuth() as AuthContextType;
  const router = useRouter();

  // State for Goals & Tasks section
  const [goalsTasks, setGoalsTasks] = useState<TodoItem[]>([]);
  const [goalsLoading, setGoalsLoading] = useState(true);

  // State for Weekly Plan section
  const [weeklyPlanTasks, setWeeklyPlanTasks] = useState<WeeklyPlanTask[]>([]);
  const [weeklyPlanLoading, setWeeklyPlanLoading] = useState(false);
  const [planGenerationProgress, setPlanGenerationProgress] = useState(0);
  const [planGenerationMessage, setPlanGenerationMessage] = useState('');

  // State for Editable Plan
  const [planTasks, setPlanTasks] = useState<PlanTask[]>([]);
  const [isEditPlanModalOpen, setIsEditPlanModalOpen] = useState(false);

  // State for Current Plan Modal
  const [currentPlanData, setCurrentPlanData] = useState<any>(null);
  const [currentPlanLoading, setCurrentPlanLoading] = useState(false);

  // State for Week at a Glance section
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null);
  const [assignmentsCache, setAssignmentsCache] = useState<{ data: Assignment[], timestamp: number } | null>(null);
  const [linkAssignments, setLinkAssignments] = useState<Assignment[]>([]);
  const [linkAssignmentsLoading, setLinkAssignmentsLoading] = useState(false);

  // Custom prompts state
  const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>([]);

  // Modal states
  const [isAddGoalModalOpen, setIsAddGoalModalOpen] = useState(false);
  const [isWeeklyPlanModalOpen, setIsWeeklyPlanModalOpen] = useState(false);
  const [isCurrentPlanModalOpen, setIsCurrentPlanModalOpen] = useState(false);
  const [isCustomPromptsModalOpen, setIsCustomPromptsModalOpen] = useState(false);
  const [isNoAssignmentsModalOpen, setIsNoAssignmentsModalOpen] = useState(false);

  // Toggle state for view mode
  const [viewMode, setViewMode] = useState<'plan' | 'glance'>('plan');
  const [isViewTransitioning, setIsViewTransitioning] = useState(false);

  // Dismissed assignments state
  const [dismissedAssignments, setDismissedAssignments] = useState<Set<string>>(new Set());
  const [showDismissed, setShowDismissed] = useState(false);

  // Load dismissed assignments from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('dismissedAssignments');
    if (saved) {
      try {
        setDismissedAssignments(new Set(JSON.parse(saved)));
      } catch (error) {
        console.error('Error loading dismissed assignments:', error);
      }
    }
  }, []);

  // Save dismissed assignments to localStorage when changed
  useEffect(() => {
    if (dismissedAssignments.size > 0) {
      localStorage.setItem('dismissedAssignments', JSON.stringify(Array.from(dismissedAssignments)));
    } else {
      // Clear localStorage when no dismissed assignments
      localStorage.removeItem('dismissedAssignments');
    }
  }, [dismissedAssignments]);

  // Keyboard shortcuts for improved accessibility
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K to open add task modal
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsAddGoalModalOpen(true);
      }

      // Cmd/Ctrl + P to generate plan
      if ((e.metaKey || e.ctrlKey) && e.key === 'p') {
        e.preventDefault();
        handleGenerateWeeklyPlan();
      }

      // Cmd/Ctrl + 1 to switch to plan view
      if ((e.metaKey || e.ctrlKey) && e.key === '1') {
        e.preventDefault();
        handleViewModeChange('plan');
      }

      // Cmd/Ctrl + 2 to switch to glance view
      if ((e.metaKey || e.ctrlKey) && e.key === '2') {
        e.preventDefault();
        handleViewModeChange('glance');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Load Goals & Tasks from Firebase with real-time listener
  useEffect(() => {
    if (!user?.uid) return;

    setGoalsLoading(true);

    // Set up real-time listener for goals/tasks - filters for custom tasks only (not from weekly plan)
    const unsubscribe = todoService.subscribeToUserTodos(user.uid, (updatedTodos: TodoItem[]) => {
      const customTasks = updatedTodos.filter(todo =>
        todo.type === 'custom' &&
        !todo.completed &&
        (!todo.source || todo.source !== 'weekly_plan')
      );
      setGoalsTasks(customTasks);
      setGoalsLoading(false);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Set up real-time listener for weekly plan tasks
  useEffect(() => {
    if (!user?.uid) return;

    const unsubscribe = todoService.subscribeToUserTodos(user.uid, (updatedTodos: TodoItem[]) => {
      const currentPlanId = currentPlanData?.plan?.id;

      if (!currentPlanId) {
        setWeeklyPlanTasks([]);
        setPlanTasks([]);
        return;
      }

      // Filter only weekly plan tasks from the current plan
      const weeklyPlanTodos = updatedTodos.filter(todo =>
        todo.source === 'weekly_plan' && todo.weeklyPlanId === currentPlanId
      );


      if (weeklyPlanTodos.length > 0) {
        setWeeklyPlanTasks(weeklyPlanTodos);

        // Convert to editable plan tasks format
        const editableTasks = weeklyPlanTodos.map((todo: any) => {
          const plannedDay = todo.plannedDay;
          const plannedDate = todo.plannedDate;

          // Fallbacks only if data is missing (shouldn't happen with proper saving)
          const fallbackDate = new Date().toISOString().split('T')[0];
          const fallbackDay = new Date(fallbackDate).toLocaleDateString('en-US', { weekday: 'long' });

          return {
            id: todo.id,
            title: todo.title,
            description: todo.description || '',
            day: plannedDay || fallbackDay,
            date: plannedDate || fallbackDate,
            estimatedHours: todo.estimatedHours || 1,
            priority: todo.priority || 'medium',
            type: 'homework' as const,
            relatedAssignment: todo.relatedAssignment,
            isCustom: false,
            completed: todo.completed || false
          };
        });
        setPlanTasks(editableTasks);
      } else {
        setWeeklyPlanTasks([]);
        setPlanTasks([]);
      }
    });

    return () => unsubscribe();
  }, [user?.uid, currentPlanData?.plan?.id]);

  // Load current weekly plan and custom prompts on mount
  useEffect(() => {
    if (!user?.uid) return;

    loadCurrentWeeklyPlan();
    loadCustomPrompts();

    // Load assignments cache on mount if in glance view
    if (viewMode === 'glance') {
      loadAssignments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  // Load assignments when switching to glance view
  useEffect(() => {
    if (user?.uid && viewMode === 'glance' && assignments.length === 0) {
      loadAssignments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, user?.uid]);

  // Load current weekly plan
  const loadCurrentWeeklyPlan = async () => {
    try {
      setWeeklyPlanLoading(true);
      setCurrentPlanLoading(true);

      const currentPlan = await weeklyPlanService.getCurrentWeeklyPlan();
      if (currentPlan) {
        setCurrentPlanData(currentPlan as any);
        // Real-time listener will handle setting weeklyPlanTasks and planTasks
      } else {
        setCurrentPlanData(null);
        // Real-time listener will handle clearing arrays
      }
    } catch (error) {
      console.error('Error loading current weekly plan:', error);
      setCurrentPlanData(null);
    } finally {
      setWeeklyPlanLoading(false);
      setCurrentPlanLoading(false);
    }
  };

  // Load assignments with caching (40 minute cache)
  const loadAssignments = async (forceRefresh = false) => {
    if (!user?.uid) return;

    const CACHE_DURATION = 40 * 60 * 1000; // 40 minutes
    const CACHE_KEY = `weekAtGlance_${user.uid}`;
    const cacheTimestamp = Date.now();

    try {
      setAssignmentsLoading(true);
      setAssignmentsError(null);

      // Try localStorage cache first
      if (!forceRefresh) {
        try {
          const cachedData = localStorage.getItem(CACHE_KEY);
          if (cachedData) {
            const parsed = JSON.parse(cachedData);
            if (parsed.timestamp && (cacheTimestamp - parsed.timestamp) < CACHE_DURATION) {
              setAssignments(parsed.data);
              setAssignmentsCache(parsed);
              setAssignmentsLoading(false);
              return;
            } else {
            }
          }
        } catch (error) {
          console.warn('Error reading from localStorage cache:', error);
        }
      }

      // Check memory cache as fallback
      if (!forceRefresh && assignmentsCache && (cacheTimestamp - assignmentsCache.timestamp) < CACHE_DURATION) {
        setAssignments(assignmentsCache.data);
        setAssignmentsLoading(false);
        return;
      }


      // Fetch from Canvas API
      const data = await getAllAssignmentsData(500, false);
      const allAssignments = (data as any).assignments || [];

      // Filter for relevant assignments (this week and next week)
      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfNextWeek = new Date(startOfWeek);
      endOfNextWeek.setDate(startOfWeek.getDate() + 13); // Two weeks from start of this week
      endOfNextWeek.setHours(23, 59, 59, 999);

      // Get current semester info (same logic as courses page)
      const currentMonth = now.getMonth() + 1; // 1-12
      const currentYear = now.getFullYear();

      // Fall: August - December (8-12)
      // Spring: January - July (1-7)
      const currentSemester = currentMonth >= 8 && currentMonth <= 12
        ? { year: currentYear, term: 'Fall', code: `${currentYear}FA` }
        : { year: currentYear, term: 'Spring', code: `${currentYear}SP` };

      // Helper function to check if assignment belongs to current semester
      const isCurrentSemesterAssignment = (assignment: Assignment): boolean => {
        const courseName = String(assignment.course_name || '');
        const courseCode = String(assignment.course_code || '');

        // Check if course contains the semester code (e.g., "2025FA" for Fall 2025)
        const hasCurrentSemesterCode =
          courseName.includes(currentSemester.code) ||
          courseCode.includes(currentSemester.code);

        // Also check for readable format (e.g., "Fall 2025")
        const hasCurrentSemesterReadable =
          (courseName.includes(currentSemester.term) && courseName.includes(String(currentSemester.year))) ||
          (courseCode.includes(currentSemester.term) && courseCode.includes(String(currentSemester.year)));

        return hasCurrentSemesterCode || hasCurrentSemesterReadable;
      };

      const relevantAssignments = allAssignments.filter((assignment: Assignment) => {
        // Only include assignments from current semester courses
        if (!isCurrentSemesterAssignment(assignment)) {
          return false;
        }

        // Include missing assignments from current semester
        if (assignment.submission?.missing) {
          return true;
        }

        // Include assignments due in the next two weeks
        if (assignment.due_at) {
          const dueDate = new Date(assignment.due_at);
          if (dueDate >= startOfWeek && dueDate <= endOfNextWeek) return true;
        }

        return false;
      });

      // Sort by priority: missing first, then by due date
      relevantAssignments.sort((a: Assignment, b: Assignment) => {
        if (a.submission?.missing && !b.submission?.missing) return -1;
        if (!a.submission?.missing && b.submission?.missing) return 1;

        if (!a.due_at) return 1;
        if (!b.due_at) return -1;
        return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
      });

      // Cache the results
      const cacheData = { data: relevantAssignments, timestamp: Date.now() };
      setAssignmentsCache(cacheData);
      setAssignments(relevantAssignments);

      // Save to localStorage
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
      } catch (error) {
        console.warn('Error saving to localStorage cache:', error);
      }

    } catch (err) {
      console.error('Error loading assignments:', err);
      setAssignmentsError(err instanceof Error ? err.message : 'Failed to load assignments');
    } finally {
      setAssignmentsLoading(false);
    }
  };

  // Load custom prompts from localStorage
  const loadCustomPrompts = async () => {
    if (!user?.uid) return;

    try {
      const stored = localStorage.getItem(`customPrompts_${user.uid}`);
      if (stored) {
        setCustomPrompts(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error loading custom prompts:', error);
    }
  };

  // Save custom prompts to localStorage
  const saveCustomPrompts = async (prompts: CustomPrompt[]) => {
    if (!user?.uid) return;

    try {
      localStorage.setItem(`customPrompts_${user.uid}`, JSON.stringify(prompts));
      setCustomPrompts(prompts);
    } catch (error) {
      console.error('Error saving custom prompts:', error);
    }
  };

  const normalizeAssignmentKey = (value?: string | number | null) => {
    if (value === null || value === undefined) return '';
    return String(value).trim().toLowerCase();
  };

  const addPlanningParam = (url: string) => {
    if (url.startsWith('http')) return url;
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}from=planning`;
  };

  const buildAssignmentRouteFromIds = (
    courseId?: string | number | null,
    assignmentId?: string | number | null
  ) => {
    if (!courseId || !assignmentId) return null;
    return `/courses/${courseId}/assignments/${assignmentId}`;
  };

  // Fuzzy match helper - checks if two strings are similar (substring match or significant overlap)
  const fuzzyMatch = (str1: string, str2: string): boolean => {
    const norm1 = normalizeAssignmentKey(str1);
    const norm2 = normalizeAssignmentKey(str2);
    if (!norm1 || !norm2) return false;
    // Exact match
    if (norm1 === norm2) return true;
    // Substring match (one contains the other)
    if (norm1.includes(norm2) || norm2.includes(norm1)) return true;
    // Check if they share a significant portion (for cases like truncated names)
    const minLen = Math.min(norm1.length, norm2.length);
    if (minLen >= 10) {
      // Check if either starts with the same 10+ characters
      const prefix = norm1.substring(0, 10);
      if (norm2.startsWith(prefix)) return true;
    }
    return false;
  };

  const parseAssignmentRouteFromHtmlUrl = (htmlUrl?: string | null) => {
    if (!htmlUrl) return null;
    const match = htmlUrl.match(/\/courses\/(\d+)\/assignments\/(\d+)/);
    if (!match) return null;
    return {
      courseId: match[1],
      assignmentId: match[2]
    };
  };

  const getAssignmentRouteFromHtmlUrl = (htmlUrl?: string | null) => {
    const parsed = parseAssignmentRouteFromHtmlUrl(htmlUrl);
    if (!parsed) return null;
    return buildAssignmentRouteFromIds(parsed.courseId, parsed.assignmentId);
  };

  const buildAssignmentIndex = (items: Assignment[]) => {
    const byNameCourse = new Map<string, Assignment>();
    const byName = new Map<string, Assignment[]>();

    items.forEach((assignment) => {
      const nameKey = normalizeAssignmentKey(assignment.name);
      if (!nameKey) return;

      const courseKey = normalizeAssignmentKey(assignment.course_name || assignment.course_code);
      const nameCourseKey = `${nameKey}__${courseKey}`;

      if (courseKey && !byNameCourse.has(nameCourseKey)) {
        byNameCourse.set(nameCourseKey, assignment);
      }

      if (!byName.has(nameKey)) {
        byName.set(nameKey, []);
      }
      byName.get(nameKey)?.push(assignment);
    });

    return { byNameCourse, byName };
  };

  const findClosestByDueDate = (candidates: Assignment[], targetDue?: string) => {
    if (!targetDue || candidates.length === 0) return null;
    const targetTime = new Date(targetDue).getTime();
    if (!Number.isFinite(targetTime)) return null;

    return candidates.reduce((closest, candidate) => {
      const candidateDue = candidate.due_at ? new Date(candidate.due_at).getTime() : Number.POSITIVE_INFINITY;
      const closestDue = closest.due_at ? new Date(closest.due_at).getTime() : Number.POSITIVE_INFINITY;
      return Math.abs(candidateDue - targetTime) < Math.abs(closestDue - targetTime) ? candidate : closest;
    }, candidates[0]);
  };

  const findAssignmentMatch = (
    relatedAssignment: RelatedAssignment | undefined,
    assignmentsList: Assignment[] = linkAssignments
  ) => {
    if (!relatedAssignment) return null;
    if (assignmentsList.length === 0) return null;

    const nameKey = normalizeAssignmentKey(relatedAssignment.name);
    if (!nameKey) return null;

    const courseKey = normalizeAssignmentKey(relatedAssignment.course);
    const index = buildAssignmentIndex(assignmentsList);

    // First try exact match by name + course
    if (courseKey) {
      const match = index.byNameCourse.get(`${nameKey}__${courseKey}`);
      if (match) return match;
    }

    // Then try exact match by name only
    const nameMatches = index.byName.get(nameKey) || [];
    if (nameMatches.length === 1) {
      return nameMatches[0];
    }

    const closestNameMatch = findClosestByDueDate(nameMatches, relatedAssignment.dueDate);
    if (closestNameMatch) return closestNameMatch;

    // Fuzzy matching fallback - search through all assignments
    const allAssignments = assignmentsList;
    if (allAssignments.length > 0) {
      // Try fuzzy name match
      const fuzzyMatches = allAssignments.filter(a =>
        fuzzyMatch(a.name, relatedAssignment.name)
      );

      if (fuzzyMatches.length === 1) {
        return fuzzyMatches[0];
      }

      // If multiple fuzzy matches, try to narrow by course
      if (fuzzyMatches.length > 1 && courseKey) {
        const courseMatches = fuzzyMatches.filter(a =>
          fuzzyMatch(a.course_name || '', relatedAssignment.course || '') ||
          fuzzyMatch(a.course_code || '', relatedAssignment.course || '')
        );
        if (courseMatches.length === 1) {
          return courseMatches[0];
        }
        const closestCourseMatch = findClosestByDueDate(courseMatches, relatedAssignment.dueDate);
        if (closestCourseMatch) return closestCourseMatch;
        if (courseMatches.length > 0) return courseMatches[0];
      }

      const closestFuzzyMatch = findClosestByDueDate(fuzzyMatches, relatedAssignment.dueDate);
      if (closestFuzzyMatch) return closestFuzzyMatch;

      if (fuzzyMatches.length > 0) return fuzzyMatches[0];
    }

    return null;
  };

  const fetchAssignmentsForLinks = React.useCallback(async () => {
    if (linkAssignmentsLoading) return linkAssignments;
    if (linkAssignments.length > 0) return linkAssignments;
    setLinkAssignmentsLoading(true);

    try {
      const data = await getAllAssignmentsData(500, false);
      const allAssignments = (data as any).assignments || [];
      setLinkAssignments(allAssignments);
      return allAssignments;
    } catch (error) {
      console.error('Error loading assignments for task linking:', error);
      return [];
    } finally {
      setLinkAssignmentsLoading(false);
    }
  }, [linkAssignments, linkAssignments.length, linkAssignmentsLoading]);

  // Prefetch assignments for task linking when plan tasks are available
  useEffect(() => {
    if (!user?.uid) return;
    if (viewMode !== 'plan') return;
    if (planTasks.length === 0) return;
    if (linkAssignments.length > 0) return;
    if (linkAssignmentsLoading) return;

    fetchAssignmentsForLinks();
  }, [user?.uid, viewMode, planTasks.length, linkAssignments.length, linkAssignmentsLoading, fetchAssignmentsForLinks]);

  // Navigate to assignment page in Glide
  const handleAssignmentClick = (assignment: Assignment) => {
    const route = buildAssignmentRouteFromIds(assignment.course_id, assignment.id);
    if (route) router.push(route);
  };

  // Helper to navigate - opens in new tab if middle-click or Ctrl/Cmd+click
  const navigateToUrl = (url: string, event?: React.MouseEvent) => {
    const isNewTab = event && (
      event.button === 1 || // Middle click
      event.ctrlKey ||      // Ctrl+click (Windows/Linux)
      event.metaKey         // Cmd+click (Mac)
    );

    if (isNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      router.push(url);
    }
  };

  const getAssignmentRoute = (relatedAssignment?: RelatedAssignment) => {
    const assignmentId = relatedAssignment?.assignmentId ?? relatedAssignment?.id;
    const courseId = relatedAssignment?.courseId;
    return buildAssignmentRouteFromIds(courseId, assignmentId);
  };

  // Get href for a task (used for native browser "Open in new tab" support)
  const getTaskHref = (task: { relatedAssignment?: RelatedAssignment }): string | null => {
    if (!task.relatedAssignment) return null;

    // Try direct route from assignmentId/courseId
    const directRoute = getAssignmentRoute(task.relatedAssignment);
    if (directRoute) return addPlanningParam(directRoute);

    // Try parsing htmlUrl as assignment
    const parsedRoute = getAssignmentRouteFromHtmlUrl(task.relatedAssignment.htmlUrl);
    if (parsedRoute) return addPlanningParam(parsedRoute);

    // If we have the htmlUrl itself, use it as fallback (external Canvas URL)
    if (task.relatedAssignment.htmlUrl) return task.relatedAssignment.htmlUrl;

    return null;
  };

  const handleOpenAssignmentFromTask = async (task: { relatedAssignment?: RelatedAssignment }, event?: React.MouseEvent) => {
    if (!task.relatedAssignment) return;

    // Step 1: Try direct route using assignmentId/courseId (fastest path)
    const directRoute = getAssignmentRoute(task.relatedAssignment);
    if (directRoute) {
      navigateToUrl(addPlanningParam(directRoute), event);
      return;
    }

    // Step 2: Try parsing htmlUrl as assignment
    const parsedRoute = getAssignmentRouteFromHtmlUrl(task.relatedAssignment.htmlUrl);
    if (parsedRoute) {
      navigateToUrl(addPlanningParam(parsedRoute), event);
      return;
    }

    // Step 3: Need to match by name - ensure we have assignments loaded
    let assignmentsToSearch = linkAssignments;
    if (assignmentsToSearch.length === 0 && !linkAssignmentsLoading) {
      // Fetch assignments if not loaded
      const fetched = await fetchAssignmentsForLinks();
      assignmentsToSearch = fetched || [];
    }

    // Step 4: Try to find a match using fuzzy matching
    if (assignmentsToSearch.length > 0) {
      const matchedAssignment = findAssignmentMatch(task.relatedAssignment, assignmentsToSearch);

      if (matchedAssignment) {
        const matchedRoute = buildAssignmentRouteFromIds(matchedAssignment.course_id, matchedAssignment.id);
        if (matchedRoute) {
          navigateToUrl(addPlanningParam(matchedRoute), event);
          return;
        }
        // Try parsing matched assignment's html_url
        const matchedParsedRoute = getAssignmentRouteFromHtmlUrl(matchedAssignment.html_url);
        if (matchedParsedRoute) {
          navigateToUrl(addPlanningParam(matchedParsedRoute), event);
          return;
        }
      }
    }

    // Step 5: Last resort - fall back to raw htmlUrl (external Canvas URL)
    if (task.relatedAssignment.htmlUrl) {
      navigateToUrl(task.relatedAssignment.htmlUrl, event);
      return;
    }

    // If all else fails, show a helpful message to the user
    console.warn('Could not find assignment route for:', task.relatedAssignment);
    alert(`Unable to open assignment "${task.relatedAssignment.name}". The assignment may have been renamed or removed from Canvas.`);
  };

  // Handle Goals & Tasks completion with optimistic updates
  const handleGoalsTaskToggle = async (taskId: string) => {
    try {
      // Optimistically update UI
      setGoalsTasks(prev => prev.map(task =>
        task.id === taskId ? { ...task, completed: true } : task
      ));

      // Update Firebase
      if (user?.uid) {
        await todoService.toggleTodoCompletion(user.uid, taskId, true);

        // Trigger confetti animation
        const { triggerTaskCompleteConfetti } = await import('../../utils/confetti');
        triggerTaskCompleteConfetti();
      }

      // Real-time listener will handle the actual removal after Firebase confirms
    } catch (error) {
      console.error('Error toggling goals task:', error);
      // Real-time listener will revert on error
    }
  };

  // Handle plan task completion with optimistic updates
  const handlePlanTaskToggle = async (taskId: string) => {
    try {
      const task = planTasks.find(t => t.id === taskId);
      if (!task || !user?.uid) return;

      const newCompletedStatus = !task.completed;

      // Optimistically update UI
      setPlanTasks(prev => prev.map(t =>
        t.id === taskId ? { ...t, completed: newCompletedStatus } : t
      ));

      // Update Firebase
      await todoService.toggleTodoCompletion(user.uid, taskId, newCompletedStatus);

      // Trigger confetti if task was completed
      if (newCompletedStatus) {
        const { triggerTaskCompleteConfetti } = await import('../../utils/confetti');
        triggerTaskCompleteConfetti();
      }

      // Real-time listener will sync the final state
    } catch (error) {
      console.error('Error toggling plan task:', error);
      // Real-time listener will revert on error
    }
  };

  // Convert weekly plan to tasks format
  const convertWeeklyPlanToTasks = (weeklyPlan: any): PlanTask[] => {
    if (!weeklyPlan?.tasks) return [];

    return weeklyPlan.tasks.map((task: any) => ({
      id: task.id || `task-${Date.now()}-${Math.random()}`,
      title: task.title,
      description: task.description || '',
      day: task.day,
      date: task.date,
      estimatedHours: task.estimatedHours || 1,
      priority: task.priority || 'medium',
      type: task.type || 'homework',
      relatedAssignment: task.relatedAssignment,
      isCustom: false
    }));
  };

  // Handle plan tasks change from edit modal
  const handlePlanTasksChange = (newTasks: PlanTask[]) => {
    setPlanTasks(newTasks);
  };

  // Save plan after editing
  const handleSavePlan = async () => {
    try {
      setIsEditPlanModalOpen(false);
      // TODO: Implement actual saving to Firebase/backend
    } catch (error) {
      console.error('Error saving plan:', error);
    }
  };

  // Regenerate the weekly plan
  const handleRegeneratePlan = async () => {
    try {
      setIsWeeklyPlanModalOpen(true);
    } catch (error) {
      console.error('Error regenerating plan:', error);
    }
  };

  // Request modifications to plan
  const handleRequestModifications = async (feedback: string) => {
    try {
      // TODO: Implement plan modification request
    } catch (error) {
      console.error('Error requesting modifications:', error);
    }
  };

  // Handle task toggle from calendar
  const handleTaskToggle = async (taskId: string) => {
    try {

      if (!user?.uid) return;

      const planTask = planTasks.find(t => t.id === taskId);
      const weeklyTask = weeklyPlanTasks.find(t => t.id === taskId);

      if (!planTask && !weeklyTask) {
        console.error('Task not found:', taskId);
        return;
      }

      const task = planTask || weeklyTask;
      const isWeeklyPlanTask = !planTask;

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      const newCompletedStatus = !task.completed;
      await todoService.toggleTodoCompletion(user.uid, taskId, newCompletedStatus);

      // Update local state based on which array the task belongs to
      if (isWeeklyPlanTask) {
        setWeeklyPlanTasks(prev => prev.map(t =>
          t.id === taskId ? { ...t, completed: newCompletedStatus } : t
        ));
      } else {
        setPlanTasks(prev => prev.map(t =>
          t.id === taskId ? { ...t, completed: newCompletedStatus } : t
        ));
      }

      // Trigger confetti if task was completed
      if (newCompletedStatus) {
        const { triggerTaskCompleteConfetti } = await import('../../utils/confetti');
        triggerTaskCompleteConfetti();
      }

    } catch (error) {
      console.error('Error toggling task:', error);
    }
  };

  // Add a new goal/task
  const handleAddGoal = async (todoData: Omit<TodoItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;

    try {
      await todoService.addTodo({
        ...todoData,
        userId: user.uid,
        type: 'custom',
        completed: false
      });
    } catch (error) {
      console.error('Error adding goal:', error);
    }
  };

  // Generate weekly plan
  const handleGenerateWeeklyPlan = async () => {
    try {
      // Show progress if generating inline
      if (viewMode === 'plan' && planTasks.length === 0) {
        setWeeklyPlanLoading(true);
        setPlanGenerationProgress(0);
        setPlanGenerationMessage('Getting started...');

        // Realistic progress updates
        const progressSteps = [
          { progress: 5, message: 'Analyzing your assignments...', delay: 500 },
          { progress: 15, message: 'Creating your personalized study plan...', delay: 800 },
          { progress: 25, message: 'AI is processing your schedule...', delay: 1000 },
          { progress: 40, message: 'Generating task recommendations...', delay: 1200 },
          { progress: 55, message: 'Optimizing daily workload distribution...', delay: 1500 },
          { progress: 70, message: 'Balancing weekly priorities...', delay: 1800 },
          { progress: 85, message: 'Finalizing your study plan...', delay: 1000 },
          { progress: 95, message: 'Almost ready...', delay: 500 }
        ];

        let currentStep = 0;

        const scheduleNextStep = () => {
          if (currentStep < progressSteps.length) {
            const step = progressSteps[currentStep];
            setTimeout(() => {
              setPlanGenerationProgress(step.progress);
              setPlanGenerationMessage(step.message);
              currentStep++;
              scheduleNextStep();
            }, step.delay);
          }
        };

        scheduleNextStep();

        try {
          // Get today's day to use as default start
          const getTodayDayName = () => {
            const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            return days[new Date().getDay()];
          };

          const result = await weeklyPlanService.generateWeeklyPlan(customPrompts, {
            startDay: getTodayDayName(),
            endDay: 'Saturday'
          });
          setPlanGenerationProgress(100);
          setPlanGenerationMessage('Plan generated successfully!');

          if (result && (result as any).data?.plan) {
            await weeklyPlanService.saveWeeklyPlan((result as any).data.plan);
            await loadCurrentWeeklyPlan();
          }
        } catch (error) {
          console.error('Error generating weekly plan:', error);

          // Check if it's the "no assignments" error
          if (error instanceof Error &&
              (error.message.includes('No upcoming assignments found') ||
               error.message.includes('no upcoming assignments'))) {
            // Show styled modal for no assignments
            setIsNoAssignmentsModalOpen(true);
          } else {
            // Show generic error for other errors
            alert('Failed to generate weekly plan. Please check your internet connection and try again.');
          }
        } finally {
          setWeeklyPlanLoading(false);
          setPlanGenerationProgress(0);
        }
      } else {
        setIsWeeklyPlanModalOpen(true);
      }
    } catch (error) {
      console.error('Error generating weekly plan:', error);
    }
  };

  // Clear plan
  const handleClearPlan = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to clear your current plan? This cannot be undone.'
    );

    if (!confirmed) return;

    try {
      if (!user?.uid) return;

      // Delete plan and all associated tasks from Firebase via API
      await weeklyPlanService.deleteCurrentWeeklyPlan();

      // Clear local state
      setPlanTasks([]);
      setWeeklyPlanTasks([]);
      setCurrentPlanData(null);

      // Clear service cache
      weeklyPlanService.clearCache();

    } catch (error) {
      console.error('Error clearing plan:', error);
      alert('Failed to clear plan. Please try again.');
    }
  };

  // Smooth view mode transition
  const handleViewModeChange = (newMode: 'plan' | 'glance') => {
    if (newMode === viewMode || isViewTransitioning) return;

    setIsViewTransitioning(true);

    // Fade out, change mode, fade in
    setTimeout(() => {
      setViewMode(newMode);
      if (newMode === 'glance') {
        loadAssignments();
      }
      setTimeout(() => {
        setIsViewTransitioning(false);
      }, 150);
    }, 150);
  };

  // Handle plan generated from modal
  const handlePlanGenerated = (plan: any) => {

    const editableTasks = convertWeeklyPlanToTasks(plan);
    setPlanTasks(editableTasks);

    setIsWeeklyPlanModalOpen(false);
  };

  // Helper function to format date display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return `Today, ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow, ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    } else {
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  // Get assignment status with color coding
  const getAssignmentStatus = (assignment: Assignment): { status: string; color: string; bg: string; label: string } => {
    return getAssignmentStatusUtil(assignment) as { status: string; color: string; bg: string; label: string };
  };

  // Dismiss assignment handler
  const handleDismissAssignment = (assignmentId: string) => {
    setDismissedAssignments(prev => new Set(prev).add(assignmentId));
  };

  // Restore assignment handler
  const handleRestoreAssignment = (assignmentId: string) => {
    setDismissedAssignments(prev => {
      const newSet = new Set(prev);
      newSet.delete(assignmentId);

      // If this was the last dismissed assignment, hide the dismissed view
      if (newSet.size === 0) {
        setShowDismissed(false);
      }

      return newSet;
    });
  };

  // Group assignments by day for Week at a Glance
  const groupAssignmentsByDay = (assignments: Assignment[]) => {
    const groups: { [key: string]: Assignment[] } = {};
    const now = new Date();

    assignments.forEach(assignment => {
      // Skip past submitted assignments
      const dueDate = assignment.due_at ? new Date(assignment.due_at) : null;
      const isSubmitted = assignment.submission?.submitted_at || assignment.submission?.workflow_state === 'submitted';
      const isPast = dueDate && dueDate < now;

      // Skip if it's a past assignment that's already submitted and not missing
      if (isPast && isSubmitted && !assignment.submission?.missing) {
        return;
      }

      let dayKey: string;

      if (assignment.submission?.missing) {
        dayKey = 'Missing';
      } else if (assignment.due_at) {
        const date = new Date(assignment.due_at);
        dayKey = date.toDateString();
      } else {
        dayKey = 'No Due Date';
      }

      if (!groups[dayKey]) {
        groups[dayKey] = [];
      }
      groups[dayKey].push(assignment);
    });

    return groups;
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]" suppressHydrationWarning>
      <Header title="Planning" />
      <Breadcrumb />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {/* Header Section with Actions */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-3">
            <div>
              <h1 className="text-2xl font-bold text-[var(--primary-color)] mb-1">
                {viewMode === 'plan' ? 'My Plan for the Week' : 'Week at a Glance'}
              </h1>
              <p className="text-sm text-[var(--secondary-color)]">
                {viewMode === 'plan'
                  ? 'AI-powered personalized study schedule with your goals and tasks'
                  : 'Overview of upcoming assignments and deadlines for the next two weeks'
                }
              </p>
            </div>

          </div>

          {/* View Mode Toggle - More Prominent */}
          <div
            className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-1.5 inline-flex items-center gap-1 shadow-sm w-full sm:w-auto overflow-x-auto scrollbar-hide"
            role="tablist"
            aria-label="View mode selection"
          >
            <Button
              onClick={() => handleViewModeChange('plan')}
              disabled={isViewTransitioning}
              variant={viewMode === 'plan' ? 'default' : 'ghost'}
              className={`h-12 min-h-[44px] flex items-center gap-2 cursor-pointer transition-all duration-200 flex-1 sm:flex-initial whitespace-nowrap ${
                viewMode === 'plan' ? 'shadow-sm' : ''
              } ${isViewTransitioning ? 'opacity-75' : ''}`}
              role="tab"
              aria-selected={viewMode === 'plan'}
              aria-controls="main-content-area"
              title="Switch to plan view (Cmd+1)"
            >
              <Sparkles className={`h-4 w-4 transition-transform duration-200 ${viewMode === 'plan' ? 'rotate-12' : ''}`} aria-hidden="true" />
              <span className="text-sm sm:text-base">My Plan for the Week</span>
            </Button>
            <Button
              onClick={() => handleViewModeChange('glance')}
              disabled={isViewTransitioning}
              variant={viewMode === 'glance' ? 'default' : 'ghost'}
              className={`h-12 min-h-[44px] flex items-center gap-2 cursor-pointer transition-all duration-200 flex-1 sm:flex-initial whitespace-nowrap ${
                viewMode === 'glance' ? 'shadow-sm' : ''
              } ${isViewTransitioning ? 'opacity-75' : ''}`}
              role="tab"
              aria-selected={viewMode === 'glance'}
              aria-controls="main-content-area"
              title="Switch to glance view (Cmd+2)"
            >
              <Calendar className={`h-4 w-4 transition-transform duration-200 ${viewMode === 'glance' ? 'rotate-12' : ''}`} aria-hidden="true" />
              <span className="text-sm sm:text-base">Week at a Glance</span>
            </Button>
          </div>
        </div>

        {/* Single Column Layout */}
        <div className="space-y-6">
          {/* Goals & Tasks Section - Always Visible */}
          <section
            className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm"
            aria-label="Personal goals and tasks"
          >
            <div className="p-6 border-b border-[var(--border)]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--primary-color)] mb-1">Goals & Tasks</h2>
                  <p className="text-sm text-[var(--secondary-color)]">Personal tasks and goals separate from your study plan</p>
                </div>
                <Button
                  onClick={() => setIsAddGoalModalOpen(true)}
                  variant="outline"
                  className="h-12 min-h-[44px] flex items-center gap-2 cursor-pointer text-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] border-[var(--glide-blue)]"
                  aria-label="Add new personal task"
                  title="Add new task (Cmd+K)"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Task</span>
                </Button>
              </div>
            </div>

            <div className="p-6" role="region" aria-live="polite" aria-busy={goalsLoading}>
              {goalsLoading ? (
                <div className="flex items-center justify-center py-8" role="status" aria-label="Loading tasks">
                  <LoadingDots size="md" />
                </div>
              ) : goalsTasks.length === 0 ? (
                <div className="text-center py-8 text-[var(--secondary-color)]" role="status">
                  <Circle className="h-8 w-8 mx-auto mb-3 opacity-50" aria-hidden="true" />
                  <p className="text-base mb-2">No tasks yet</p>
                  <p className="text-sm">Add personal goals and tasks to track your progress</p>
                </div>
              ) : (
                <div className="space-y-2" role="list">
                  {goalsTasks.map((task) => (
                    <button
                      key={task.id}
                      className="flex items-center gap-3 p-4 hover:bg-[var(--glide-blue-10)] rounded-lg transition-all cursor-pointer min-h-[44px] w-full text-left"
                      onClick={() => handleGoalsTaskToggle(task.id)}
                      role="listitem"
                      aria-label={`${task.completed ? 'Completed: ' : ''}${task.title}. Click to ${task.completed ? 'mark as incomplete' : 'mark as complete'}`}
                    >
                      {task.completed ? (
                        <CheckCircle className="h-5 w-5 text-[var(--glide-blue)] flex-shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle className="h-5 w-5 text-[var(--text-secondary)] flex-shrink-0" aria-hidden="true" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${
                          task.completed ? 'line-through text-[var(--secondary-color)]' : 'text-[var(--primary-color)]'
                        }`}>
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-[var(--secondary-color)] mt-1">{task.description}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Main Content Area - Plan or Glance */}
          <section
            id="main-content-area"
            className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm min-h-[600px]"
            role="tabpanel"
            aria-label={viewMode === 'plan' ? 'Weekly study plan' : 'Upcoming assignments'}
          >
            <div className="p-6 border-b border-[var(--border)]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--primary-color)]">
                    {viewMode === 'plan' ? (
                      <>
                        <span className="hidden sm:inline">My Weekly Study Plan</span>
                        <span className="sm:hidden">Weekly Plan</span>
                      </>
                    ) : 'Upcoming Assignments'}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {viewMode === 'plan' && (
                    <Button
                      onClick={() => setIsCustomPromptsModalOpen(true)}
                      variant="outline"
                      className="h-12 min-h-[44px] cursor-pointer relative sm:px-4 px-3"
                      title="Customize AI planning preferences"
                    >
                      <Settings className="h-4 w-4 sm:mr-2" />
                      <span className="hidden sm:inline">AI Settings</span>
                      {customPrompts.length > 0 && (
                        <span className="absolute -top-1 -right-1 bg-[var(--glide-blue)] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-medium">
                          {customPrompts.length}
                        </span>
                      )}
                    </Button>
                  )}
                  {viewMode === 'glance' && (
                    <>
                      <Button
                        onClick={() => loadAssignments(true)}
                        disabled={assignmentsLoading}
                        variant="ghost"
                        className="h-12 min-h-[44px] flex items-center gap-2 cursor-pointer text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--glide-blue-10)]"
                        title="Refresh assignments from Canvas"
                      >
                        <RefreshCw className={`h-4 w-4 ${assignmentsLoading ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </Button>
                      {dismissedAssignments.size > 0 && (
                        <Button
                          onClick={() => setShowDismissed(!showDismissed)}
                          variant={showDismissed ? "default" : "outline"}
                          className="h-12 min-h-[44px] flex items-center gap-2 cursor-pointer"
                          title={showDismissed ? "Hide dismissed assignments" : "Show dismissed assignments"}
                        >
                          {showDismissed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          <span>{showDismissed ? 'Hide' : 'Show'} Dismissed ({dismissedAssignments.size})</span>
                        </Button>
                      )}
                    </>
                  )}
                  {weeklyPlanTasks.length > 0 && viewMode === 'plan' && (
                    <>
                      <Button
                        onClick={handleClearPlan}
                        variant="outline"
                        className="h-12 min-h-[44px] cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 hover:border-red-300 sm:px-4 px-3"
                        title="Clear current plan"
                      >
                        <Trash2 className="h-4 w-4 sm:mr-2" />
                        <span className="hidden sm:inline">Clear Plan</span>
                      </Button>
                      <Button
                        onClick={() => setIsEditPlanModalOpen(true)}
                        variant="outline"
                        className="h-12 min-h-[44px] cursor-pointer sm:px-4 px-3"
                        title="Edit plan"
                      >
                        <Edit3 className="h-4 w-4 sm:mr-2" />
                        <span className="hidden sm:inline">Edit Plan</span>
                      </Button>
                      <Button
                        onClick={() => setIsCurrentPlanModalOpen(true)}
                        variant="outline"
                        className="h-12 min-h-[44px] cursor-pointer sm:px-4 px-3"
                        title="View plan details"
                      >
                        <Eye className="h-4 w-4 sm:mr-2" />
                        <span className="hidden sm:inline">View Details</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`p-6 transition-opacity duration-300 min-h-[500px] ${
                isViewTransitioning ? 'opacity-0' : 'opacity-100'
              } ${(viewMode === 'plan' && (weeklyPlanLoading || planTasks.length === 0)) || (viewMode === 'glance' && (assignmentsLoading || assignmentsError || assignments.length === 0)) ? 'flex items-center justify-center' : ''}`}
              role="region"
              aria-live="polite"
              aria-busy={weeklyPlanLoading || assignmentsLoading}
            >
              {viewMode === 'plan' ? (
                // Weekly Plan View
                weeklyPlanLoading ? (
                  <div className="text-center w-full max-w-md mx-auto" role="status" aria-label="Generating weekly plan">
                    <div className="mb-6">
                      <LoadingDots size="lg" />
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-4">
                      <div
                        className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-500"
                        style={{ width: `${planGenerationProgress}%` }}
                      ></div>
                    </div>

                    {/* Progress Message - Fixed height to prevent jumping */}
                    <div className="min-h-[60px]">
                      <p className="text-[var(--secondary-color)] text-base mb-2">{planGenerationMessage}</p>
                      <p className="text-sm text-[var(--secondary-color)] opacity-75">{planGenerationProgress}% complete</p>
                    </div>
                  </div>
                ) : planTasks.length === 0 ? (
                  <div className="text-center text-[var(--secondary-color)]">
                    <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg mb-2">No weekly plan yet</p>
                    <p className="text-sm mb-6">Let AI create a personalized study plan based on your assignments and preferences</p>
                    <Button
                      onClick={handleGenerateWeeklyPlan}
                      className="h-12 min-h-[44px] cursor-pointer"
                    >
                      Generate Weekly Plan
                    </Button>
                  </div>
                ) : (
                  <div>
                    {/* Weekly Calendar View */}
                    <WeeklyCalendar
                      tasks={planTasks}
                      onDayClick={(day, dayTasks) => {
                      }}
                      onTaskComplete={handlePlanTaskToggle}
                      onTaskClick={handleOpenAssignmentFromTask}
                      getTaskHref={getTaskHref}
                      completingTasks={new Set()}
                    />
                  </div>
                )
              ) : (
                // Week at a Glance View
                assignmentsLoading ? (
                  <div className="flex items-center justify-center">
                    <LoadingDots size="lg" />
                  </div>
                ) : assignmentsError ? (
                  <div className="text-center">
                    <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <p className="text-red-600 mb-6 text-base">{assignmentsError}</p>
                    <Button
                      onClick={() => loadAssignments()}
                      className="h-12 min-h-[44px] cursor-pointer"
                    >
                      Retry
                    </Button>
                  </div>
                ) : assignments.length === 0 ? (
                  <div className="text-center text-[var(--secondary-color)]">
                    <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg mb-2">No upcoming assignments found</p>
                    <p className="text-sm">You&apos;re all caught up! No assignments, missing work, or overdue items for the next two weeks.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(groupAssignmentsByDay(assignments)).map(([dayKey, dayAssignments]) => {
                      const isMissingGroup = dayKey === 'Missing';

                      // Filter assignments based on showDismissed state
                      const filteredAssignments = showDismissed
                        ? dayAssignments.filter(a => dismissedAssignments.has(a.id.toString()))
                        : dayAssignments.filter(a => !dismissedAssignments.has(a.id.toString()));

                      // Skip empty groups
                      if (filteredAssignments.length === 0) return null;

                      let displayTitle: string;
                      if (isMissingGroup) {
                        displayTitle = showDismissed ? 'Dismissed Missing Assignments' : 'Missing Assignments';
                      } else {
                        displayTitle = formatDate(new Date(dayKey).toISOString());
                      }

                      return (
                        <div key={dayKey} className="border border-[var(--border)] rounded-lg bg-[var(--white-grey)] overflow-hidden">
                          <div className="p-4 bg-[var(--card)] border-b border-[var(--border)]">
                            <h4 className={`font-semibold text-base ${
                              isMissingGroup ? 'text-red-600' : 'text-[var(--primary-color)]'
                            }`}>
                              {displayTitle} ({filteredAssignments.length})
                            </h4>
                          </div>
                          <div className="p-4 space-y-3">
                            {filteredAssignments.map((assignment) => {
                              const status = getAssignmentStatus(assignment);
                              const isDismissed = dismissedAssignments.has(assignment.id.toString());
                              return (
                                <div
                                  key={assignment.id}
                                  className="flex items-start justify-between p-4 bg-[var(--card)] rounded-lg hover:bg-[var(--glide-blue-10)] transition-all cursor-pointer border border-[var(--border)] min-h-[44px]"
                                  onClick={() => handleAssignmentClick(assignment)}
                                >
                                  <div className="flex-1 min-w-0 pr-4">
                                    <p className="text-sm font-medium text-[var(--primary-color)] mb-1">
                                      {assignment.name}
                                    </p>
                                    <p className="text-xs text-[var(--secondary-color)] mb-2">
                                      {assignment.course_name || assignment.course_code}
                                    </p>
                                    {assignment.due_at && (
                                      <div className="flex items-center gap-1 text-xs text-[var(--secondary-color)]">
                                        <Clock className="h-3 w-3" />
                                        {new Date(assignment.due_at).toLocaleTimeString('en-US', {
                                          hour: 'numeric',
                                          minute: '2-digit',
                                          hour12: true
                                        })}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${status.color} ${status.bg}`}>
                                      {status.label}
                                    </span>
                                    {isMissingGroup && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isDismissed) {
                                            handleRestoreAssignment(assignment.id.toString());
                                          } else {
                                            handleDismissAssignment(assignment.id.toString());
                                          }
                                        }}
                                        className={`p-2 rounded transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
                                          isDismissed
                                            ? 'text-green-600 hover:bg-green-50'
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-secondary)] hover:bg-[var(--muted)]'
                                        }`}
                                        title={isDismissed ? "Restore assignment" : "Dismiss assignment"}
                                      >
                                        <X className="h-4 w-4" />
                                      </button>
                                    )}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleAssignmentClick(assignment);
                                      }}
                                      className="p-2 text-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] rounded transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                                      title="View in Glide"
                                    >
                                      <MousePointer className="h-4 w-4" />
                                    </button>
                                    {assignment.html_url && (
                                      <a
                                        href={assignment.html_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="p-2 text-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] rounded transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                                        title="Open in Canvas"
                                      >
                                        <ExternalLink className="h-4 w-4" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      <AddTodoModal
        open={isAddGoalModalOpen}
        onOpenChange={setIsAddGoalModalOpen}
        onSave={handleAddGoal}
      />

      {isWeeklyPlanModalOpen && (
        <WeeklyPlanModal
          open={isWeeklyPlanModalOpen}
          onOpenChange={setIsWeeklyPlanModalOpen}
          onPlanGenerated={handlePlanGenerated}
          customPrompts={customPrompts}
        />
      )}

      {isCurrentPlanModalOpen && (
        <CurrentWeeklyPlanModal
          open={isCurrentPlanModalOpen}
          onOpenChange={setIsCurrentPlanModalOpen}
          planData={currentPlanData}
          loading={currentPlanLoading}
          onRegenerate={handleRegeneratePlan}
          onRequestModifications={handleRequestModifications}
          onTaskToggle={handleTaskToggle}
          onTaskOpenAssignment={handleOpenAssignmentFromTask}
        />
      )}

      <CustomPromptsModal
        open={isCustomPromptsModalOpen}
        onOpenChange={setIsCustomPromptsModalOpen}
        onSave={saveCustomPrompts}
        existingPrompts={customPrompts}
      />

      {/* No Assignments Modal */}
      {isNoAssignmentsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-lg shadow-2xl max-w-md w-full mx-4 p-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-900/20 mb-4">
                <Calendar className="h-8 w-8 text-blue-500" />
              </div>
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">
                No Assignments Found
              </h3>
              <p className="text-[var(--secondary-color)] mb-2 leading-relaxed">
                You do not have any upcoming assignments in Canvas to plan around.
              </p>
              <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                The weekly planner needs assignments from your courses to create a study schedule.
                Try syncing your Canvas account or check back after your instructors post new assignments.
              </p>
              <button
                onClick={() => setIsNoAssignmentsModalOpen(false)}
                className="px-6 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:opacity-90 transition-all font-medium shadow-md hover:shadow-lg"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      <EditPlanModal
        open={isEditPlanModalOpen}
        onOpenChange={setIsEditPlanModalOpen}
        tasks={planTasks}
        onTasksChange={handlePlanTasksChange}
        onSave={handleSavePlan}
      />
    </div>
  );
}
