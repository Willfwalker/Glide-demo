'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { getAllAssignmentsData, getFavoriteCourses } from '../../services/api';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { CustomDropdown } from '../../components/CustomDropdown';
import { FileIcon, CheckCircle, Clock, AlertCircle, RefreshCw, Search, Filter, Calendar, ListChecks, MessageSquare } from 'lucide-react';
import { isDiscussionAssignment, getDiscussionRoute } from '../../utils/discussionUtils';
import { useUserSettings } from '../../context/UserSettingsContext';
import { isToday, isPastDue as checkIsPastDue, isWithinDays, formatDateForDisplay, getUserTimezone, sortByDueDate } from '../../utils/dateUtils';
import { isAssignmentSubmitted } from '../../utils/assignmentUtils';
import { isDevelopment } from '../../utils/environment';
import { usePageTracking } from '../../hooks/usePageTracking';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout?: () => Promise<void>;
}

// Define API response interfaces
interface AssignmentsResponse {
  status: string;
  source: string;
  assignments: Assignment[];
  timing?: {
    totalTimeMs: number;
    totalTimeSec: string;
    formattedTime: string;
  };
}

// Define the assignment interface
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

interface FavoriteCourse {
  id: number;
  course_id: number;
  course_name: string;
  display_name?: string;
  color?: string;
}

interface AssignmentCategory {
  title: string;
  assignments: Assignment[];
  icon: React.ReactNode;
  emptyMessage: string;
}

export default function AssignmentsPage() {
  const { user } = useAuth() as AuthContextType;
  const router = useRouter();
  const { settings } = useUserSettings();

  // Track assignments page analytics
  const { trackUserAction } = usePageTracking({
    trackEngagement: true,
    engagementThreshold: 3000,
    trackScrollDepth: true,
    customMetadata: {
      page_type: 'assignments'
    }
  });
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<Assignment[]>([]);
  const [favoriteCourses, setFavoriteCourses] = useState<FavoriteCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [dataSource, setDataSource] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'timeline' | 'status'>('timeline');
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Note: Authentication is now handled by middleware

  // Load assignments and favorite courses
  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  // Get display name for a course
  const getCourseDisplayName = (assignment: Assignment): string => {
    const favorite = favoriteCourses.find(fav => fav.course_id === assignment.course_id);
    return favorite?.display_name || assignment.course_name || 'Unknown Course';
  };


  const filterAssignments = useCallback(() => {
    let filtered = assignments;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(assignment =>
        assignment.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        assignment.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        assignment.course_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by course
    if (selectedCourse !== 'all') {
      filtered = filtered.filter(assignment =>
        assignment.course_id?.toString() === selectedCourse
      );
    }

    setFilteredAssignments(filtered);
  }, [assignments, searchTerm, selectedCourse]);

  // Filter assignments when search term changes
  useEffect(() => {
    filterAssignments();
  }, [filterAssignments]);


  const loadData = async (forceRefresh = false) => {
    try {
      setError(null);

      // Load assignments and favorite courses in parallel
      const [assignmentsResponse, favoritesResponse] = await Promise.all([
        getAllAssignmentsData(500, forceRefresh) as Promise<AssignmentsResponse>,
        getFavoriteCourses()
      ]);

      const assignmentsData = assignmentsResponse.assignments || [];
      setAssignments(assignmentsData);
      setFilteredAssignments(assignmentsData);
      setDataSource(assignmentsResponse.source || '');
      setFavoriteCourses(favoritesResponse || []);
    } catch (err) {
      console.error('Error loading assignments data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load assignments');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshData = async () => {
    setRefreshing(true);
    setSuccessMessage('');
    try {
      await loadData(true); // Force refresh from Canvas API

      // Show success message
      setSuccessMessage('Assignments refreshed successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
    } finally {
      setRefreshing(false);
    }
  };

  // Get unique courses for filter dropdown
  const getUniqueCourses = () => {
    const courseMap = new Map();
    assignments.forEach(assignment => {
      if (assignment.course_id) {
        courseMap.set(assignment.course_id, {
          id: assignment.course_id,
          name: getCourseDisplayName(assignment)
        });
      }
    });
    return Array.from(courseMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  };

  // Categorize assignments by timeline (due date)
  const categorizeAssignmentsByTimeline = (): AssignmentCategory[] => {
    const userTimezone = getUserTimezone(settings.display);

    // Get current semester info (same logic as courses page)
    const now = new Date();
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

    const pastAssignments: Assignment[] = [];
    const dueTodayAssignments: Assignment[] = [];
    const presentAssignments: Assignment[] = [];
    const futureAssignments: Assignment[] = [];

    filteredAssignments.forEach(assignment => {
      if (!assignment.due_at) return;

      // Only include assignments from current semester courses
      if (!isCurrentSemesterAssignment(assignment)) {
        return;
      }

      // Use timezone-aware date checking
      if (isToday(assignment.due_at, userTimezone)) {
        dueTodayAssignments.push(assignment);
      } else if (checkIsPastDue(assignment.due_at, userTimezone)) {
        pastAssignments.push(assignment);
      } else if (isWithinDays(assignment.due_at, 7, userTimezone)) {
        presentAssignments.push(assignment);
      } else {
        futureAssignments.push(assignment);
      }
    });

    // Sort each category by due date (earliest first)
    const sortedDueTodayAssignments = sortByDueDate(dueTodayAssignments);
    const sortedPresentAssignments = sortByDueDate(presentAssignments);
    const sortedFutureAssignments = sortByDueDate(futureAssignments);
    const sortedPastAssignments = sortByDueDate(pastAssignments).reverse(); // Most recent first for past

    return [
      {
        title: 'Due Today',
        assignments: sortedDueTodayAssignments,
        icon: <AlertCircle className="h-5 w-5 text-red-500" />,
        emptyMessage: 'No assignments due today'
      },
      {
        title: 'Due Soon (Next 7 Days)',
        assignments: sortedPresentAssignments,
        icon: <Clock className="h-5 w-5 text-orange-500" />,
        emptyMessage: 'No assignments due in the next 7 days'
      },
      {
        title: 'Future Assignments',
        assignments: sortedFutureAssignments,
        icon: <FileIcon className="h-5 w-5 text-blue-500" />,
        emptyMessage: 'No future assignments found'
      },
      {
        title: 'Past Assignments',
        assignments: sortedPastAssignments,
        icon: <CheckCircle className="h-5 w-5 text-[var(--text-secondary)]" />,
        emptyMessage: 'No past assignments found'
      }
    ];
  };

  // Categorize assignments by submission status
  const categorizeAssignmentsByStatus = (): AssignmentCategory[] => {
    // Get current semester info (same logic as courses page)
    const now = new Date();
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

    const missingAssignments: Assignment[] = [];
    const submittedAssignments: Assignment[] = [];
    const lateSubmittedAssignments: Assignment[] = [];
    const pendingAssignments: Assignment[] = [];

    filteredAssignments.forEach(assignment => {
      // Only include assignments from current semester courses
      if (!isCurrentSemesterAssignment(assignment)) {
        return;
      }

      const submission = assignment.submission;

      // Use the same logic as Week at a Glance for missing assignments
      // This relies on backend's calculateMissingStatus which considers:
      // - Traditional Canvas submissions
      // - Grade data (score > 0 = submitted, score = 0 = missing)
      // - Canvas missing flag
      // - Past due date
      if (submission?.missing) {
        missingAssignments.push(assignment);
      } else if (submission?.submitted_at) {
        // Has a traditional Canvas submission
        if (submission.late) {
          lateSubmittedAssignments.push(assignment);
        } else {
          submittedAssignments.push(assignment);
        }
      } else if (submission?.score !== null && submission?.score !== undefined && submission.score > 0) {
        // No traditional submission but has positive grade (submitted via other means)
        if (submission.late) {
          lateSubmittedAssignments.push(assignment);
        } else {
          submittedAssignments.push(assignment);
        }
      } else {
        // No submission and not marked as missing - pending
        pendingAssignments.push(assignment);
      }
    });

    // Sort each category by due date
    const sortedMissingAssignments = sortByDueDate(missingAssignments).reverse(); // Most recent first
    const sortedSubmittedAssignments = sortByDueDate(submittedAssignments).reverse(); // Most recent first
    const sortedLateSubmittedAssignments = sortByDueDate(lateSubmittedAssignments).reverse(); // Most recent first
    const sortedPendingAssignments = sortByDueDate(pendingAssignments); // Earliest first (upcoming)

    return [
      {
        title: 'Missing',
        assignments: sortedMissingAssignments,
        icon: <AlertCircle className="h-5 w-5 text-red-500" />,
        emptyMessage: 'No missing assignments'
      },
      {
        title: 'Pending',
        assignments: sortedPendingAssignments,
        icon: <FileIcon className="h-5 w-5 text-blue-500" />,
        emptyMessage: 'No pending assignments'
      },
      {
        title: 'Submitted',
        assignments: sortedSubmittedAssignments,
        icon: <CheckCircle className="h-5 w-5 text-green-500" />,
        emptyMessage: 'No submitted assignments'
      },
      {
        title: 'Late & Submitted',
        assignments: sortedLateSubmittedAssignments,
        icon: <Clock className="h-5 w-5 text-orange-500" />,
        emptyMessage: 'No late submitted assignments'
      }
    ];
  };

  const handleAssignmentClick = (assignment: Assignment) => {
    // Track assignment click
    trackUserAction('assignment_clicked', {
      assignment_id: assignment.id,
      course_id: assignment.course_id,
      assignment_name: assignment.name,
      assignment_type: assignment.submission_types?.join(',') || 'unknown',
      due_date: assignment.due_at,
      is_submitted: isAssignmentSubmitted(assignment),
      is_overdue: checkIsPastDue(assignment.due_at, getUserTimezone(settings.display))
    });

    // Navigate to our internal assignment detail page instead of Canvas URL
    if (assignment.course_id && assignment.id) {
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

  if (!user) {
    return null;
  }

  const categories = viewMode === 'timeline' ? categorizeAssignmentsByTimeline() : categorizeAssignmentsByStatus();
  const uniqueCourses = getUniqueCourses();

  return (
    <div className="min-h-screen bg-[var(--light-grey)]" suppressHydrationWarning>
      <Header title="Assignments" />
      <Breadcrumb />

      {/* Floating Toast Notification - doesn't affect layout */}
      {successMessage && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-xl p-4 text-sm font-medium shadow-lg transition-all duration-300 bg-green-50 text-green-800 border border-green-100"
          data-testid="refresh-message"
        >
          <svg className="inline-block mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          {successMessage}
        </div>
      )}

      <div className="p-4 md:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Page Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="min-w-0 flex-1 mr-4">
              <h1 className="text-2xl md:text-3xl font-semibold text-[var(--text-primary)]">All Assignments</h1>
              <p className="text-[var(--text-secondary)] mt-1 text-sm md:text-base hidden sm:block">
                Comprehensive view of all your assignments organized by due date
              </p>
            </div>
            
            <button
              type="button"
              onClick={handleRefreshData}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 whitespace-nowrap flex-shrink-0 text-sm sm:text-base"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
              <span className="sm:hidden">{refreshing ? 'Refreshing' : 'Refresh'}</span>
            </button>
          </div>

          {/* View Toggle and Controls */}
          {!loading && (
            <>
              {/* Search and Filter Controls */}
              <div className="mb-6 flex flex-col md:flex-row gap-3 md:gap-4">
                {/* Search Bar - 60% width on desktop */}
                <div className="relative md:w-[60%] flex-shrink min-w-0">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    placeholder="Search assignments..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-[var(--border)] rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-[var(--card)] text-[var(--text-primary)] placeholder-gray-500"
                  />
                </div>

                {/* Filter Controls - 40% width on desktop with better overflow handling */}
                <div className="flex flex-col sm:flex-row gap-3 md:w-[40%] md:flex-shrink-0">
                  {/* Course Filter - flexible within 40% space */}
                  <div className="flex-1 min-w-0">
                    <CustomDropdown
                      id="course-dropdown"
                      options={[
                        { value: 'all', label: 'All Courses' },
                        ...uniqueCourses.map(course => ({
                          value: course.id.toString(),
                          label: course.name
                        }))
                      ]}
                      value={selectedCourse}
                      onChange={setSelectedCourse}
                      icon={<Filter className="h-4 w-4" />}
                      openDropdown={openDropdown}
                      setOpenDropdown={setOpenDropdown}
                    />
                  </div>

                  {/* View Toggle Dropdown - flexible within 40% space */}
                  <div className="flex-1 min-w-0">
                    <CustomDropdown
                      id="view-dropdown"
                      options={[
                        {
                          value: 'timeline',
                          label: 'Timeline View',
                          icon: <Calendar className="h-4 w-4" />
                        },
                        {
                          value: 'status',
                          label: 'Status View',
                          icon: <ListChecks className="h-4 w-4" />
                        }
                      ]}
                      value={viewMode}
                      onChange={(value) => setViewMode(value as 'timeline' | 'status')}
                      openDropdown={openDropdown}
                      setOpenDropdown={setOpenDropdown}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Data Source Indicator - only show in development */}
          {isDevelopment() && dataSource && (
            <div className={`mb-6 text-xs px-3 py-2 rounded-lg inline-block ${
              dataSource === 'database'
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
            }`}>
              ⚡ Loaded from {dataSource}
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="h-4 w-4 text-red-500" />
                </div>
                <span className="text-red-700 text-sm">{error}</span>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="space-y-6">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-[var(--card)] rounded-xl shadow-sm p-4 border border-[var(--border)]">
                  <div className="h-6 w-40 bg-[var(--muted)] rounded-lg mb-4 animate-pulse"></div>
                  <div className="space-y-1">
                    {[...Array(4)].map((_, j) => (
                      <div key={j} className="flex items-center px-4 py-3 animate-pulse">
                        <div className="h-10 w-10 bg-[var(--muted)] rounded-lg mr-3 flex-shrink-0"></div>
                        <div className="flex-1 min-w-0">
                          <div className="h-4 w-32 bg-[var(--muted)] rounded mb-2"></div>
                          <div className="h-3 w-20 bg-[var(--muted)] rounded"></div>
                        </div>
                        <div className="h-6 w-16 bg-[var(--muted)] rounded-lg ml-3"></div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Assignment Categories */}
          {!loading && (
            <>            
              {filteredAssignments.length === 0 && !error ? (
                <div className="bg-[var(--card)] rounded-xl shadow-sm p-8 border border-[var(--border)]">
                  <div className="flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 bg-[var(--muted)] rounded-full flex items-center justify-center mb-4">
                      <Search className="w-6 h-6 text-[var(--text-secondary)]" />
                    </div>
                    <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                      No assignments found
                    </h3>
                    <p className="text-[var(--text-secondary)] mb-4">
                      {searchTerm || selectedCourse !== 'all' 
                        ? 'Try adjusting your search or filter criteria.'
                        : 'You don\'t have any assignments at the moment.'}
                    </p>
                    {(searchTerm || selectedCourse !== 'all') && (
                      <button
                        onClick={() => {
                          setSearchTerm('');
                          setSelectedCourse('all');
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {categories.map((category, index) => (
                    <AssignmentCategorySection
                      key={index}
                      category={category}
                      favoriteCourses={favoriteCourses}
                      onAssignmentClick={handleAssignmentClick}
                      userTimezone={getUserTimezone(settings.display)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Assignment Category Section Component
interface AssignmentCategorySectionProps {
  category: AssignmentCategory;
  favoriteCourses: FavoriteCourse[];
  onAssignmentClick: (assignment: Assignment) => void;
  userTimezone: string;
}

function AssignmentCategorySection({
  category,
  favoriteCourses,
  onAssignmentClick,
  userTimezone
}: AssignmentCategorySectionProps) {
  return (
    <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)]">
      {/* Category Header */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center">
            {category.icon}
          </div>
          <h2 className="text-xl md:text-2xl font-semibold text-[var(--text-primary)]">
            {category.title}
          </h2>
          <span className="text-sm text-[var(--text-secondary)] bg-[var(--muted)] px-3 py-1 rounded-full">
            {category.assignments.length}
          </span>
        </div>
      </div>

      {/* Category Content */}
      <div className="px-0 pb-0">
        {category.assignments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="w-12 h-12 bg-[var(--muted)] rounded-full flex items-center justify-center mb-3">
              <FileIcon className="w-5 h-5 text-[var(--text-secondary)]" />
            </div>
            <h3 className="text-base font-medium text-[var(--text-primary)] mb-1">
              All clear!
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {category.emptyMessage}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {category.assignments.map((assignment, index) => (
              <div key={assignment.id}>
                <AssignmentItem
                  assignment={assignment}
                  favoriteCourses={favoriteCourses}
                  onClick={() => onAssignmentClick(assignment)}
                  userTimezone={userTimezone}
                />
                {/* Subtle separator line, except for last item */}
                {index < category.assignments.length - 1 && (
                  <div className="h-px bg-[var(--muted)] ml-14" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Assignment Item Component
interface AssignmentItemProps {
  assignment: Assignment;
  favoriteCourses: FavoriteCourse[];
  onClick: () => void;
  userTimezone: string;
}

function AssignmentItem({ assignment, favoriteCourses, onClick, userTimezone }: AssignmentItemProps) {
  // Check if this is a quiz assignment
  const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;

  // Check if this is a discussion assignment using the same logic as UpcomingAssignments
  const isDiscussion = isDiscussionAssignment(assignment);

  const getCourseDisplayName = (assignment: Assignment): string => {
    const favorite = favoriteCourses.find(fav => fav.course_id === assignment.course_id);
    return favorite?.display_name || assignment.course_name || 'Unknown Course';
  };

  // Note: getCourseColor removed as it was unused after mobile optimization

  const formatDueDate = (dueAt: string | null): string => {
    return formatDateForDisplay(dueAt, {
      timezone: userTimezone,
      format: 'short'
    });
  };

  // Get the appropriate icon for the assignment type (matching UpcomingAssignments)
  const getAssignmentIcon = () => {
    if (isQuizAssignment) {
      return <FileIcon className="w-4 h-4 text-purple-600" />;
    }
    if (isDiscussion) {
      return <MessageSquare className="w-4 h-4 text-blue-600" />;
    }
    return <FileIcon className="w-4 h-4 text-[var(--text-secondary)]" />;
  };

  // Get icon background color (dark mode compatible)
  const getIconBackgroundColor = () => {
    if (isQuizAssignment) {
      return 'bg-[var(--muted)]';
    }
    if (isDiscussion) {
      return 'bg-[var(--muted)]';
    }
    return 'bg-[var(--muted)]';
  };

  // Determine if the assignment is due soon (within 3 days)
  const isDueSoon = () => {
    return isWithinDays(assignment.due_at, 3, userTimezone);
  };

  // Get due date badge styling (matching UpcomingAssignments)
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
    return 'bg-[var(--muted)] text-[var(--text-primary)] border border-[var(--border)]';
  };

  // Get a simplified due date display for mobile
  const getSimplifiedDueDate = () => {
    if (!assignment.due_at) return 'No due date';
    
    const dueDate = new Date(assignment.due_at);
    const now = new Date();
    const diffTime = dueDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return `${Math.abs(diffDays)}d ago`;
    } else if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Tomorrow';
    } else if (diffDays <= 7) {
      return `In ${diffDays}d`;
    } else {
      return formatDateForDisplay(assignment.due_at, {
        timezone: userTimezone,
        format: 'short'
      });
    }
  };

  // Note: getSubmissionStatus removed as we simplified mobile view to show only essential info

  const courseName = getCourseDisplayName(assignment);
  const dueDate = formatDueDate(assignment.due_at);
  const simpleDueDate = getSimplifiedDueDate();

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
              <h3 className="text-base font-medium text-[var(--text-primary)] truncate">
                {assignment.name}
              </h3>
              {/* Submission status icon - only show if submitted */}
              {assignment.submission?.submitted_at && (
                <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
              )}
            </div>
            
            {/* Course name - priority on mobile */}
            <div className="flex items-center space-x-2">
              <p className="text-sm text-[var(--text-secondary)] truncate flex-1">
                {courseName}
              </p>
            </div>

            {/* Points and score info */}
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-1">
              {assignment.points_possible && (
                <span>{assignment.points_possible} pts</span>
              )}
              {assignment.submission?.score !== undefined && assignment.points_possible && (
                <>
                  <span>•</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    Score: {assignment.submission.score}/{assignment.points_possible}
                    {assignment.submission.grade && (
                      <span className="text-[var(--text-secondary)] ml-1">
                        ({assignment.submission.grade})
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Due date badge - simplified for mobile */}
          <div className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap ml-3 flex-shrink-0 ${getDueDateBadgeStyle()}`}>
            <span className="md:hidden">{simpleDueDate}</span>
            <span className="hidden md:inline">{dueDate}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
