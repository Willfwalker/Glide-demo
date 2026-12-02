'use client';

import React, { useEffect, useState, use, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getCurrentCoursesData, getCourseAssignments, getAssignmentDetails, getCourseAnnouncements, getFavoriteCourses, createNotesDocument, getClassMaterials, createAssignmentDocument, getIdToken, getMaterialById, getCourseDetailSection, markModuleItemDone } from '@/services/api';
import { getDiscussionTopics } from '@/services/discussionService';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { RefreshCw, FileText, BookOpen, Mic, Folder, File, Image, Video, Music, Link as LinkIcon, HelpCircle, MessageSquare, Lock, ChevronDown, ChevronRight, MoreVertical, ArrowLeft, Layers, ExternalLink, ClipboardList, PenTool, CheckCircle2, Circle } from 'lucide-react';
import { DataTable, TableRow } from '@/components/shared/DataTable';
import { MaterialViewer } from '@/components/MaterialViewer';
import { FolderContentsModal } from '@/components/FolderContentsModal';
import { NamePromptModal } from '@/components/NamePromptModal';
import { CourseDetailsModal } from '@/components/CourseDetailsModal';
import { isDiscussionAssignment, getDiscussionRoute } from '@/utils/discussionUtils';
import { getDefaultCourseColor } from '@/lib/utils';
import { isDevelopment } from '@/utils/environment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { User } from '@/types/auth';
import { storeUserName } from '@/services/userNameService';


// Define Auth context interface
interface AuthContextType {
  user: User | null;
  logout: () => Promise<void>;
}

// Define interfaces
interface Teacher {
  id: number;
  display_name: string;
  avatar_image_url?: string;
}

interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  created_at?: string;
  points_possible?: number | null;
  html_url?: string;
  course_id?: number;
  course_name?: string;
  course_code?: string;
  description?: string;
  submission_types?: string[];
  is_quiz_assignment?: boolean;
  quiz_id?: number;
  discussion_topic?: {
    id: number;
    title?: string;
  } | number | null;
  grading_type?: string;
  submission?: {
    submitted_at?: string;
    score?: number;
    grade?: string;
    late?: boolean;
    missing?: boolean;
    graded?: boolean;
    points_possible?: number;
    workflow_state?: string;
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

interface Announcement {
  id: number;
  title: string;
  message?: string;
  html?: string;
  posted_at?: string;
  delayed_post_at?: string;
  context_code?: string;
  course_id?: number;
  context_name?: string;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
  teachers?: Teacher[];
  grade?: number | null;
  grade_letter?: string | null;
  displayName?: string;
  customColor?: string;
}

interface Material {
  id: number | string;
  name: string;
  type: string;
  size?: number;
  url?: string;
  html_url?: string;
  external_url?: string;
  mime_class?: string;
  content_type?: string;
  files_count?: number;
  created_at?: string;
  filename?: string;
  folder_id?: number;
  course_id?: number;
  locked?: boolean;
  hidden?: boolean;
  thumbnail_url?: string;
  content?: string; // For syllabus HTML content
  source?: string; // Source of the material (e.g., 'module', 'canvas')
  module_id?: number; // Module ID if material is from a module
  module_name?: string; // Module name if material is from a module
  position?: number; // Position within the module
  page_url?: string; // Canvas page URL slug for page-type materials
}

interface CourseModuleItem {
  id: number;
  title?: string;
  type?: string;
  content_id?: number;
  url?: string;
  html_url?: string;
  external_url?: string;
  page_url?: string;
  content_details?: {
    due_at?: string;
    points_possible?: number;
    locked_for_user?: boolean;
  };
  completion_requirement?: {
    completed?: boolean;
    type?: string;
    min_score?: number;
  };
}

interface CourseModule {
  id: number;
  name: string;
  state?: string;
  position?: number;
  items?: CourseModuleItem[];
}

interface Discussion {
  id: number;
  title: string;
  message?: string;
  posted_at?: string;
  last_reply_at?: string;
  discussion_entries_count?: number;
  unread_count?: number;
  read_state?: 'read' | 'unread';
  subscription_hold?: string;
  assignment_id?: number;
  delayed_post_at?: string;
  published?: boolean;
  lock_at?: string;
  permissions?: {
    attach?: boolean;
    update?: boolean;
    reply?: boolean;
    delete?: boolean;
  };
  require_initial_post?: boolean;
  user_can_see_posts?: boolean;
  podcast_enabled?: boolean;
  podcast_has_student_posts?: boolean;
  user_name?: string;
  topic_children?: number[];
  group_topic_children?: unknown[];
  root_topic_id?: number;
  podcast_url?: string;
  discussion_type?: string;
  group_category_id?: number;
  attachments?: unknown[];
  html_url?: string;
  url?: string;
  pinned?: boolean;
  group_set?: unknown;
  can_group?: boolean;
  todo_date?: string;
  assignment?: {
    id: number;
    name: string;
    due_at?: string;
    points_possible?: number;
    submission?: {
      submitted_at?: string;
      score?: number;
      grade?: string;
      late?: boolean;
      missing?: boolean;
    };
  };
}

// Define API response interfaces
interface CourseDataResponse {
  courses: Course[];
  courseAssignments: Assignment[];
  announcements: Announcement[];
  source?: string;
  timing?: {
    totalTimeMs: number;
    totalTimeSec: string;
    formattedTime: string;
  };
}

interface AssignmentResponse {
  assignment: Assignment;
}

interface CourseAssignmentsResponse {
  status: string;
  source: string;
  assignments: Assignment[];
  timing: {
    totalTimeMs: number;
    totalTimeSec: string;
    formattedTime: string;
  };
}

interface CourseAnnouncementsResponse {
  status: string;
  source: string;
  courseId: number;
  announcements: Announcement[];
  count: number;
  timing: {
    totalTimeMs: number;
    totalTimeSec: string;
    formattedTime: string;
  };
}

interface FavoriteCourse {
  id: number;
  color?: string;
  displayName?: string;
}

// Simple skeleton loading component
function CourseDetailsSkeleton() {
  return (
    <div className="bg-[var(--white-grey)] rounded-lg shadow-lg p-6 md:p-10">
      {/* Header skeleton */}
      <div className="h-8 w-64 bg-[var(--muted)] rounded-lg mb-6 animate-pulse"></div>

      {/* Tabs skeleton */}
      <div className="flex gap-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-10 w-24 bg-[var(--muted)] rounded-lg animate-pulse"></div>
        ))}
      </div>

      {/* Content rows skeleton */}
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="bg-[var(--muted)] rounded-lg p-4 animate-pulse">
            <div className="h-5 w-3/4 bg-[var(--muted)] rounded-md mb-2"></div>
            <div className="h-4 w-1/3 bg-[var(--muted)] rounded-md"></div>
          </div>
        ))}
      </div>
    </div>
  );
}



export default function CourseDetailsPage({ params }: { params: Promise<{ courseId: string }> }) {
  // Use the 'use' hook to unwrap the params Promise
  const resolvedParams = use(params);
  const courseId = parseInt(resolvedParams.courseId);

  // Get URL search parameters
  const searchParams = useSearchParams();
  const forceRefresh = searchParams.get('forceRefresh') === 'true';

  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [materialSearch, setMaterialSearch] = useState('');
  const [discussionSearch, setDiscussionSearch] = useState('');
  const [testSearch, setTestSearch] = useState('');
  const [sortOption, setSortOption] = useState<string>('due-date-asc');
  const [discussionSortOption, setDiscussionSortOption] = useState<string>('due-date-asc');
  const [testSortOption, setTestSortOption] = useState<string>('due-date-asc');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [discussionStatusFilter, setDiscussionStatusFilter] = useState<string>('all');
  const [testStatusFilter, setTestStatusFilter] = useState<string>('all');

  const [autoRefreshing, setAutoRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'assignments' | 'tests' | 'discussions' | 'announcements' | 'materials'>('assignments');
  const [docMessage, setDocMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showModulesInMainView, setShowModulesInMainView] = useState(false);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [pendingDocCreation, setPendingDocCreation] = useState<{format: string, assignmentId: string} | null>(null);
  const [pendingNotesCreation, setPendingNotesCreation] = useState<{courseId: number, courseName: string} | null>(null);
  const [expandedAnnouncements, setExpandedAnnouncements] = useState<Set<number>>(new Set());
  const [expandedModules, setExpandedModules] = useState<Set<number | string>>(new Set()); // Track which modules are expanded, all collapsed by default
  const [courseModules, setCourseModules] = useState<CourseModule[]>([]);
  const [courseModulesLoading, setCourseModulesLoading] = useState(false);
  const [courseModulesError, setCourseModulesError] = useState<string | null>(null);
  const hasToggledModulesRef = useRef(false);
  const [completingItems, setCompletingItems] = useState<Set<string>>(new Set()); // item IDs currently being marked

  // Material viewer state with modal stack support
  const [modalStack, setModalStack] = useState<Material[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [isMaterialViewerOpen, setIsMaterialViewerOpen] = useState(false);
  const [viewingModuleItem, setViewingModuleItem] = useState<{ moduleId: number; itemId: number; completionRequirement?: { type?: string; completed?: boolean } } | null>(null);

  // Folder modal state
  const [selectedFolder, setSelectedFolder] = useState<{ id: string; name: string } | null>(null);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [courseData, setCourseData] = useState<{
    loading: boolean;
    gradesLoading: boolean;
    assignmentsLoading: boolean;
    announcementsLoading: boolean;
    discussionsLoading: boolean;
    discussionsFetched: boolean;
    materialsLoading: boolean;
    error: string | null;
    course: Course | null;
    assignments: Assignment[];
    announcements: Announcement[];
    discussions: Discussion[];
    materials: Material[];
    courseSource?: string;
    courseTiming?: {
      totalTimeMs: number;
      totalTimeSec: string;
      formattedTime: string;
    };
    assignmentsSource?: string;
    assignmentsTiming?: {
      totalTimeMs: number;
      totalTimeSec: string;
      formattedTime: string;
    };
    announcementsSource?: string;
    announcementsTiming?: {
      totalTimeMs: number;
      totalTimeSec: string;
      formattedTime: string;
    };
    discussionsSource?: string;
    discussionsTiming?: {
      totalTimeMs: number;
      totalTimeSec: string;
      formattedTime: string;
    };
    materialsSource?: string;
    materialsTiming?: {
      totalTimeMs: number;
      totalTimeSec: string;
      formattedTime: string;
    };
  }>({
    loading: true,
    gradesLoading: false,
    assignmentsLoading: true,
    announcementsLoading: true,
    discussionsLoading: false,
    discussionsFetched: false,
    materialsLoading: false,
    error: null,
    course: null,
    assignments: [],
    announcements: [],
    discussions: [],
    materials: [],
    courseSource: undefined,
    courseTiming: undefined
  });

  const { user } = useAuth() as AuthContextType;
  const router = useRouter();

  // Handle OAuth success
  const handleOAuthSuccess = useCallback(async (code: string) => {
    if (!user || (!pendingDocCreation && !pendingNotesCreation)) {
      return;
    }

    try {
      // Exchange code for tokens
      const token = await getIdToken();

      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      // Check if this user signed up with Google initially
      const isGoogleUser = user.providerData?.some(
        provider => provider.providerId === 'google.com'
      ) ?? false;

      // If user didn't sign up with Google initially, treat this as a sign-up flow
      // to ensure proper token handling and scope validation
      const isSignUpFlow = !isGoogleUser;

      const response = await fetch(`${backendUrl}/api/google/oauth-callback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          code,
          isSignUpFlow: isSignUpFlow
        })
      });

      await response.json();

      if (response.ok) {
        setDocMessage({
          type: 'success',
          text: 'Google authentication successful! Retrying document creation...'
        });
        setTimeout(() => setDocMessage(null), 3000);

        // OAuth successful - retry pending document creation after a short delay
        // to ensure tokens are fully stored
        setTimeout(() => {
          if (pendingDocCreation) {
            handleCreateAssignmentDoc(pendingDocCreation.format, pendingDocCreation.assignmentId);
            setPendingDocCreation(null);
          }

          if (pendingNotesCreation) {
            handleCreateNotesDoc(pendingNotesCreation.courseId, pendingNotesCreation.courseName);
            setPendingNotesCreation(null);
          }
        }, 1000); // 1 second delay to ensure tokens are stored
      } else {
        throw new Error('Failed to exchange OAuth code');
      }
    } catch (error) {
      console.error('OAuth callback error:', error);
      setDocMessage({
        type: 'error',
        text: 'Failed to complete Google authentication'
      });
      setTimeout(() => setDocMessage(null), 5000);
      // Clear pending states on error
      setPendingDocCreation(null);
      setPendingNotesCreation(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, pendingDocCreation, pendingNotesCreation]);

  // Handle OAuth callback messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
        handleOAuthSuccess(event.data.code);
      } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
        setDocMessage({
          type: 'error',
          text: `OAuth error: ${event.data.error}`
        });
        setTimeout(() => setDocMessage(null), 5000);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [pendingDocCreation, pendingNotesCreation, handleOAuthSuccess]);

  // Helper function to strip HTML tags from text
  const stripHtmlTags = (html: string) => {
    if (!html) return '';

    // Simple regex-based HTML stripping that works reliably
    const result = html
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&nbsp;/g, ' ') // Replace non-breaking spaces
      .replace(/&amp;/g, '&') // Replace HTML entities
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .trim(); // Remove leading/trailing whitespace
    
    // Filter out Arabic text and replace with English equivalent
    const arabicRegex = /[\u0600-\u06FF]/;
    if (arabicRegex.test(result)) {
      // Check for common Canvas security messages in Arabic
      if (result.includes('تم تأمين هذا الموضوع')) {
        return 'This topic is secured until the specified date';
      }
      // For other Arabic content, return empty string to hide it
      return '';
    }
    
    return result;
  };

  // Helper function to merge course settings with course data
  const mergeCourseSettings = useCallback(async (course: Course | null) => {
    if (!course) return course;

    try {
      const favorites = await getFavoriteCourses() as FavoriteCourse[];
      const favoriteData = favorites?.find((fav: FavoriteCourse) => fav.id === course.id);

      return {
        ...course,
        customColor: favoriteData?.color || course.customColor,
        displayName: favoriteData?.displayName || course.displayName
      };
    } catch (error) {
      console.error('Error fetching course settings:', error);
      return course;
    }
  }, []);

  // Fetch materials for the course
  const fetchMaterials = useCallback(async (forceRefresh = false) => {
    if (!courseId) return;

    try {
      setCourseData(prev => ({ ...prev, materialsLoading: true }));

      const startTime = Date.now();
      let materialsResponse;

      if (forceRefresh) {
        // Use direct fetch with force_refresh parameter
        const { getIdToken } = await import('@/services/api');
        const token = await getIdToken();

        // Use the correct API URL (backend port 3001, not frontend port 3000)
        const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');
        const response = await fetch(`${API_URL}/classes/${courseId}/materials?force_refresh=true`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch materials');
        }

        materialsResponse = await response.json();
      } else {
        materialsResponse = await getClassMaterials(courseId.toString()) as { materials: Material[], source: string };
      }

      const endTime = Date.now();

      const timing = {
        totalTimeMs: endTime - startTime,
        totalTimeSec: ((endTime - startTime) / 1000).toFixed(2),
        formattedTime: `${((endTime - startTime) / 1000).toFixed(2)}s`
      };

      setCourseData(prev => ({
        ...prev,
        materials: materialsResponse.materials || [],
        materialsSource: materialsResponse.source,
        materialsTiming: timing,
        materialsLoading: false
      }));
    } catch (error: unknown) {
      console.error('Error fetching materials:', error);

      let errorMessage = 'Failed to fetch materials';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (error && typeof error === 'object') {
        if ('response' in error && error.response && typeof error.response === 'object') {
          const response = error.response as { status?: number; data?: { error?: string; detail?: string } };
          if (response.status === 404) {
            errorMessage = 'Materials not found for this course';
          } else if (response.data?.error) {
            errorMessage = response.data.error;
          } else if (response.data?.detail) {
            errorMessage = response.data.detail;
          }
        }
      }

      setCourseData(prev => ({
        ...prev,
        materialsLoading: false,
        error: errorMessage
      }));
    }
  }, [courseId]);

  // Fetch discussions for the course
  const fetchDiscussions = useCallback(async (forceRefresh = false) => {
    if (!courseId) return;

    try {
      setCourseData(prev => ({ ...prev, discussionsLoading: true }));

      const startTime = Date.now();

      const discussionsResponse = await getDiscussionTopics(courseId.toString(), {
        include: ['all_dates', 'sections', 'sections_user_count'],
        orderBy: 'recent_activity'
      });

      const endTime = Date.now();
      const timing = {
        totalTimeMs: endTime - startTime,
        totalTimeSec: ((endTime - startTime) / 1000).toFixed(2),
        formattedTime: `${((endTime - startTime) / 1000).toFixed(2)}s`
      };

      setCourseData(prev => ({
        ...prev,
        discussions: discussionsResponse || [],
        discussionsSource: forceRefresh ? 'api' : 'database',
        discussionsTiming: timing,
        discussionsLoading: false,
        discussionsFetched: true
      }));
    } catch (error) {
      console.error('Error fetching discussions:', error);
      let errorMessage = 'Failed to fetch discussions';

      if (error && typeof error === 'object' && 'response' in error) {
        const response = error.response as { data?: { detail?: string } };
        if (response?.data?.detail) {
          errorMessage = response.data.detail;
        }
      }

      setCourseData(prev => ({
        ...prev,
        discussionsLoading: false,
        discussionsFetched: true,
        error: errorMessage
      }));
    }
  }, [courseId]);

  // Fetch modules (module structure + module items) for the inline modules view
  const fetchCourseModules = useCallback(async () => {
    if (!courseId) return;

    try {
      setCourseModulesLoading(true);
      setCourseModulesError(null);

      const response = await getCourseDetailSection(courseId, 'modules') as { data?: CourseModule[] };
      setCourseModules(Array.isArray(response?.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching course modules:', error);
      setCourseModules([]);
      setCourseModulesError('Failed to load modules.');
    } finally {
      setCourseModulesLoading(false);
    }
  }, [courseId]);

  // Mark a module item as done
  const handleMarkModuleItemDone = useCallback(async (moduleId: number, itemId: number) => {
    const key = `${moduleId}-${itemId}`;
    if (completingItems.has(key)) return;

    setCompletingItems(prev => new Set(prev).add(key));
    try {
      await markModuleItemDone(courseId, moduleId, itemId);
      // Update local state to reflect completion immediately
      setCourseModules(prev => prev.map(mod => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          items: mod.items?.map(item =>
            item.id === itemId
              ? { ...item, completion_requirement: { ...item.completion_requirement, completed: true } }
              : item
          )
        };
      }));
      // Re-fetch modules from Canvas to get updated lock states for newly unlocked items
      fetchCourseModules();
    } catch (error) {
      console.error('Error marking module item as done:', error);
    } finally {
      setCompletingItems(prev => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }, [courseId, completingItems, fetchCourseModules]);

  // Define handleRefresh with useCallback to avoid dependency issues
  const handleRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      setError('');
      
      // Reset loading states for assignments, announcements, and materials
      setCourseData(prev => ({
        ...prev,
        assignmentsLoading: true,
        announcementsLoading: true,
        materialsLoading: true
      }));

      // Fetch fresh data with force refresh
      const courseData = await getCurrentCoursesData(true) as CourseDataResponse; // Force refresh from Canvas API
      setCourseData(prev => ({...prev, courseSource: courseData.source, courseTiming: courseData.timing}));

      // Find the specific course
      let course = courseData.courses?.find(c => c.id === courseId) || null;

      // Merge course settings (display name, color) from favorites
      course = await mergeCourseSettings(course);

      // Filter assignments for this course with force refresh
      const courseAssignmentsResponse = await getCourseAssignments(courseId, true, true) as CourseAssignmentsResponse; // Force refresh from Canvas API with includeDetails=true
      const courseAssignments = courseAssignmentsResponse.assignments || [];

      // Set initial data (without announcements for now)
      setCourseData({
        loading: false,
        gradesLoading: false,
        assignmentsLoading: true,
        announcementsLoading: true,
        discussionsLoading: true,
        discussionsFetched: false,
        materialsLoading: true,
        error: null,
        course: course || null,
        assignments: [],
        announcements: [],
        discussions: [],
        materials: [],
        courseSource: courseData.source,
        courseTiming: courseData.timing
      });

      // Hide skeleton now that basic course data is loaded - only if we have course data
      if (course) {
        setRefreshing(false);
      }

      // Fetch announcements using the new dedicated endpoint (refresh)
      try {
        const announcementsData = await getCourseAnnouncements(courseId, true) as CourseAnnouncementsResponse; // Force refresh from Canvas API

        // Update announcements with the new data
        setCourseData(prev => ({
          ...prev,
          announcementsLoading: false,
          announcements: announcementsData.announcements || [],
          announcementsSource: announcementsData.source,
          announcementsTiming: announcementsData.timing
        }));
      } catch (announcementError) {
        console.error('Error refreshing course announcements:', announcementError);
        // Set empty announcements on error
        setCourseData(prev => ({
          ...prev,
          announcementsLoading: false,
          announcements: [],
          announcementsSource: 'error',
          announcementsTiming: { totalTimeMs: 0, totalTimeSec: "0.00", formattedTime: "0s" }
        }));
      }

      // Fetch detailed assignment data for each assignment
      if (courseAssignments.length > 0) {
        try {
          // Set grades loading state to true
          setCourseData(prev => ({
            ...prev,
            gradesLoading: true
          }));

          // Create an array of promises for fetching assignment details
          const assignmentPromises = courseAssignments.map(async (assignment: Assignment) => {
            try {
              const detailedData = await getAssignmentDetails(courseId, assignment.id) as AssignmentResponse | null;
              // Handle null (404) or missing assignment data gracefully
              if (!detailedData?.assignment) {
                return assignment; // Return original assignment if not found
              }
              return detailedData.assignment;
            } catch (error) {
              console.error(`Error fetching details for assignment ${assignment.id}:`, error);
              return assignment; // Return original assignment if fetch fails
            }
          });

          // Wait for all promises to resolve
          const detailedAssignments = await Promise.all(assignmentPromises);

          // Update the course data with detailed assignments and set gradesLoading to false
          setCourseData(prev => ({
            ...prev,
            assignments: detailedAssignments,
            assignmentsLoading: false,
            gradesLoading: false,
            assignmentsSource: courseAssignmentsResponse.source,
            assignmentsTiming: courseAssignmentsResponse.timing
          }));
        } catch (detailsError) {
          console.error('Error fetching detailed assignment data:', detailsError);
          // Set gradesLoading to false even on error
          setCourseData(prev => ({
            ...prev,
            assignmentsLoading: false,
            gradesLoading: false
          }));
        }
      } else {
        // No assignments to load, set loading to false
        setCourseData(prev => ({
          ...prev,
          assignmentsLoading: false,
          assignmentsSource: courseAssignmentsResponse.source,
          assignmentsTiming: courseAssignmentsResponse.timing
        }));
      }

      // Refresh materials with force refresh
      try {
        await fetchMaterials(true); // Force refresh materials from Canvas API
      } catch (materialsError) {
        console.error('Error refreshing course materials:', materialsError);
        // Set materials loading to false on error
        setCourseData(prev => ({
          ...prev,
          materialsLoading: false,
          materialsSource: 'error'
        }));
      }

      // Refresh discussions with force refresh
      try {
        await fetchDiscussions(true); // Force refresh discussions from Canvas API
      } catch (discussionsError) {
        console.error('Error refreshing course discussions:', discussionsError);
        // Set discussions loading to false on error
        setCourseData(prev => ({
          ...prev,
          discussionsLoading: false,
          discussionsFetched: true,
          discussionsSource: 'error'
        }));
      }

      // Show success message
      setError('Course data refreshed successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => {
        setError('');
      }, 3000);
    } catch (err: unknown) {
      console.error('Failed to refresh course data:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setCourseData(prev => ({
        ...prev,
        error: errorMessage,
        assignmentsLoading: false,
        announcementsLoading: false
      }));
      setError('Failed to refresh course data: ' + errorMessage);
      setRefreshing(false);
    } finally {
      setAutoRefreshing(false);
    }
  }, [courseId, mergeCourseSettings, fetchMaterials, fetchDiscussions]);

  // Handle name save
  const handleNameSave = useCallback(async (name: string) => {
    try {
      // Store the name
      await storeUserName(name);

      // Close the modal
      setShowNamePrompt(false);

      // Retry document creation if there's a pending request
      if (pendingNotesCreation) {
        const result = await createNotesDocument(pendingNotesCreation.courseId, pendingNotesCreation.courseName);

        setDocMessage({
          type: 'success',
          text: `Notes document created successfully! Opening in new tab...`
        });
        setTimeout(() => setDocMessage(null), 5000);

        // Open the document in a new tab
        const resultData = result as any;
        if (resultData.documentUrl) {
          window.open(resultData.documentUrl, '_blank');
        }

        // Clear pending state
        setPendingNotesCreation(null);
      }
    } catch (error) {
      console.error('Error saving name:', error);
      setDocMessage({
        type: 'error',
        text: 'Failed to save name. Please try again.'
      });
      setTimeout(() => setDocMessage(null), 5000);
    }
  }, [pendingNotesCreation]);

  // Handle creating notes document
  const handleCreateNotesDoc = async (courseId: number, courseName: string) => {
    setDocMessage(null);

    try {
      const result = await createNotesDocument(courseId, courseName);

      setDocMessage({
        type: 'success',
        text: `Notes document created successfully! Opening in new tab...`
      });
      setTimeout(() => setDocMessage(null), 5000);

      // Open the document in a new tab
      const resultData = result as any;
      if (resultData.documentUrl) {
        window.open(resultData.documentUrl, '_blank');
      }
    } catch (error: unknown) {
      console.error('Error creating notes document:', error);

      // Handle user name required error
      const requiresUserName = error && typeof error === 'object' && 'requiresUserName' in error;
      if (requiresUserName) {
        // Set pending creation state so we can retry after name is provided
        setPendingNotesCreation({ courseId, courseName });

        // Show name prompt modal
        setShowNamePrompt(true);

        // Don't show error message - the modal will handle it
        return;
      }

      // Handle Google OAuth error specially
      const isGoogleAuthError = error && typeof error === 'object' && 'isGoogleAuthError' in error;
      if (isGoogleAuthError) {
        // Set pending creation state so we can retry after OAuth
        setPendingNotesCreation({ courseId, courseName });

        const errorMessage = error && typeof error === 'object' && 'message' in error
          ? (error as { message: string }).message
          : 'Google authentication required. Please complete authentication and try again.';

        setDocMessage({
          type: 'error',
          text: errorMessage
        });

        // Don't clear the creating state yet - wait for OAuth completion
        return;
      } else {
        setDocMessage({
          type: 'error',
          text: `Failed to create notes document: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }
    }
  };

  const handleNotesOptionSelect = (option: 'doc' | 'guided' | 'lecture') => {
    if (!courseData.course) return;

    setShowNotesModal(false);

    switch (option) {
      case 'doc':
        handleCreateNotesDoc(
          courseData.course.id,
          courseData.course.displayName || courseData.course.name
        );
        break;
      case 'guided':
        router.push(`/study-center/guided-notes?courseId=${courseData.course.id}`);
        break;
      case 'lecture':
        router.push(`/study-center/lecture-summarizer?courseId=${courseData.course.id}`);
        break;
    }
  };

  // Handle creating assignment document for testing (unused but kept for potential future use)
  const handleCreateAssignmentDoc = async (format: string, assignmentId?: string) => {
    if (!assignmentId) {
      // For testing purposes, use the first assignment if available
      const firstAssignment = courseData.assignments?.[0];
      if (!firstAssignment) {
        setDocMessage({
          type: 'error',
          text: 'No assignments available to test with'
        });
        setTimeout(() => setDocMessage(null), 5000);
        return;
      }
      assignmentId = firstAssignment.id.toString();
    }

    try {
      const result = await createAssignmentDocument(assignmentId, format) as any;

      if (result.success && result.documentUrl) {
        // Open the document in a new tab
        window.open(result.documentUrl, '_blank');
        setDocMessage({
          type: 'success',
          text: `${format} document created successfully!`
        });
        setTimeout(() => setDocMessage(null), 5000);
      }
    } catch (error: unknown) {
      console.error('Error creating assignment document:', error);

      // Handle Google OAuth error specially
      const isGoogleAuthError = error && typeof error === 'object' && 'isGoogleAuthError' in error;
      if (isGoogleAuthError) {
        // Set pending creation state so we can retry after OAuth
        setPendingDocCreation({ format, assignmentId: assignmentId || '' });

        const errorMessage = error && typeof error === 'object' && 'message' in error
          ? (error as { message: string }).message
          : 'Google authentication required. Please complete authentication and try again.';

        setDocMessage({
          type: 'error',
          text: errorMessage
        });

        // Don't clear the creating state yet - wait for OAuth completion
        return;
      } else {
        setDocMessage({
          type: 'error',
          text: `Failed to create ${format} document: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }

      // Clear message after 10 seconds for auth errors, 5 for others
      setTimeout(() => setDocMessage(null), isGoogleAuthError ? 10000 : 5000);
    }
  };

  // Enhanced linked material handling with modal stack support
  const handleOpenLinkedMaterial = useCallback(async (materialId: string, materialName: string) => {
    
    try {
      // Fetch material details from API
      const material = await getMaterialById(courseId.toString(), materialId) as Material;
      
      // Push current material to stack if one is open
      if (selectedMaterial) {
        setModalStack(prev => [...prev, selectedMaterial]);
      }
      
      // Open new material modal
      setSelectedMaterial(material);
      setIsMaterialViewerOpen(true);
      
    } catch (error) {
      console.error('Error fetching linked material:', error);
      // Create a simple material object as fallback
      const fallbackMaterial: Material = {
        id: materialId,
        name: materialName,
        type: 'file',
        content_type: 'application/octet-stream'
      };
      
      // Push current material to stack if one is open
      if (selectedMaterial) {
        setModalStack(prev => [...prev, selectedMaterial]);
      }
      
      // Open fallback material modal
      setSelectedMaterial(fallbackMaterial);
      setIsMaterialViewerOpen(true);
    }
  }, [courseId, selectedMaterial]);



  // Fetch materials when materials tab becomes active
  useEffect(() => {
    if (activeTab === 'materials' && courseData.materials && courseData.materials.length === 0 && !courseData.materialsLoading) {
      fetchMaterials();
    }
  }, [activeTab, courseData.materials, courseData.materialsLoading, fetchMaterials]);

  // Fetch discussions when discussions tab becomes active
  useEffect(() => {
    if (activeTab === 'discussions' && !courseData.discussionsFetched && !courseData.discussionsLoading) {
      fetchDiscussions();
    }
  }, [activeTab, courseData.discussionsFetched, courseData.discussionsLoading, fetchDiscussions]);

  // Fetch module structure for inline modules view and ensure discussions are available for status enrichment
  useEffect(() => {
    if (!showModulesInMainView) return;

    if (!courseModulesLoading && courseModules.length === 0 && !courseModulesError) {
      fetchCourseModules();
    }

    if (!courseData.discussionsFetched && !courseData.discussionsLoading) {
      fetchDiscussions();
    }
  }, [
    showModulesInMainView,
    courseModulesLoading,
    courseModules.length,
    courseModulesError,
    fetchCourseModules,
    courseData.discussionsFetched,
    courseData.discussionsLoading,
    fetchDiscussions
  ]);

  // Fetch course data
  useEffect(() => {
    if (!user) {
      return;
    }

    const fetchCourseData = async () => {
      try {
        // Only show loading skeleton if we don't have data yet
        // This prevents flashing when the effect re-runs with existing content
        setCourseData(prev => ({
          ...prev,
          loading: prev.course === null, // Only show skeleton if no course data yet
          assignmentsLoading: prev.assignments.length === 0,
          announcementsLoading: prev.announcements.length === 0,
          error: null
        }));

        // Use Promise.allSettled to fetch all data simultaneously
        const promises = [
          (async () => {
            const result = await getCurrentCoursesData() as CourseDataResponse;
            return { type: 'course', data: result };
          })(),
          (async () => {
            const result = await getCourseAssignments(courseId, forceRefresh, true) as CourseAssignmentsResponse; // Get full data with submission info
            return { type: 'assignments', data: result };
          })(),
          (async () => {
            const result = await getCourseAnnouncements(courseId) as CourseAnnouncementsResponse;
            return { type: 'announcements', data: result };
          })()
        ];

        const results = await Promise.allSettled(promises);

        let course = null;
        let courseAssignments: Assignment[] = [];
        let courseAssignmentsResponse: CourseAssignmentsResponse | null = null;
        let announcementsData: CourseAnnouncementsResponse | null = null;

        // Process results and update state
        results.forEach((result) => {
          if (result.status === 'fulfilled') {
            const { type, data } = result.value;

            switch (type) {
              case 'course':
                const courseData = data as CourseDataResponse;
                course = courseData.courses?.find(c => c.id === courseId) || null;
                break;
              case 'assignments':
                courseAssignmentsResponse = data as CourseAssignmentsResponse;
                courseAssignments = courseAssignmentsResponse.assignments || [];
                break;
              case 'announcements':
                announcementsData = data as CourseAnnouncementsResponse;
                break;
            }
          } else {
            // Handle individual failures silently - errors will be shown in UI
          }
        });

        // Merge course settings (display name, color) from favorites
        if (course) {
          course = await mergeCourseSettings(course);
        }

        // Set initial course data with essential assignment data (title, due date, status, grade)
        setCourseData({
          loading: false,
          gradesLoading: false, // Essential data is loaded, detailed loading happens in background
          assignmentsLoading: false, // Essential assignments are loaded
          announcementsLoading: false, // Announcements are loaded
          discussionsLoading: false, // Discussions will be loaded separately
          discussionsFetched: false,
          materialsLoading: false,
          error: null,
          course: course,
          assignments: courseAssignments, // Essential assignment data (title, due date, status, grade)
          announcements: announcementsData ? (announcementsData as CourseAnnouncementsResponse).announcements : [],
          discussions: [], // Will be loaded separately
          materials: [],
          courseSource: results[0].status === 'fulfilled' ? (results[0].value.data as CourseDataResponse).source : undefined,
          courseTiming: results[0].status === 'fulfilled' ? (results[0].value.data as CourseDataResponse).timing : undefined,
          assignmentsSource: courseAssignmentsResponse ? (courseAssignmentsResponse as CourseAssignmentsResponse).source : undefined,
          assignmentsTiming: courseAssignmentsResponse ? (courseAssignmentsResponse as CourseAssignmentsResponse).timing : undefined,
          announcementsSource: announcementsData ? (announcementsData as CourseAnnouncementsResponse).source : undefined,
          announcementsTiming: announcementsData ? (announcementsData as CourseAnnouncementsResponse).timing : undefined
        });

        // Start background preloading of assignment details (non-blocking)
        if (courseAssignments.length > 0) {
          // Background preloading - doesn't block the UI
          setTimeout(async () => {
            try {
              // Preload assignment details in background, one by one to avoid overwhelming the server
              for (const assignment of courseAssignments) {
                try {
                  await getAssignmentDetails(courseId, assignment.id);
                  // Don't update UI - just cache the data for when user clicks
                } catch {
                  // Silently handle preload failures
                }

                // Small delay between requests to be gentle on the server
                await new Promise(resolve => setTimeout(resolve, 100));
              }
            } catch {
              // Silently handle background preloading failures
            }
          }, 500); // Start preloading 500ms after page is ready
        }


      } catch (err: unknown) {
        console.error('Failed to fetch course data:', err);
        setCourseData(prev => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to fetch course data'
        }));
      }
    };

    fetchCourseData();
  }, [user, router, courseId, mergeCourseSettings, handleRefresh, forceRefresh]);

  // Show skeleton while loading - ProtectedRoute already handles auth loading screen
  // so we just need to show content/skeleton here (no second loading overlay)

  return (
    <>
      <Header title={courseData.course?.displayName || courseData.course?.name || 'Course Details'} />
      <Breadcrumb />

      {/* Floating Toast Notification - doesn't affect layout */}
      {error && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-xl p-4 text-sm font-medium shadow-lg transition-all duration-300 ${
            error.includes('successfully')
              ? 'bg-green-50 text-green-800 border border-green-100'
              : 'bg-red-50 text-red-800 border border-red-100'
          }`}
          data-testid="refresh-message"
        >
          {error.includes('successfully') && (
            <svg className="inline-block mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          )}
          {error}
        </div>
      )}

      {/* Content - always render, show skeleton when loading */}
      <div className="px-4 sm:px-6 py-4 sm:py-6" suppressHydrationWarning>

        {courseData.error && (
          <div className="mb-4 rounded-md bg-yellow-50 p-4 text-sm text-yellow-700">
            Course data error: {courseData.error}
          </div>
        )}

        {courseData.loading || refreshing || autoRefreshing ? (
          <CourseDetailsSkeleton />
        ) : courseData.course ? (
          <>
            {/* Document Creation Message */}
            {docMessage && (
              <div className={`mb-4 p-3 sm:p-4 rounded-lg text-sm sm:text-base ${
                docMessage.type === 'success'
                  ? 'bg-green-50 border border-green-200 text-green-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}>
                {docMessage.text}
              </div>
            )}

            {/* Enhanced DataTable with Header, Tabs, and Content */}
            <DataTable
              header={{
                title: courseData.course.displayName || courseData.course.name,
                subtitle: `${courseData.course.course_code} • ${courseData.course.teachers && courseData.course.teachers.length > 0 ? `Dr ${courseData.course.teachers[0].display_name}` : 'No instructor'}`,
                customColor: getDefaultCourseColor(courseData.course.id, courseData.course.customColor),
                grade: courseData.course.grade,
                actionButton: {
                  label: 'Take Notes',
                  onClick: () => {
                    if (!courseData.course) return;
                    setShowNotesModal(true);
                  }
                },
                refreshButton: {
                  label: refreshing || autoRefreshing ? 'Refreshing...' : 'Refresh Class',
                  onClick: handleRefresh,
                  disabled: refreshing || autoRefreshing,
                  icon: <RefreshCw className={`h-4 w-4 ${refreshing || autoRefreshing ? 'animate-spin' : ''}`} />
                },
                iconButton: {
                  icon: <MoreVertical className="w-5 h-5" />,
                  onClick: () => {
                    setShowDetailsModal(true);
                  },
                  ariaLabel: 'Course details'
                }
              }}
              tabs={{
                tabs: [
                  { id: 'assignments', label: 'Assignments' },
                  { id: 'tests', label: 'Tests' },
                  { id: 'discussions', label: 'Discussions' },
                  { id: 'announcements', label: 'News' },
                  { id: 'materials', label: 'Materials' }
                ],
                activeTab: activeTab,
                onTabChange: (tabId) => {
                  const nextTab = tabId as 'assignments' | 'tests' | 'discussions' | 'announcements' | 'materials';
                  setActiveTab(nextTab);
                  if (nextTab !== 'assignments') {
                    setShowModulesInMainView(false);
                    hasToggledModulesRef.current = false;
                    setExpandedModules(new Set());
                  }
                },
                customColor: courseData.course.customColor || '#7B68EE'
              }}
              loading={
                (activeTab === 'assignments' && (showModulesInMainView ? courseModulesLoading : courseData.assignmentsLoading)) ||
                (activeTab === 'tests' && courseData.assignmentsLoading) ||
                (activeTab === 'discussions' && courseData.discussionsLoading) ||
                (activeTab === 'announcements' && courseData.announcementsLoading) ||
                (activeTab === 'materials' && courseData.materialsLoading)
              }
              searchFilter={activeTab === 'assignments' && !courseData.assignmentsLoading ? {
                ...(showModulesInMainView ? {
                  searchValue: materialSearch,
                  onSearchChange: setMaterialSearch,
                  searchPlaceholder: 'Search modules...',
                  customButtons: [
                    {
                      label: 'Assignments',
                      variant: 'outline' as const,
                      icon: <ArrowLeft className="w-3.5 h-3.5" />,
                      onClick: () => { setShowModulesInMainView(false); hasToggledModulesRef.current = false; setExpandedModules(new Set()); }
                    }
                  ]
                } : courseData.assignments.length > 0 ? {
                  searchValue: assignmentSearch,
                  onSearchChange: setAssignmentSearch,
                  searchPlaceholder: 'Search assignments...',
                  sortValue: sortOption,
                  onSortChange: setSortOption,
                  sortOptions: [
                    { value: 'due-date-asc', label: 'Due Date (Earliest)' },
                    { value: 'due-date-desc', label: 'Due Date (Latest)' },
                    { value: 'name-asc', label: 'Name (A-Z)' },
                    { value: 'name-desc', label: 'Name (Z-A)' },
                    { value: 'status', label: 'Status' }
                  ],
                  filterValue: statusFilter,
                  onFilterChange: setStatusFilter,
                  filterOptions: [
                    { value: 'all', label: 'All Status' },
                    { value: 'submitted', label: 'Submitted' },
                    { value: 'not-submitted', label: 'Not Submitted' },
                    { value: 'missing', label: 'Missing' },
                    { value: 'late', label: 'Late' }
                  ],
                  customButtons: [
                    {
                      label: 'Modules',
                      icon: <Layers className="w-3.5 h-3.5" />,
                      onClick: () => {
                        setShowModulesInMainView(true);
                        if (courseModules.length === 0 && !courseModulesLoading) {
                          fetchCourseModules();
                        }
                      }
                    }
                  ]
                } : {
                  customButtons: [
                    {
                      label: 'Modules',
                      icon: <Layers className="w-3.5 h-3.5" />,
                      onClick: () => {
                        setShowModulesInMainView(true);
                        if (courseModules.length === 0 && !courseModulesLoading) {
                          fetchCourseModules();
                        }
                      }
                    }
                  ]
                })
              } : activeTab === 'tests' && !courseData.assignmentsLoading && courseData.assignments.length > 0 ? {
                searchValue: testSearch,
                onSearchChange: setTestSearch,
                searchPlaceholder: 'Search tests...',
                sortValue: testSortOption,
                onSortChange: setTestSortOption,
                sortOptions: [
                  { value: 'due-date-asc', label: 'Due Date (Earliest)' },
                  { value: 'due-date-desc', label: 'Due Date (Latest)' },
                  { value: 'name-asc', label: 'Name (A-Z)' },
                  { value: 'name-desc', label: 'Name (Z-A)' },
                  { value: 'status', label: 'Status' }
                ],
                filterValue: testStatusFilter,
                onFilterChange: setTestStatusFilter,
                filterOptions: [
                  { value: 'all', label: 'All Status' },
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'not-submitted', label: 'Not Submitted' },
                  { value: 'missing', label: 'Missing' },
                  { value: 'late', label: 'Late' }
                ]
              } : activeTab === 'discussions' && !courseData.discussionsLoading && courseData.discussions.length > 0 ? {
                searchValue: discussionSearch,
                onSearchChange: setDiscussionSearch,
                searchPlaceholder: 'Search discussions...',
                sortValue: discussionSortOption,
                onSortChange: setDiscussionSortOption,
                sortOptions: [
                  { value: 'due-date-asc', label: 'Due Date (Earliest)' },
                  { value: 'due-date-desc', label: 'Due Date (Latest)' },
                  { value: 'last-reply-desc', label: 'Last Reply (Recent)' },
                  { value: 'last-reply-asc', label: 'Last Reply (Oldest)' },
                  { value: 'posted-desc', label: 'Posted Date (Recent)' },
                  { value: 'posted-asc', label: 'Posted Date (Oldest)' },
                  { value: 'title-asc', label: 'Title (A-Z)' },
                  { value: 'title-desc', label: 'Title (Z-A)' },
                  { value: 'replies-desc', label: 'Most Replies' },
                  { value: 'replies-asc', label: 'Least Replies' },
                  { value: 'graded-first', label: 'Graded First' }
                ],
                filterValue: discussionStatusFilter,
                onFilterChange: setDiscussionStatusFilter,
                filterOptions: [
                  { value: 'all', label: 'All Status' },
                  { value: 'unread', label: 'Unread' },
                  { value: 'active', label: 'Active' },
                  { value: 'locked', label: 'Locked' },
                  { value: 'unpublished', label: 'Unpublished' },
                  { value: 'graded', label: 'Graded Only' },
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'not-submitted', label: 'Not Submitted' },
                  { value: 'missing', label: 'Missing' }
                ]
              } : activeTab === 'materials' && !courseData.materialsLoading && courseData.materials.length > 0 ? {
                searchValue: materialSearch,
                onSearchChange: setMaterialSearch,
                searchPlaceholder: 'Search materials...'
              } : undefined}
              columns={(() => {
                if (activeTab === 'assignments') {
                  if (showModulesInMainView) {
                    return [{ key: 'content', label: 'Content' }];
                  }
                  return [
                    { key: 'title', label: 'Title' },
                    { key: 'points', label: 'Points' },
                    { key: 'dueDate', label: 'Due Date' },
                    { key: 'status', label: 'Status' },
                    { key: 'grade', label: 'Grade' }
                  ];
                } else if (activeTab === 'tests') {
                  return [
                    { key: 'title', label: 'Test Title' },
                    { key: 'points', label: 'Points' },
                    { key: 'dueDate', label: 'Due Date' },
                    { key: 'status', label: 'Status' },
                    { key: 'grade', label: 'Grade' }
                  ];
                } else if (activeTab === 'discussions') {
                  return [
                    { key: 'title', label: 'Discussion Title', width: 'auto' },
                    { key: 'dueDate', label: 'Due Date', width: '180px', minWidth: '180px' },
                    { key: 'replies', label: 'Replies', width: '100px', minWidth: '100px' },
                    { key: 'status', label: 'Status', width: '150px', minWidth: '150px' },
                    { key: 'grade', label: 'Grade', width: '100px', minWidth: '100px' }
                  ];
                } else if (activeTab === 'announcements') {
                  return [
                    { key: 'title', label: 'Content' },
                    { key: 'postedOn', label: 'Posted On' }
                  ];
                }
                return [{ key: 'content', label: 'Content' }];
              })()}
              data={(() => {
                // Helper function to sort assignments
                const sortAssignments = (assignments: Assignment[]) => {
                  return [...assignments].sort((a, b) => {
                    switch (sortOption) {
                      case 'due-date-asc':
                        if (!a.due_at && !b.due_at) return 0;
                        if (!a.due_at) return 1;
                        if (!b.due_at) return -1;
                        return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
                      case 'due-date-desc':
                        if (!a.due_at && !b.due_at) return 0;
                        if (!a.due_at) return 1;
                        if (!b.due_at) return -1;
                        return new Date(b.due_at).getTime() - new Date(a.due_at).getTime();
                      case 'name-asc':
                        return a.name.localeCompare(b.name);
                      case 'name-desc':
                        return b.name.localeCompare(a.name);
                      case 'status':
                        const getStatusPriority = (assignment: Assignment) => {
                          if (assignment.submission?.missing) return 0; // Missing first
                          if (assignment.submission?.late) return 1; // Late second
                          if (assignment.submission?.submitted_at) return 2; // Submitted third
                          return 3; // Not submitted last
                        };
                        return getStatusPriority(a) - getStatusPriority(b);
                      default:
                        return 0;
                    }
                  });
                };

                // Helper function to filter assignments by status
                const filterAssignmentsByStatus = (assignments: Assignment[]) => {
                  if (statusFilter === 'all') return assignments;

                  return assignments.filter(assignment => {
                    const submission = assignment.submission;
                    switch (statusFilter) {
                      case 'submitted':
                        return submission?.submitted_at && !submission?.missing;
                      case 'not-submitted':
                        return !submission?.submitted_at && !submission?.missing;
                      case 'missing':
                        return submission?.missing;
                      case 'late':
                        return submission?.late && submission?.submitted_at;
                      default:
                        return true;
                    }
                  });
                };

                if (activeTab === 'assignments' && !showModulesInMainView) {
                    // Current assignments view (non-quiz, non-discussion assignments only)
                    if (courseData.assignments.length === 0) return [];

                    const nonQuizNonDiscussionAssignments = courseData.assignments.filter(assignment =>
                      !assignment.is_quiz_assignment &&
                      !assignment.submission_types?.includes('online_quiz') &&
                      !isDiscussionAssignment(assignment)
                    );

                    let filteredAssignments = nonQuizNonDiscussionAssignments;

                    // Apply search filter
                    if (assignmentSearch.trim()) {
                      const searchTerm = assignmentSearch.toLowerCase().trim();
                      filteredAssignments = filteredAssignments.filter(assignment =>
                        assignment.name.toLowerCase().includes(searchTerm) ||
                        (assignment.description && assignment.description.toLowerCase().includes(searchTerm))
                      );
                    }

                    // Apply status filter
                    filteredAssignments = filterAssignmentsByStatus(filteredAssignments);

                    // Apply sorting
                    const sortedAssignments = sortAssignments(filteredAssignments);

                    // Transform assignments data for the table (current view only)
                    const tableData: TableRow[] = [];

                    sortedAssignments.forEach((assignment) => {
                      // Format points information
                      let pointsDisplay = 'N/A';
                      if (assignment.points_possible !== undefined && assignment.points_possible !== null) {
                        if (assignment.submission?.score !== undefined && assignment.submission?.score !== null) {
                          // Graded - show score/total
                          const scoreValue = Number.isInteger(assignment.submission.score)
                            ? assignment.submission.score
                            : Math.round(assignment.submission.score);
                          pointsDisplay = `${scoreValue}/${assignment.points_possible}`;
                        } else {
                          // Not graded - show -/total
                          pointsDisplay = `–/${assignment.points_possible}`;
                        }
                      }

                      // Format due date
                      const dueDate = assignment.due_at
                        ? new Date(assignment.due_at).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          }) + ", " + new Date(assignment.due_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : 'No due date';

                      // Determine status using submission data
                      let status = 'Not submitted';
                      let statusClass = 'status-not-submitted';

                      if (assignment.submission) {
                        const { submitted_at, late, missing } = assignment.submission;

                        if (missing) {
                          status = 'Missing';
                          statusClass = 'status-missing';
                        } else if (submitted_at) {
                          if (late) {
                            status = 'Late';
                            statusClass = 'status-late';
                          } else {
                            status = 'Submitted';
                            statusClass = 'status-submitted';
                          }
                        }
                      }

                      // Format score using submission data
                      let score = 'N/A';

                      if (assignment.submission?.score !== undefined && assignment.submission?.score !== null) {
                        const pointsPossible = assignment.points_possible;
                        if (pointsPossible) {
                          // Always display as percentage for better user experience
                          const percentage = Math.round((assignment.submission.score / pointsPossible) * 100);
                          score = `${percentage}%`;
                        } else if (assignment.submission.grade) {
                          score = assignment.submission.grade;
                        }
                      }

                      // Check if this is a quiz assignment
                      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;

                      // Add assignment row with proper table columns
                      tableData.push({
                        id: assignment.id,
                        title: (
                          <div className="flex items-center gap-4">
                            <span className="font-medium text-[var(--text-primary)] pt-2.5 pb-2.5">
                              {assignment.name}
                            </span>
                            {isQuizAssignment && (
                              <span className="inline-flex items-center justify-center px-3 py-2 bg-purple-100 text-purple-800 text-sm font-semibold rounded-full whitespace-nowrap w-[140px]">
                                📝 Quiz
                              </span>
                            )}
                          </div>
                        ),
                        points: <span className="font-medium text-[var(--text-primary)]">{pointsDisplay}</span>,
                        dueDate: <span className="font-medium text-[var(--text-primary)]">{dueDate}</span>,
                        status: <span className={`font-medium ${statusClass}`}>{status}</span>,
                        grade: <span className="font-medium text-[var(--text-primary)]">{score}</span>,
                        _assignment: assignment,
                        _isQuiz: isQuizAssignment
                      });
                    });

                    return tableData;
                  } else if (activeTab === 'assignments' && showModulesInMainView) {
                    const formatDisplayDate = (dateValue?: string | null) => {
                      if (!dateValue) return '';
                      const date = new Date(dateValue);
                      if (Number.isNaN(date.getTime())) return '';
                      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
                    };

                    const getAssignmentStatus = (assignment?: Assignment) => {
                      if (!assignment) {
                        return { label: 'Not synced', className: 'text-[var(--text-tertiary)]' };
                      }

                      const submission = assignment.submission;
                      const now = new Date();
                      const dueDate = assignment.due_at ? new Date(assignment.due_at) : null;

                      if (submission?.missing) return { label: 'Missing', className: 'status-missing' };
                      if (submission?.submitted_at) {
                        if (submission.late) return { label: 'Late', className: 'status-late' };
                        if (submission.score !== undefined && submission.score !== null) return { label: 'Graded', className: 'status-submitted' };
                        return { label: 'Submitted', className: 'status-submitted' };
                      }
                      if (dueDate && !Number.isNaN(dueDate.getTime()) && now > dueDate) {
                        return { label: 'Overdue', className: 'status-overdue' };
                      }
                      return { label: 'Not submitted', className: 'status-not-submitted' };
                    };

                    const getDiscussionStatus = (discussion?: Discussion) => {
                      if (!discussion) {
                        return { label: 'Not synced', className: 'text-[var(--text-tertiary)]' };
                      }

                      if (discussion.assignment_id) {
                        const submission = discussion.assignment?.submission;
                        if (submission?.missing) return { label: 'Missing', className: 'status-missing' };
                        if (submission?.submitted_at) {
                          if (submission.late) return { label: 'Late', className: 'status-late' };
                          if (submission.score !== undefined && submission.score !== null) return { label: 'Graded', className: 'status-submitted' };
                          return { label: 'Submitted', className: 'status-submitted' };
                        }
                        return { label: 'Not submitted', className: 'status-not-submitted' };
                      }

                      if (discussion.lock_at && new Date(discussion.lock_at) < new Date()) {
                        return { label: 'Closed', className: 'text-[var(--text-tertiary)]' };
                      }
                      if ((discussion.unread_count || 0) > 0) {
                        return { label: 'Unread', className: 'text-blue-600' };
                      }
                      return { label: 'Active', className: 'text-[var(--text-secondary)]' };
                    };

                    const assignmentsById = new Map<number, Assignment>();
                    const quizAssignmentsByQuizId = new Map<number, Assignment>();
                    courseData.assignments.forEach((assignment) => {
                      assignmentsById.set(assignment.id, assignment);
                      if (assignment.quiz_id) {
                        quizAssignmentsByQuizId.set(assignment.quiz_id, assignment);
                      }
                    });

                    const discussionsById = new Map<number, Discussion>();
                    courseData.discussions.forEach((discussion) => {
                      discussionsById.set(discussion.id, discussion);
                    });

                    // Determine which module is "current" based on due dates
                    const now = new Date();
                    let currentModuleId: number | null = null;
                    {
                      // For each module, find the earliest and latest due dates
                      const moduleTimespans: Array<{ id: number; earliest: Date | null; latest: Date | null }> = [];
                      courseModules.forEach((mod) => {
                        const items = Array.isArray(mod.items) ? mod.items : [];
                        let earliest: Date | null = null;
                        let latest: Date | null = null;
                        items.forEach((itm) => {
                          const itemType = (itm.type || '').toLowerCase();
                          if (itemType === 'subheader') return;
                          // Get due date from content_details or matched assignment/discussion
                          const matchedAssignment = itm.content_id
                            ? (itemType === 'quiz' ? quizAssignmentsByQuizId.get(itm.content_id) : assignmentsById.get(itm.content_id))
                            : undefined;
                          const matchedDiscussion = itemType === 'discussion' && itm.content_id
                            ? discussionsById.get(itm.content_id)
                            : undefined;
                          const dueDateStr = matchedAssignment?.due_at || matchedDiscussion?.assignment?.due_at || matchedDiscussion?.todo_date || itm.content_details?.due_at;
                          if (!dueDateStr) return;
                          const d = new Date(dueDateStr);
                          if (Number.isNaN(d.getTime())) return;
                          if (!earliest || d < earliest) earliest = d;
                          if (!latest || d > latest) latest = d;
                        });
                        moduleTimespans.push({ id: mod.id, earliest, latest });
                      });

                      // Find the module where now falls between earliest and latest due date
                      // If none, find the module with the nearest upcoming earliest date
                      // If none upcoming, find the most recently passed module
                      let bestMatch: number | null = null;
                      let bestUpcomingDist = Infinity;
                      let bestPastDist = Infinity;
                      let bestPastId: number | null = null;

                      for (const span of moduleTimespans) {
                        if (!span.earliest || !span.latest) continue;
                        if (now >= span.earliest && now <= span.latest) {
                          bestMatch = span.id;
                          break;
                        }
                        if (span.earliest > now) {
                          const dist = span.earliest.getTime() - now.getTime();
                          if (dist < bestUpcomingDist) {
                            bestUpcomingDist = dist;
                            bestMatch = span.id;
                          }
                        } else {
                          const dist = now.getTime() - span.latest.getTime();
                          if (dist < bestPastDist) {
                            bestPastDist = dist;
                            bestPastId = span.id;
                          }
                        }
                      }
                      currentModuleId = bestMatch || bestPastId;
                    }

                    // Auto-expand the current module if the user hasn't toggled any modules yet
                    const isModuleExpanded = (moduleId: number | string) =>
                      expandedModules.has(moduleId) || (!hasToggledModulesRef.current && moduleId === currentModuleId);

                    const toggleModule = (moduleId: number | string) => {
                      const wasExpanded = isModuleExpanded(moduleId);
                      hasToggledModulesRef.current = true;
                      setExpandedModules(prev => {
                        const next = new Set(prev);
                        if (wasExpanded) {
                          next.delete(moduleId);
                        } else {
                          next.add(moduleId);
                        }
                        return next;
                      });
                    };
                    const searchTerm = materialSearch.trim().toLowerCase();

                    const filteredModules = courseModules
                      .map((module) => {
                        const moduleItems = Array.isArray(module.items) ? module.items : [];
                        const moduleMatches = module.name.toLowerCase().includes(searchTerm);
                        if (!searchTerm || moduleMatches) {
                          return { ...module, items: moduleItems };
                        }

                        const matchingItems = moduleItems.filter((item) => {
                          const title = (item.title || '').toLowerCase();
                          const type = (item.type || '').toLowerCase();
                          return title.includes(searchTerm) || type.includes(searchTerm);
                        });

                        return { ...module, items: matchingItems };
                      })
                      .filter((module) => Array.isArray(module.items) && module.items.length > 0);

                    const rows: TableRow[] = [];

                    filteredModules.forEach((module) => {
                      const moduleId = module.id;
                      const moduleItems = Array.isArray(module.items) ? module.items : [];
                      const isCurrent = moduleId === currentModuleId;
                      const expanded = isModuleExpanded(moduleId);

                      rows.push({
                        id: `module-header-${moduleId}`,
                        _isModuleHeader: true,
                        _moduleId: moduleId,
                        content: (
                          <div
                            className={`py-3.5 px-5 flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors ${
                              isCurrent
                                ? 'bg-[var(--glide-blue)]/[0.06] border-l-[3px] border-l-[var(--glide-blue)]'
                                : 'bg-[var(--muted)]/60'
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleModule(moduleId);
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-5 h-5 flex items-center justify-center rounded transition-transform ${expanded ? 'rotate-0' : '-rotate-90'}`}>
                                <ChevronDown className={`w-4 h-4 ${isCurrent ? 'text-[var(--glide-blue)]' : 'text-[var(--text-tertiary)]'}`} />
                              </div>
                              <span className={`font-semibold text-sm uppercase tracking-wide truncate ${isCurrent ? 'text-[var(--glide-blue)]' : 'text-[var(--text-primary)]'}`}>{module.name}</span>
                              <span className="text-xs text-[var(--text-tertiary)] font-medium">({moduleItems.length})</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {isCurrent && (
                                <span className="text-[11px] bg-[var(--glide-blue)]/10 text-[var(--glide-blue)] px-2.5 py-0.5 rounded-full font-medium">
                                  Current
                                </span>
                              )}
                              {module.state === 'completed' && (
                                <span className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 rounded-full font-medium">
                                  Completed
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      });

                      if (!expanded) return;

                      moduleItems.forEach((item) => {
                        const itemType = (item.type || 'item').toLowerCase();

                        // Render subheaders as lightweight section dividers
                        if (itemType === 'subheader') {
                          // Skip empty/untitled subheaders
                          if (!item.title || item.title === 'Untitled item' || !item.title.trim()) return;

                          rows.push({
                            id: `module-item-${moduleId}-${item.id}-subheader`,
                            _moduleItem: item,
                            _moduleItemType: itemType,
                            content: (
                              <div className="py-2 px-5 pl-12 border-t border-[var(--border)]">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                                  {item.title}
                                </span>
                              </div>
                            )
                          });
                          return;
                        }

                        const assignment = item.content_id
                          ? (itemType === 'quiz'
                            ? quizAssignmentsByQuizId.get(item.content_id)
                            : assignmentsById.get(item.content_id))
                          : undefined;
                        const discussion = itemType === 'discussion' && item.content_id
                          ? discussionsById.get(item.content_id)
                          : undefined;

                        const assignmentStatus = (itemType === 'assignment' || itemType === 'quiz')
                          ? getAssignmentStatus(assignment)
                          : null;
                        const discussionStatus = itemType === 'discussion'
                          ? getDiscussionStatus(discussion)
                          : null;

                        const dueDate = assignment?.due_at || discussion?.assignment?.due_at || discussion?.todo_date || item.content_details?.due_at;
                        const dueText = formatDisplayDate(dueDate) ? `Due ${formatDisplayDate(dueDate)}` : '';

                        let gradeText = '';
                        if (assignment?.submission?.score !== undefined && assignment.submission.score !== null) {
                          if (assignment.points_possible) {
                            gradeText = `${Math.round((assignment.submission.score / assignment.points_possible) * 100)}%`;
                          } else if (assignment.submission.grade) {
                            gradeText = `${assignment.submission.grade}`;
                          }
                        } else if (discussion?.assignment?.submission?.score !== undefined && discussion.assignment.submission.score !== null) {
                          const pointsPossible = discussion.assignment.points_possible;
                          if (pointsPossible) {
                            gradeText = `${Math.round((discussion.assignment.submission.score / pointsPossible) * 100)}%`;
                          } else if (discussion.assignment.submission.grade) {
                            gradeText = `${discussion.assignment.submission.grade}`;
                          }
                        }

                        const replyText = discussion ? `${discussion.discussion_entries_count || 0} replies` : '';
                        const status = assignmentStatus || discussionStatus;

                        // Type-specific icon and color
                        const getTypeConfig = (type: string) => {
                          switch (type) {
                            case 'page':
                              return { icon: <FileText className="w-3.5 h-3.5" />, label: 'Page', bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' };
                            case 'assignment':
                              return { icon: <ClipboardList className="w-3.5 h-3.5" />, label: 'Assignment', bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' };
                            case 'discussion':
                              return { icon: <MessageSquare className="w-3.5 h-3.5" />, label: 'Discussion', bg: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' };
                            case 'file':
                              return { icon: <File className="w-3.5 h-3.5" />, label: 'File', bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' };
                            case 'quiz':
                              return { icon: <PenTool className="w-3.5 h-3.5" />, label: 'Quiz', bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' };
                            case 'externalurl':
                              return { icon: <ExternalLink className="w-3.5 h-3.5" />, label: 'Link', bg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400' };
                            case 'externaltool':
                              return { icon: <ExternalLink className="w-3.5 h-3.5" />, label: 'Tool', bg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400' };
                            default:
                              return { icon: <FileText className="w-3.5 h-3.5" />, label: type.charAt(0).toUpperCase() + type.slice(1), bg: 'bg-gray-500/10 text-gray-600 dark:text-gray-400' };
                          }
                        };

                        const typeConfig = getTypeConfig(itemType);
                        const metaItems = [dueText, gradeText, replyText].filter(Boolean);

                        const hasCompletionReq = !!item.completion_requirement;
                        const isCompleted = item.completion_requirement?.completed === true;
                        const completionType = item.completion_requirement?.type;
                        const isMarkDone = completionType === 'must_mark_done';
                        const completingKey = `${moduleId}-${item.id}`;
                        const isCompleting = completingItems.has(completingKey);

                        rows.push({
                          id: `module-item-${moduleId}-${item.id}-${item.content_id || 'no-content'}`,
                          _moduleItem: item,
                          _moduleItemType: itemType,
                          _moduleId: moduleId,
                          _assignment: assignment,
                          _discussion: discussion,
                          content: (
                            <div className="py-3 px-5 pl-12 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--muted)]/50 transition-colors group">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${typeConfig.bg}`}>
                                  {typeConfig.icon}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className={`text-sm font-medium truncate group-hover:text-[var(--glide-blue)] transition-colors ${isCompleted ? 'text-[var(--text-tertiary)] line-through' : 'text-[var(--text-primary)]'}`}>
                                    {item.title || 'Untitled'}
                                  </p>
                                  {metaItems.length > 0 && (
                                    <p className="text-xs text-[var(--text-tertiary)] mt-0.5 truncate">
                                      {metaItems.join(' \u00B7 ')}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.content_details?.locked_for_user && <Lock className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />}
                                {status && (
                                  <span className={`text-xs font-medium ${status.className}`}>
                                    {status.label}
                                  </span>
                                )}
                                {hasCompletionReq && (
                                  isCompleted ? (
                                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                                  ) : isMarkDone ? (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleMarkModuleItemDone(moduleId, item.id);
                                      }}
                                      disabled={isCompleting}
                                      className="p-0.5 rounded-full hover:bg-[var(--muted)] transition-colors cursor-pointer"
                                      title="Mark as done"
                                    >
                                      <Circle className={`w-4.5 h-4.5 text-[var(--text-tertiary)] hover:text-[var(--glide-blue)] transition-colors ${isCompleting ? 'animate-pulse' : ''}`} />
                                    </button>
                                  ) : (
                                    <Circle className="w-4.5 h-4.5 text-[var(--text-tertiary)] shrink-0" />
                                  )
                                )}
                              </div>
                            </div>
                          )
                        });
                      });
                    });

                    return rows;
                  } else if (activeTab === 'tests') {
                  // Filter quiz assignments
                  let quizAssignments = courseData.assignments.filter(assignment =>
                    (assignment.is_quiz_assignment || assignment.submission_types?.includes('online_quiz')) &&
                    !isDiscussionAssignment(assignment)
                  );

                  // Apply search filter
                  if (testSearch.trim()) {
                    const searchTerm = testSearch.toLowerCase().trim();
                    quizAssignments = quizAssignments.filter(assignment =>
                      assignment.name.toLowerCase().includes(searchTerm) ||
                      (assignment.description && assignment.description.toLowerCase().includes(searchTerm))
                    );
                  }

                  // Apply status filter
                  if (testStatusFilter !== 'all') {
                    quizAssignments = quizAssignments.filter(assignment => {
                      const submission = assignment.submission;
                      switch (testStatusFilter) {
                        case 'submitted':
                          return submission?.submitted_at && !submission?.missing;
                        case 'not-submitted':
                          return !submission?.submitted_at && !submission?.missing;
                        case 'missing':
                          return submission?.missing;
                        case 'late':
                          return submission?.late && submission?.submitted_at;
                        default:
                          return true;
                      }
                    });
                  }

                  // Apply sorting
                  quizAssignments = [...quizAssignments].sort((a, b) => {
                    switch (testSortOption) {
                      case 'due-date-asc':
                        if (!a.due_at && !b.due_at) return 0;
                        if (!a.due_at) return 1;
                        if (!b.due_at) return -1;
                        return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
                      case 'due-date-desc':
                        if (!a.due_at && !b.due_at) return 0;
                        if (!a.due_at) return 1;
                        if (!b.due_at) return -1;
                        return new Date(b.due_at).getTime() - new Date(a.due_at).getTime();
                      case 'name-asc':
                        return a.name.localeCompare(b.name);
                      case 'name-desc':
                        return b.name.localeCompare(a.name);
                      case 'status':
                        const getStatusPriority = (assignment: Assignment) => {
                          if (assignment.submission?.missing) return 0; // Missing first
                          if (assignment.submission?.late) return 1; // Late second
                          if (assignment.submission?.submitted_at) return 2; // Submitted third
                          return 3; // Not submitted last
                        };
                        return getStatusPriority(a) - getStatusPriority(b);
                      default:
                        return 0;
                    }
                  });

                  return quizAssignments.map(assignment => {
                    // Format points information
                    let pointsDisplay = 'N/A';
                    if (assignment.points_possible !== undefined && assignment.points_possible !== null) {
                      if (assignment.submission?.score !== undefined && assignment.submission?.score !== null) {
                        // Graded - show score/total
                        const scoreValue = Number.isInteger(assignment.submission.score)
                          ? assignment.submission.score
                          : Math.round(assignment.submission.score);
                        pointsDisplay = `${scoreValue}/${assignment.points_possible}`;
                      } else {
                        // Not graded - show -/total
                        pointsDisplay = `–/${assignment.points_possible}`;
                      }
                    }

                    const dueDate = assignment.due_at
                      ? new Date(assignment.due_at).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : 'No due date';

                    const now = new Date();
                    const due = assignment.due_at ? new Date(assignment.due_at) : null;
                    const isOverdue = due && now > due;

                    // Use same submission data logic as regular assignments

                    let status = 'Not Started';
                    let statusClass = 'text-[var(--text-secondary)]';

                    // Use exact same logic as assignments page and regular assignments
                    if (assignment.submission) {
                      const { submitted_at, late, missing } = assignment.submission;

                      if (missing) {
                        status = 'Missing';
                        statusClass = 'status-missing';
                      } else if (submitted_at) {
                        if (late) {
                          status = 'Late';
                          statusClass = 'status-late';
                        } else {
                          status = 'Submitted';
                          statusClass = 'status-submitted';
                        }
                      }
                    } else if (isOverdue) {
                      status = 'Overdue';
                      statusClass = 'status-overdue';
                    }

                    let score = '--';
                    if (assignment.submission?.score !== undefined && assignment.submission?.score !== null) {
                      const pointsPossible = assignment.points_possible;
                      if (pointsPossible) {
                        // Always display as percentage for better user experience
                        const percentage = Math.round((assignment.submission.score / pointsPossible) * 100);
                        score = `${percentage}%`;
                      } else if (assignment.submission.grade) {
                        score = assignment.submission.grade;
                      }
                    }

                    return {
                      id: assignment.id,
                      title: (
                        <span className="font-medium text-[var(--text-primary)]">
                          {assignment.name}
                        </span>
                      ),
                      points: <span className="font-medium text-[var(--text-primary)]">{pointsDisplay}</span>,
                      dueDate: <span className="font-medium text-[var(--text-primary)] whitespace-nowrap">{dueDate}</span>,
                      status: <span className={`font-medium ${statusClass} whitespace-nowrap`}>{status}</span>,
                      grade: <span className="font-medium text-[var(--text-primary)]">{score}</span>,
                      _assignment: assignment
                    };
                  });
                } else if (activeTab === 'discussions') {
                  // Helper function to sort discussions
                  const sortDiscussions = (discussions: any[]) => {
                    return [...discussions].sort((a, b) => {
                      switch (discussionSortOption) {
                        case 'due-date-asc':
                          // Sort by due date (earliest first)
                          const aDue = a.assignment?.due_at || a.todo_date;
                          const bDue = b.assignment?.due_at || b.todo_date;
                          if (!aDue && !bDue) return 0;
                          if (!aDue) return 1;
                          if (!bDue) return -1;
                          return new Date(aDue).getTime() - new Date(bDue).getTime();
                        case 'due-date-desc':
                          // Sort by due date (latest first)
                          const aDueDesc = a.assignment?.due_at || a.todo_date;
                          const bDueDesc = b.assignment?.due_at || b.todo_date;
                          if (!aDueDesc && !bDueDesc) return 0;
                          if (!aDueDesc) return 1;
                          if (!bDueDesc) return -1;
                          return new Date(bDueDesc).getTime() - new Date(aDueDesc).getTime();
                        case 'graded-first':
                          // Sort graded discussions first
                          const aGraded = a.assignment_id ? 1 : 0;
                          const bGraded = b.assignment_id ? 1 : 0;
                          return bGraded - aGraded;
                        case 'last-reply-desc':
                          // Sort by last reply date (most recent first), fallback to posted date
                          const aLastReply = a.last_reply_at || a.posted_at;
                          const bLastReply = b.last_reply_at || b.posted_at;
                          if (!aLastReply && !bLastReply) return 0;
                          if (!aLastReply) return 1;
                          if (!bLastReply) return -1;
                          return new Date(bLastReply).getTime() - new Date(aLastReply).getTime();
                        case 'last-reply-asc':
                          // Sort by last reply date (oldest first), fallback to posted date
                          const aLastReplyAsc = a.last_reply_at || a.posted_at;
                          const bLastReplyAsc = b.last_reply_at || b.posted_at;
                          if (!aLastReplyAsc && !bLastReplyAsc) return 0;
                          if (!aLastReplyAsc) return 1;
                          if (!bLastReplyAsc) return -1;
                          return new Date(aLastReplyAsc).getTime() - new Date(bLastReplyAsc).getTime();
                        case 'posted-desc':
                          // Sort by posted date (most recent first)
                          const aPosted = a.posted_at;
                          const bPosted = b.posted_at;
                          if (!aPosted && !bPosted) return 0;
                          if (!aPosted) return 1;
                          if (!bPosted) return -1;
                          return new Date(bPosted).getTime() - new Date(aPosted).getTime();
                        case 'posted-asc':
                          // Sort by posted date (oldest first)
                          const aPostedAsc = a.posted_at;
                          const bPostedAsc = b.posted_at;
                          if (!aPostedAsc && !bPostedAsc) return 0;
                          if (!aPostedAsc) return 1;
                          if (!bPostedAsc) return -1;
                          return new Date(aPostedAsc).getTime() - new Date(bPostedAsc).getTime();
                        case 'title-asc':
                          return (a.title || '').localeCompare(b.title || '');
                        case 'title-desc':
                          return (b.title || '').localeCompare(a.title || '');
                        case 'replies-desc':
                          return (b.discussion_entries_count || 0) - (a.discussion_entries_count || 0);
                        case 'replies-asc':
                          return (a.discussion_entries_count || 0) - (b.discussion_entries_count || 0);
                        default:
                          // Default: sort by due date (earliest first), then last reply
                          const aDueDefault = a.assignment?.due_at || a.todo_date;
                          const bDueDefault = b.assignment?.due_at || b.todo_date;
                          if (aDueDefault && bDueDefault) {
                            return new Date(aDueDefault).getTime() - new Date(bDueDefault).getTime();
                          }
                          if (aDueDefault) return -1;
                          if (bDueDefault) return 1;
                          const aDefault = a.last_reply_at || a.posted_at;
                          const bDefault = b.last_reply_at || b.posted_at;
                          if (!aDefault && !bDefault) return 0;
                          if (!aDefault) return 1;
                          if (!bDefault) return -1;
                          return new Date(bDefault).getTime() - new Date(aDefault).getTime();
                      }
                    });
                  };

                  // Helper function to filter discussions by status
                  const filterDiscussionsByStatus = (discussions: any[]) => {
                    if (discussionStatusFilter === 'all') return discussions;

                    return discussions.filter(discussion => {
                      switch (discussionStatusFilter) {
                        case 'unread':
                          return (discussion.unread_count || 0) > 0;
                        case 'active':
                          return discussion.published && (!discussion.lock_at || new Date(discussion.lock_at) > new Date());
                        case 'locked':
                          return discussion.lock_at && new Date(discussion.lock_at) < new Date();
                        case 'unpublished':
                          return !discussion.published;
                        case 'graded':
                          return !!discussion.assignment_id;
                        case 'submitted':
                          return discussion.assignment?.submission?.submitted_at;
                        case 'not-submitted':
                          return discussion.assignment_id && !discussion.assignment?.submission?.submitted_at;
                        case 'missing':
                          return discussion.assignment?.submission?.missing;
                        default:
                          return true;
                      }
                    });
                  };

                  // Apply search filter
                  let filteredDiscussions = [...courseData.discussions];
                  if (discussionSearch.trim()) {
                    const searchTerm = discussionSearch.toLowerCase().trim();
                    filteredDiscussions = filteredDiscussions.filter(discussion =>
                      (discussion.title || '').toLowerCase().includes(searchTerm) ||
                      (discussion.message && stripHtmlTags(discussion.message).toLowerCase().includes(searchTerm))
                    );
                  }

                  // Apply status filter
                  filteredDiscussions = filterDiscussionsByStatus(filteredDiscussions);

                  // Apply sorting
                  const sortedDiscussions = sortDiscussions(filteredDiscussions);

                  return sortedDiscussions.map((discussion) => {
                    // Format due date
                    const dueDate = discussion.assignment?.due_at || discussion.todo_date;
                    const dueDateFormatted = dueDate
                      ? new Date(dueDate).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        }) + ", " + new Date(dueDate).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : 'No due date';

                    const replyCount = discussion.discussion_entries_count || 0;
                    const unreadCount = discussion.unread_count || 0;

                    // Determine status - prioritize grade status for graded discussions
                    let status = 'Active';
                    let statusClass = 'status-active';

                    if (discussion.assignment_id) {
                      // This is a graded discussion - show submission status
                      const submission = discussion.assignment?.submission;
                      if (submission?.missing) {
                        status = 'Missing';
                        statusClass = 'status-missing';
                      } else if (submission?.submitted_at) {
                        if (submission?.late) {
                          status = 'Late';
                          statusClass = 'status-late';
                        } else {
                          status = 'Submitted';
                          statusClass = 'status-submitted';
                        }
                      } else {
                        // Check if overdue
                        const isOverdue = dueDate && new Date(dueDate) < new Date();
                        if (isOverdue) {
                          status = 'Overdue';
                          statusClass = 'status-overdue';
                        } else {
                          status = 'Not submitted';
                          statusClass = 'status-not-submitted';
                        }
                      }
                    } else {
                      // Regular discussion - show lock/unread status
                      if (discussion.lock_at && new Date(discussion.lock_at) < new Date()) {
                        status = 'Locked';
                        statusClass = 'status-missing';
                      } else if (!discussion.published) {
                        status = 'Unpublished';
                        statusClass = 'text-[var(--text-secondary)]';
                      } else if (unreadCount > 0) {
                        status = `${unreadCount} unread`;
                        statusClass = 'status-unread';
                      }
                    }

                    // Format grade
                    let grade = '--';
                    if (discussion.assignment?.submission?.score !== undefined && discussion.assignment?.submission?.score !== null) {
                      const pointsPossible = discussion.assignment?.points_possible;
                      if (pointsPossible) {
                        const percentage = Math.round((discussion.assignment.submission.score / pointsPossible) * 100);
                        grade = `${percentage}%`;
                      } else if (discussion.assignment.submission.grade) {
                        grade = discussion.assignment.submission.grade;
                      }
                    }

                    return {
                      id: discussion.id,
                      title: (
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[var(--text-primary)]">{discussion.title}</span>
                            {discussion.group_category_id && (
                              <span className="inline-flex items-center px-2 py-0.5 bg-purple-100 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300 rounded-full text-xs font-medium">
                                Group
                              </span>
                            )}
                          </div>
                          {discussion.message && (
                            <span className="text-sm text-[var(--text-secondary)] mt-1">
                              {stripHtmlTags(discussion.message).substring(0, 100)}
                              {stripHtmlTags(discussion.message).length > 100 ? '...' : ''}
                            </span>
                          )}
                        </div>
                      ),
                      dueDate: <span className="font-medium text-[var(--text-primary)] whitespace-nowrap">{dueDateFormatted}</span>,
                      replies: <span className="font-medium text-[var(--text-primary)]">{replyCount}</span>,
                      status: <span className={`font-medium ${statusClass} whitespace-nowrap`}>{status}</span>,
                      grade: <span className="font-medium text-[var(--text-primary)]">{grade}</span>,
                      _discussion: discussion
                    };
                  });
                } else if (activeTab === 'announcements') {
                  return courseData.announcements.map((announcement) => {
                    const postedDate = announcement.posted_at
                      ? new Date(announcement.posted_at).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          year: new Date().getFullYear() !== new Date(announcement.posted_at).getFullYear()
                            ? 'numeric'
                            : undefined
                        })
                      : '';

                    // Get clean text content without HTML tags
                    let cleanContent = '';
                    if (announcement.message) {
                      cleanContent = stripHtmlTags(announcement.message);
                    } else if (announcement.html) {
                      cleanContent = stripHtmlTags(announcement.html);
                    }

                    const isExpanded = expandedAnnouncements.has(announcement.id);
                    const shouldTruncate = cleanContent.length > 200;
                    const displayContent = isExpanded || !shouldTruncate
                      ? cleanContent
                      : cleanContent.substring(0, 200) + '...';

                    const toggleExpanded = () => {
                      setExpandedAnnouncements(prev => {
                        const newSet = new Set(prev);
                        if (newSet.has(announcement.id)) {
                          newSet.delete(announcement.id);
                        } else {
                          newSet.add(announcement.id);
                        }
                        return newSet;
                      });
                    };

                    return {
                      id: announcement.id,
                      title: (
                        <div>
                          <span className="font-medium text-[var(--text-primary)] block">
                            {announcement.title}
                          </span>
                          {displayContent && (
                            <div className="mt-2">
                              <p className="text-[var(--secondary-color)] text-sm whitespace-pre-wrap">
                                {displayContent}
                              </p>
                              {shouldTruncate && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleExpanded();
                                  }}
                                  className="text-sm font-medium mt-2 inline-flex items-center gap-1 transition-colors"
                                  style={{ color: 'var(--glide-blue)' }}
                                  onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                                  onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                                >
                                  {isExpanded ? (
                                    <>
                                      Show less
                                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M12 10L8 6L4 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                      </svg>
                                    </>
                                  ) : (
                                    <>
                                      Show more
                                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                      </svg>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ),
                      postedOn: <span className="font-medium text-[var(--text-primary)]">{postedDate}</span>
                    };
                  });
                } else if (activeTab === 'materials') {
                  // Show loading state
                  if (courseData.materialsLoading) {
                    return [{
                      id: 'loading',
                      content: (
                        <div className="py-8 px-6 flex items-center justify-center">
                          <div className="text-center">
                            <div className="flex justify-center space-x-1 mb-3">
                              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                            <p className="text-[var(--secondary-color)] text-sm">Loading materials...</p>
                          </div>
                        </div>
                      )
                    }];
                  }

                  // Helper function to get file icon (using Lucide icons)
                  const getFileIcon = (contentType: string, mimeClass: string, type: string) => {
                    const iconClass = "w-5 h-5 text-[var(--text-secondary)]";
                    if (type === 'syllabus') return <FileText className={iconClass} />;
                    if (type === 'folder') return <Folder className={iconClass} />;
                    if (type === 'page') return <FileText className={iconClass} />;
                    if (type === 'assignment') return <FileText className={iconClass} />;
                    if (type === 'quiz') return <HelpCircle className={iconClass} />;
                    if (type === 'discussion') return <MessageSquare className={iconClass} />;
                    if (type === 'externalurl' || type === 'externaltool') return <LinkIcon className={iconClass} />;
                    {/* eslint-disable-next-line jsx-a11y/alt-text */}
                    if (mimeClass === 'image' || contentType?.startsWith('image/')) return <Image className={iconClass} />;
                    if (mimeClass === 'video' || contentType?.startsWith('video/')) return <Video className={iconClass} />;
                    if (mimeClass === 'audio' || contentType?.startsWith('audio/')) return <Music className={iconClass} />;
                    return <File className={iconClass} />;
                  };

                  const formatFileSize = (bytes: number): string => {
                    if (!bytes) return '';
                    const k = 1024;
                    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                    const i = Math.floor(Math.log(bytes) / Math.log(k));
                    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
                  };

                  // Filter materials based on search
                  let filteredMaterials = courseData.materials;
                  if (materialSearch.trim()) {
                    const searchTerm = materialSearch.toLowerCase().trim();
                    filteredMaterials = filteredMaterials.filter(material =>
                      material.name.toLowerCase().includes(searchTerm) ||
                      material.module_name?.toLowerCase().includes(searchTerm)
                    );
                  }

                  // Separate syllabus and group by modules (excluding folders and assignments)
                  const excludedTypes = ['syllabus', 'folder', 'assignment'];
                  const syllabus = filteredMaterials.filter(m => m.type === 'syllabus');
                  const moduleItems = filteredMaterials.filter(m => m.module_id && !excludedTypes.includes(m.type));
                  const uncategorized = filteredMaterials.filter(m => !m.module_id && !excludedTypes.includes(m.type));

                  // Group module items by module
                  const moduleGroups = new Map<number, { name: string; items: Material[] }>();
                  moduleItems.forEach(item => {
                    if (item.module_id) {
                      if (!moduleGroups.has(item.module_id)) {
                        moduleGroups.set(item.module_id, { name: item.module_name || 'Unknown Module', items: [] });
                      }
                      moduleGroups.get(item.module_id)!.items.push(item);
                    }
                  });

                  // Sort modules alphabetically
                  const sortedModules = Array.from(moduleGroups.entries()).sort((a, b) => {
                    return a[1].name.localeCompare(b[1].name);
                  });

                  // Build the rows array
                  const rows: TableRow[] = [];

                  // Toggle module expansion (simple toggle since default is collapsed)
                  const toggleModule = (moduleId: number | string) => {
                    setExpandedModules(prev => {
                      const newSet = new Set(prev);
                      if (newSet.has(moduleId)) {
                        newSet.delete(moduleId);
                      } else {
                        newSet.add(moduleId);
                      }
                      return newSet;
                    });
                  };

                  const isModuleExpanded = (moduleId: number | string) => {
                    return expandedModules.has(moduleId);
                  };

                  // Add syllabus first (not in a collapsible section)
                  syllabus.forEach((material) => {
                    rows.push({
                      id: material.id,
                      _material: material,
                      content: (
                        <div className="py-4 px-6 flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors">
                          <div className="flex items-center gap-3">
                            {getFileIcon(material.content_type || '', material.mime_class || '', material.type)}
                            <p className="font-medium text-[var(--primary-color)]">{material.name}</p>
                          </div>
                          <span className="text-sm text-[var(--secondary-color)]">Click to view</span>
                        </div>
                      )
                    });
                  });

                  // Add module sections
                  sortedModules.forEach(([moduleId, moduleData]) => {
                    const isExpanded = isModuleExpanded(moduleId);
                    rows.push({
                      id: `module-header-${moduleId}`,
                      _isModuleHeader: true,
                      _moduleId: moduleId,
                      content: (
                        <div
                          className="py-3 px-6 bg-[var(--muted)] flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors border-t border-[var(--border)]"
                          onClick={(e) => { e.stopPropagation(); toggleModule(moduleId); }}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" /> : <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />}
                            <span className="font-semibold text-[var(--primary-color)]">{moduleData.name}</span>
                            <span className="text-sm text-[var(--secondary-color)]">({moduleData.items.length})</span>
                          </div>
                        </div>
                      )
                    });

                    if (isExpanded) {
                      moduleData.items.forEach((material) => {
                        rows.push({
                          id: `${moduleId}-${material.id}`,
                          _material: material,
                          content: (
                            <div className="py-3 px-6 pl-12 flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors">
                              <div className="flex items-center gap-3">
                                {getFileIcon(material.content_type || '', material.mime_class || '', material.type)}
                                <div>
                                  <p className="font-medium text-[var(--primary-color)]">{material.name}</p>
                                  {material.size ? (
                                    <p className="text-sm text-[var(--secondary-color)]">{formatFileSize(material.size)}</p>
                                  ) : null}
                                </div>
                              </div>
                              <span className="text-sm text-[var(--secondary-color)]">
                                {material.locked ? <span className="flex items-center gap-1"><Lock className="w-4 h-4" /> Locked</span> : ''}
                              </span>
                            </div>
                          )
                        });
                      });
                    }
                  });

                  // Add uncategorized section if there are items
                  if (uncategorized.length > 0) {
                    const isExpanded = isModuleExpanded('uncategorized');
                    rows.push({
                      id: 'uncategorized-header',
                      _isModuleHeader: true,
                      _moduleId: 'uncategorized',
                      content: (
                        <div
                          className="py-3 px-6 bg-[var(--muted)] flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors border-t border-[var(--border)]"
                          onClick={(e) => { e.stopPropagation(); toggleModule('uncategorized'); }}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" /> : <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />}
                            <span className="font-semibold text-[var(--primary-color)]">Other Files</span>
                            <span className="text-sm text-[var(--secondary-color)]">({uncategorized.length})</span>
                          </div>
                        </div>
                      )
                    });

                    if (isExpanded) {
                      uncategorized.forEach((material) => {
                        rows.push({
                          id: material.id,
                          _material: material,
                          content: (
                            <div className="py-3 px-6 pl-12 flex items-center justify-between cursor-pointer hover:bg-[var(--muted)] transition-colors">
                              <div className="flex items-center gap-3">
                                {getFileIcon(material.content_type || '', material.mime_class || '', material.type)}
                                <div>
                                  <p className="font-medium text-[var(--primary-color)]">{material.name}</p>
                                  {material.size ? (
                                    <p className="text-sm text-[var(--secondary-color)]">{formatFileSize(material.size)}</p>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          )
                        });
                      });
                    }
                  }

                  return rows;
                }
                return [];
              })()}
              onRowClick={(row) => {
                if (row._isMonthDivider) return;
                if (row._isModuleHeader) return; // Module headers handle their own click

                if (activeTab === 'assignments' && showModulesInMainView) {
                  const moduleItem = row._moduleItem as CourseModuleItem | undefined;
                  if (!moduleItem) return;

                  const moduleItemType = ((row._moduleItemType as string) || moduleItem.type || '').toLowerCase();
                  const assignment = row._assignment as Assignment | undefined;
                  const discussion = row._discussion as Discussion | undefined;

                  if (moduleItemType === 'subheader') return;

                  if (moduleItemType === 'assignment') {
                    if (assignment) {
                      if (isDiscussionAssignment(assignment)) {
                        const discussionRoute = getDiscussionRoute(courseId, assignment);
                        if (discussionRoute) {
                          router.push(discussionRoute);
                          return;
                        }
                      }

                      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;
                      if (isQuizAssignment) {
                        router.push(`/courses/${courseId}/quizzes/${assignment.id}`);
                      } else {
                        router.push(`/courses/${courseId}/assignments/${assignment.id}`);
                      }
                      return;
                    }

                    if (moduleItem.content_id) {
                      router.push(`/courses/${courseId}/assignments/${moduleItem.content_id}`);
                    }
                    return;
                  }

                  if (moduleItemType === 'quiz') {
                    if (assignment?.id) {
                      router.push(`/courses/${courseId}/quizzes/${assignment.id}`);
                    } else if (moduleItem.content_id) {
                      router.push(`/courses/${courseId}/quizzes/${moduleItem.content_id}`);
                    }
                    return;
                  }

                  if (moduleItemType === 'discussion') {
                    const discussionId = discussion?.id || moduleItem.content_id;
                    if (discussionId) {
                      router.push(`/courses/${courseId}/discussions/${discussionId}`);
                    }
                    return;
                  }

                  if (moduleItemType === 'page') {
                    const rowModuleId = row._moduleId as number;
                    const pageMaterial: Material = {
                      id: moduleItem.content_id || moduleItem.id,
                      name: moduleItem.title || 'Page',
                      type: 'page',
                      page_url: moduleItem.page_url,
                      html_url: moduleItem.html_url,
                    };
                    setViewingModuleItem(moduleItem.completion_requirement ? {
                      moduleId: rowModuleId,
                      itemId: moduleItem.id,
                      completionRequirement: moduleItem.completion_requirement,
                    } : null);
                    setSelectedMaterial(pageMaterial);
                    setIsMaterialViewerOpen(true);
                    return;
                  }

                  if (moduleItemType === 'externalurl' && moduleItem.external_url) {
                    window.open(moduleItem.external_url, '_blank', 'noopener,noreferrer');
                    return;
                  }

                  const openUrl = moduleItem.html_url || moduleItem.url;
                  if (openUrl) {
                    window.open(openUrl, '_blank', 'noopener,noreferrer');
                    return;
                  }

                  if (moduleItem.content_id) {
                    handleOpenLinkedMaterial(String(moduleItem.content_id), moduleItem.title || moduleItem.type || 'Module item');
                  }
                } else if ((activeTab === 'assignments' && !showModulesInMainView) || activeTab === 'tests') {
                  // Handle timeline discussions
                  if (row._discussion) {
                    const discussion = row._discussion as Discussion;
                    router.push(`/courses/${courseId}/discussions/${discussion.id}`);
                    return;
                  }

                  // Handle timeline announcements (no action needed, they're not clickable)
                  if (row._announcement) {
                    return;
                  }

                  const assignment = row._assignment as Assignment;

                  // Check if this is a discussion assignment using utility function
                  if (isDiscussionAssignment(assignment)) {
                    const discussionRoute = getDiscussionRoute(courseId, assignment);
                    if (discussionRoute) {
                      router.push(discussionRoute);
                      return;
                    }
                  }

                  const isQuizAssignment = row._isQuiz as boolean || assignment.is_quiz_assignment;
                  if (isQuizAssignment) {
                    router.push(`/courses/${courseId}/quizzes/${assignment.id}`);
                  } else {
                    router.push(`/courses/${courseId}/assignments/${assignment.id}`);
                  }
                } else if (activeTab === 'discussions') {
                  const discussion = row._discussion as Discussion;
                  router.push(`/courses/${courseId}/discussions/${discussion.id}`);
                } else if (activeTab === 'materials') {
                  const material = row._material as Material;
                  if (!material) return; // Safety check
                  if (material.type === 'syllabus') {
                    // Open syllabus viewer
                    setSelectedMaterial(material);
                    setIsMaterialViewerOpen(true);
                  } else if (material.type === 'page') {
                    // Open Canvas pages in MaterialViewer
                    setSelectedMaterial(material);
                    setIsMaterialViewerOpen(true);
                  } else if (material.type === 'externalurl' && material.external_url) {
                    // For external URLs (public links like YouTube, etc), open directly
                    window.open(material.external_url, '_blank', 'noopener,noreferrer');
                  } else if (material.type === 'externaltool') {
                    // For external tools (Canvas authenticated), open in MaterialViewer
                    // This routes through our backend for proper authentication
                    setSelectedMaterial(material);
                    setIsMaterialViewerOpen(true);
                  } else if (material.type === 'quiz') {
                    // Navigate to quiz page
                    router.push(`/courses/${courseId}/quizzes/${material.id}`);
                  } else if (material.type === 'discussion') {
                    // Navigate to discussion page
                    router.push(`/courses/${courseId}/discussions/${material.id}`);
                  } else {
                    // Open material viewer for files
                    setSelectedMaterial(material);
                    setIsMaterialViewerOpen(true);
                  }
                }
              }}
              emptyMessage={(() => {
                if (activeTab === 'assignments') {
                  if (showModulesInMainView) {
                    if (courseModulesLoading) {
                      return "Loading modules...";
                    }
                    if (materialSearch.trim()) {
                      return `No modules found matching "${materialSearch}".`;
                    }
                    if (courseModulesError) {
                      return courseModulesError;
                    }
                    return "No module items found for this course.";
                  }
                  if (assignmentSearch.trim()) {
                    return `No assignments found matching "${assignmentSearch}".`;
                  }
                  return "No current assignments found.";
                } else if (activeTab === 'tests') {
                  return "No tests found for this course.";
                } else if (activeTab === 'discussions') {
                  return "No discussions found for this course.";
                } else if (activeTab === 'announcements') {
                  return "No news found for this course.";
                } else if (activeTab === 'materials') {
                  if (courseData.materialsLoading) {
                    return "Loading materials...";
                  }
                  if (materialSearch.trim()) {
                    return `No materials found matching "${materialSearch}".`;
                  }
                  return "No materials found for this course.";
                }
                return "No data available.";
              })()}
            />

            {/* Debug Info - only show in development */}
            {isDevelopment() && (
              <div className="mt-4 space-y-2">

                {/* Cache Status Info for Assignments */}
                {courseData.assignmentsSource && (
                  <div
                    className={`text-xs px-2 sm:px-3 py-1 rounded-full inline-block ${
                      courseData.assignmentsSource === 'cache' || courseData.assignmentsSource === 'memory_cache'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    ⚡ Assignments loaded from {
                      courseData.assignmentsSource === 'cache' || courseData.assignmentsSource === 'memory_cache' ? 'cache' :
                      courseData.assignmentsSource === 'database' ? 'database' :
                      courseData.assignmentsSource === 'api' ? 'Canvas API' :
                      courseData.assignmentsSource
                    }
                    {courseData.assignmentsTiming && ` in ${courseData.assignmentsTiming.totalTimeMs}ms`}
                  </div>
                )}

                {/* Cache Status Info for Announcements */}
                {courseData.announcementsSource && (
                  <div
                    className={`text-xs px-2 sm:px-3 py-1 rounded-full inline-block ml-1 sm:ml-2 ${
                      courseData.announcementsSource === 'cache' || courseData.announcementsSource === 'memory_cache'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    ⚡ Announcements loaded from {
                      courseData.announcementsSource === 'cache' || courseData.announcementsSource === 'memory_cache' ? 'cache' :
                      courseData.announcementsSource === 'database' ? 'database' :
                      courseData.announcementsSource === 'api' ? 'Canvas API' :
                      courseData.announcementsSource
                    }
                    {courseData.announcementsTiming && ` in ${courseData.announcementsTiming.totalTimeMs}ms`}
                  </div>
                )}

                {/* Cache Status Info for Materials */}
                {courseData.materialsSource && (
                  <div
                    className={`text-xs px-2 sm:px-3 py-1 rounded-full inline-block ml-1 sm:ml-2 ${
                      courseData.materialsSource === 'cache' || courseData.materialsSource === 'memory_cache'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    ⚡ Materials loaded from {
                      courseData.materialsSource === 'cache' || courseData.materialsSource === 'memory_cache' ? 'cache' :
                      courseData.materialsSource === 'database' ? 'database' :
                      courseData.materialsSource === 'api' ? 'Canvas API' :
                      courseData.materialsSource
                    }
                    {courseData.materialsTiming && ` in ${courseData.materialsTiming.totalTimeMs}ms`}
                  </div>
                )}
              </div>
            )}








          </>
        ) : (
          <div className="bg-[var(--white-grey)] rounded-lg shadow-lg p-4 sm:p-6">
            <p className="text-[var(--secondary-color)] text-sm sm:text-base">Course not found. Please go back to the courses page and try again.</p>
          </div>
        )}

        {/* Cache Status Info for Course Data - Moved to bottom - only show in development */}
        {isDevelopment() && courseData.courseSource && (
          <div
            className={`mt-6 text-xs px-2 sm:px-3 py-1 rounded-full inline-block ${
              courseData.courseSource === 'cache' || courseData.courseSource === 'memory_cache'
                ? 'bg-green-100 text-green-800'
                : 'bg-yellow-100 text-yellow-800'
            }`}
          >
            ⚡ Course info loaded from {
              courseData.courseSource === 'cache' || courseData.courseSource === 'memory_cache' ? 'cache' :
              courseData.courseSource === 'database' ? 'database' :
              courseData.courseSource === 'api' ? 'Canvas API' :
              courseData.courseSource
            }
            {courseData.courseTiming && ` in ${courseData.courseTiming.totalTimeMs}ms`}
          </div>
        )}

      </div>

      {/* Material Viewer Modal with Stack Support */}
      {selectedMaterial && (
        <MaterialViewer
          material={selectedMaterial}
          classId={courseId.toString()}
          isOpen={isMaterialViewerOpen}
          modalDepth={modalStack.length}
          onClose={() => {
            // Check if there are materials in the stack
            if (modalStack.length > 0) {
              // Pop the previous material from stack
              const previousMaterial = modalStack[modalStack.length - 1];
              setModalStack(prev => prev.slice(0, -1));
              setSelectedMaterial(previousMaterial);
              // Keep modal open for previous material
            } else {
              // No materials in stack, close modal completely
              setIsMaterialViewerOpen(false);
              setSelectedMaterial(null);
              setViewingModuleItem(null);
            }
          }}
          onOpenLinkedMaterial={handleOpenLinkedMaterial}
          completionRequirement={viewingModuleItem?.completionRequirement}
          isMarkingDone={viewingModuleItem ? completingItems.has(`${viewingModuleItem.moduleId}-${viewingModuleItem.itemId}`) : false}
          onMarkAsDone={viewingModuleItem ? () => {
            handleMarkModuleItemDone(viewingModuleItem.moduleId, viewingModuleItem.itemId);
            // Update local viewingModuleItem state after marking done
            setViewingModuleItem(prev => prev ? { ...prev, completionRequirement: { ...prev.completionRequirement, completed: true } } : null);
          } : undefined}
        />
      )}

      {/* Folder Contents Modal */}
      {selectedFolder && (
        <FolderContentsModal
          folderId={selectedFolder.id}
          folderName={selectedFolder.name}
          classId={courseId.toString()}
          isOpen={isFolderModalOpen}
          onClose={() => {
            setIsFolderModalOpen(false);
            setSelectedFolder(null);
          }}
        />
      )}

      {/* Notes Options Modal */}
      <Dialog open={showNotesModal} onOpenChange={setShowNotesModal}>
        <DialogContent className="sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl">Choose Note Type</DialogTitle>
            <DialogDescription className="text-sm sm:text-base">
              Select the type of notes you&apos;d like to create for this course.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {/* Doc Notes Option */}
            <button
              onClick={() => handleNotesOptionSelect('doc')}
              className="w-full flex items-center gap-3 sm:gap-4 p-3 sm:p-4 text-left rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border)] transition-colors active:bg-[var(--muted)]"
            >
              <div className="p-2 sm:p-3 bg-blue-100 rounded-lg flex-shrink-0">
                <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-[var(--text-primary)] text-sm sm:text-base">Doc Notes</div>
                <div className="text-xs sm:text-sm text-[var(--text-secondary)]">Create a Google Doc for note-taking</div>
              </div>
            </button>

            {/* Guided Notes Option */}
            <button
              onClick={() => handleNotesOptionSelect('guided')}
              className="w-full flex items-center gap-3 sm:gap-4 p-3 sm:p-4 text-left rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border)] transition-colors active:bg-[var(--muted)]"
            >
              <div className="p-2 sm:p-3 bg-green-100 rounded-lg flex-shrink-0">
                <BookOpen className="h-5 w-5 sm:h-6 sm:w-6 text-green-600" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-[var(--text-primary)] text-sm sm:text-base">Guided Notes</div>
                <div className="text-xs sm:text-sm text-[var(--text-secondary)]">Create structured notes with templates</div>
              </div>
            </button>

            {/* Lecture Notes Option */}
            <button
              onClick={() => handleNotesOptionSelect('lecture')}
              className="w-full flex items-center gap-3 sm:gap-4 p-3 sm:p-4 text-left rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border)] transition-colors active:bg-[var(--muted)]"
            >
              <div className="p-2 sm:p-3 bg-purple-100 rounded-lg flex-shrink-0">
                <Mic className="h-5 w-5 sm:h-6 sm:w-6 text-purple-600" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-[var(--text-primary)] text-sm sm:text-base">Lecture Notes</div>
                <div className="text-xs sm:text-sm text-[var(--text-secondary)]">Record lectures and generate AI notes</div>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Name Prompt Modal */}
      <NamePromptModal
        open={showNamePrompt}
        onOpenChange={setShowNamePrompt}
        onSave={handleNameSave}
        title="Enter Your Name"
        description="We need your name to create documents with proper headers. Please enter your full name."
      />

      {/* Course Details Modal */}
      <CourseDetailsModal
        isOpen={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        courseId={courseId}
        courseName={courseData.course?.displayName || courseData.course?.name}
      />
    </>
  );
}
