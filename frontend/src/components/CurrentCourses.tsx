'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Settings, RefreshCw } from 'lucide-react';
import { CourseSelectionModal } from './CourseSelectionModal';
import { CourseSettingsModal } from './CourseSettingsModal';
import { isLightColor, darkenColor } from '@/lib/utils';
import {
  COURSE_COLOR_BG_CLASSES,
  COURSE_COLOR_DARK_TEXT_HEX,
  COURSE_COLOR_LIGHT_HEX,
  getCourseColorBorderVar,
  getCourseColorVar,
  getCourseColorName,
  normalizeHex
} from '@/lib/courseColors';
import { isAssignmentSubmitted } from '@/utils/assignmentUtils';


// Define the teacher interface
interface Teacher {
  id: number;
  display_name: string;
  avatar_image_url?: string;
}

// Define the course interface
interface Course {
  id: number;
  name: string;
  course_code: string;
  teachers?: Teacher[];
  grade?: number | null;
  displayName?: string;
  customColor?: string;
  defaultColorIndex?: number;
}

interface CurrentCoursesProps {
  courses: Course[];
  allCourses?: Course[];
  loading: boolean;
  refreshing?: boolean;
  disableSkeleton?: boolean;
  onAddCourse?: (courseId: number) => void;
  onRemoveCourse?: (courseId: number) => void;
  onUpdateColor?: (courseId: number, color: string) => void;
  onUpdateDisplayName?: (courseId: number, displayName: string) => void;
  onRefreshData?: () => void;
  upcomingAssignments?: any[]; // Array of assignments to check for urgency
  dataSource?: string; // 'database', 'database_stale_refreshing', 'canvas', etc.
}

export function CurrentCourses({
  courses = [],
  allCourses = [],
  loading = false,
  refreshing = false,
  disableSkeleton = false,
  onAddCourse,
  onRemoveCourse,
  onUpdateColor,
  onUpdateDisplayName,
  onRefreshData,
  upcomingAssignments = []
}: CurrentCoursesProps) {


  // State to control the course selection modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  // State to control the course settings modal
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  // State to track the currently selected course for settings
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  
  // Course color mapping (7 colors matching mobile app)
  const courseColors = COURSE_COLOR_BG_CLASSES;

  // Get a consistent color for a course based on its ID
  // This ensures the same course always gets the same color
  const getCourseColor = (courseId: number): string => {
    // Use a simple hash of the course ID to get a consistent index
    const index = Math.abs(courseId) % courseColors.length;
    return courseColors[index];
  };

  // Use courses directly - no need for intermediate state that causes flashing
  const coursesToDisplay = courses;

  // If loading and skeleton not disabled, show skeleton
  if (loading && !disableSkeleton) {
    return (
      <div className="bg-[var(--card)] p-6 md:bg-[var(--white-grey)] md:p-10 rounded-xl md:rounded-lg shadow-sm md:shadow-lg">
        <div className="h-8 w-48 bg-[var(--muted)] rounded-lg mb-8 md:mb-6 animate-pulse"></div>
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {/* Show 6 skeleton cards */}
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-[var(--muted)]/50 rounded-xl md:rounded-lg p-6 md:p-4 aspect-square md:aspect-auto md:min-h-[10rem] animate-pulse">
              <div className="h-4 w-12 bg-[var(--muted)] rounded-md mb-3"></div>
              <div className="h-6 w-32 bg-[var(--muted)] rounded-md mb-6"></div>
              <div className="h-4 w-10 bg-[var(--muted)] rounded-md ml-auto"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Empty state
  const hasNoCourses = coursesToDisplay.length === 0;

  // Display all courses (no longer limiting to 6)
  const displayCourses = coursesToDisplay;

  // Handle opening the modal
  const handleOpenModal = () => {
    setIsModalOpen(true);
  };

  // Handle adding a course
  const handleAddCourse = (courseId: number) => {
    if (onAddCourse) {
      onAddCourse(courseId);
    }
  };

  // Handle opening the settings modal
  const handleOpenSettings = (course: Course) => {
    // Use consistent color index based on course ID
    const defaultColorIndex = Math.abs(course.id) % courseColors.length;
    const courseWithIndex = {
      ...course,
      defaultColorIndex: defaultColorIndex
    };
    setSelectedCourse(courseWithIndex);
    setIsSettingsModalOpen(true);
  };

  // Handle saving course settings
  const handleSaveSettings = (courseId: number, displayName: string, selectedColor: string) => {
    // Update the color via the parent component's callback
    if (onUpdateColor) {
      onUpdateColor(courseId, selectedColor);
    }

    // Update the display name via the parent component's callback
    if (onUpdateDisplayName) {
      onUpdateDisplayName(courseId, displayName);
    }
  };



  // Handle refresh button click
  const handleRefresh = () => {
    if (onRefreshData && !refreshing && !loading) {
      onRefreshData();
    }
  };

  return (
    <div className="bg-[var(--card)] p-6 md:bg-[var(--white-grey)] md:p-10 rounded-xl md:rounded-lg shadow-sm md:shadow-lg border-0 md:border md:border-[var(--border)] relative" data-testid="current-courses">
      <div className="flex justify-between items-center mb-8 md:mb-6">
        <div className="flex items-center">
          <h2 className="text-2xl md:text-3xl font-semibold md:font-bold text-[var(--text-primary)] md:text-[var(--primary-color)]">Current Courses</h2>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing || loading}
          className="flex items-center justify-center px-4 py-3 md:px-3 md:py-1.5 rounded-xl md:rounded-md bg-[var(--muted)]/50 md:bg-[var(--glide-blue-10)] hover:bg-[var(--muted)] transition-all duration-200 ease-out cursor-pointer disabled:opacity-50 touch-target-44"
          aria-label="Refresh data"
          data-testid="refresh-button"
        >
          <RefreshCw
            className={`h-5 w-5 md:h-4 md:w-4 text-[var(--text-secondary)] md:text-[var(--glide-blue)] ${refreshing ? 'animate-spin' : ''}`}
          />
          <span className="ml-2 text-sm font-medium text-[var(--text-secondary)] md:text-[var(--glide-blue)] hidden sm:inline">Refresh</span>
        </button>
      </div>

      {hasNoCourses ? (
        <div className="text-center py-16">
          <div className="mx-auto w-20 h-20 bg-[var(--muted)] rounded-full flex items-center justify-center mb-6">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 6.25278V19.2528M12 6.25278C10.8321 6.25278 9.66886 6.58431 8.66654 7.20845C7.66421 7.83259 6.87235 8.72201 6.4362 9.76121C5.66309 11.5152 5.86082 13.5246 6.98202 15.1258C7.40435 15.7054 7.92777 16.2114 8.52733 16.6185M12 6.25278C13.1679 6.25278 14.3311 6.58431 15.3335 7.20845C16.3358 7.83259 17.1276 8.72201 17.5638 9.76121C18.3369 11.5152 18.1392 13.5246 17.018 15.1258C16.5957 15.7054 16.0722 16.2114 15.4727 16.6185" stroke="var(--text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="var(--text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3 className="text-xl font-medium text-[var(--text-primary)] mb-3">No courses found</h3>
          <p className="text-[var(--text-secondary)] mb-10 max-w-sm mx-auto leading-relaxed">You don&apos;t have any current courses. Add a course to get started.</p>
          <div className="flex justify-center">
            <FloatingAddButton onClick={handleOpenModal} size="large" />
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            {/* Course cards */}
            {displayCourses.map((course) => (
              <div key={course.id}>
                <CourseCard
                  course={course}
                  colorClass={getCourseColor(course.id)}
                  onOpenSettings={handleOpenSettings}
                  upcomingAssignments={upcomingAssignments}
                />
              </div>
            ))}

          </div>

          {/* Floating Action Button - positioned for Apple-like design */}
          <div className="flex justify-end mt-6">
            <FloatingAddButton
              onClick={handleOpenModal}
              className="relative"
            />
          </div>
        </div>
      )}

      {/* Course Selection Modal */}
      <CourseSelectionModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        allCourses={allCourses.map(course => ({
          ...course,
          grade: course.grade !== undefined ? {
            score: course.grade,
            letter: null,
            has_grade: course.grade !== null
          } : undefined
        }))}
        currentCourses={courses.map(course => ({
          ...course,
          grade: course.grade !== undefined ? {
            score: course.grade,
            letter: null,
            has_grade: course.grade !== null
          } : undefined
        }))}
        onAddCourse={handleAddCourse}
        onRemoveCourse={onRemoveCourse}
        loading={loading}
      />

      {/* Course Settings Modal */}
      {selectedCourse && (
        <CourseSettingsModal
          open={isSettingsModalOpen}
          onOpenChange={setIsSettingsModalOpen}
          course={selectedCourse}
          onSaveSettings={handleSaveSettings}
          predefinedColors={courseColors}
        />
      )}
    </div>
  );
}

const withAlpha = (color: string, alpha: number): string => {
  const hex = normalizeHex(color);
  if (!hex) return color;
  const clamped = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  const alphaHex = clamped.toString(16).padStart(2, '0');
  return `${hex}${alphaHex}`;
};



// Course Card Component
function CourseCard({
  course,
  colorClass,
  onOpenSettings,
  upcomingAssignments = []
}: {
  course: Course,
  colorClass: string,
  onOpenSettings: (course: Course) => void,
  upcomingAssignments?: any[]
}) {
  const router = useRouter();

  // Format the grade to show as a percentage
  const gradePercentage = course.grade !== null && course.grade !== undefined
    ? `${Math.round(course.grade)}%`
    : null;
  
  // Calculate grade value for progress bar
  const gradeValue = course.grade !== null && course.grade !== undefined
    ? Math.round(course.grade)
    : 0;
  
  // Use custom color if available, otherwise use the default color
  const cardColor = course.customColor || colorClass;

  // Check for urgent assignments
  const now = new Date();
  const courseAssignments = upcomingAssignments.filter((assignment: any) => 
    assignment.course_id === course.id && assignment.due_at
  );
  
  let urgencyIndicator: 'red' | 'orange' | null = null;

  for (const assignment of courseAssignments) {
    const dueDate = new Date(assignment.due_at);
    const timeDiff = dueDate.getTime() - now.getTime();
    const daysDiff = timeDiff / (1000 * 60 * 60 * 24);

    if (daysDiff < 0) continue; // Skip overdue assignments
    if (isAssignmentSubmitted(assignment)) continue; // Skip submitted assignments

    if (daysDiff < 1) {
      urgencyIndicator = 'red'; // Due today
      break; // Red takes priority
    } else if (daysDiff <= 3) {
      urgencyIndicator = 'orange'; // Due in next 3 days
    }
  }

  // Determine what to show in the center title
  const hasCustomDisplayName = course.displayName &&
                               course.displayName.trim() !== '' &&
                               course.displayName.trim() !== course.name.trim();
  const centerTitle = hasCustomDisplayName ? course.displayName : course.name;

  // Resolve colors using CSS variables so dark mode doesn't require DOM access
  let bgColor = cardColor;
  let colorName = getCourseColorName(cardColor);

  if (cardColor.startsWith('bg-') && colorName) {
    bgColor = `var(--${colorName})`;
  }

  if (!colorName && bgColor.startsWith('var(--')) {
    colorName = getCourseColorName(bgColor);
  }

  let lightBg = '';
  let darkBorder = '';
  let lightTextColor = '#1E293B';
  let darkTextColor = '#93C5FD';

  if (bgColor.startsWith('var(--')) {
    const hexColor = colorName ? COURSE_COLOR_LIGHT_HEX[colorName] : undefined;
    lightBg = bgColor;
    if (hexColor && isLightColor(hexColor)) {
      lightTextColor = darkenColor(hexColor, 60);
    } else {
      lightTextColor = '#ffffff';
    }
    darkBorder = colorName ? getCourseColorBorderVar(colorName) : '';
    darkTextColor = colorName ? COURSE_COLOR_DARK_TEXT_HEX[colorName] || darkTextColor : darkTextColor;
  } else if (bgColor.startsWith('#')) {
    const normalizedHex = normalizeHex(bgColor);
    if (normalizedHex) {
      const matchedName = getCourseColorName(normalizedHex);
      if (matchedName) {
        const matchedHex = COURSE_COLOR_LIGHT_HEX[matchedName];
        lightBg = `var(--${matchedName})`;
        lightTextColor = matchedHex && isLightColor(matchedHex) ? darkenColor(matchedHex, 60) : '#ffffff';
        darkBorder = getCourseColorBorderVar(matchedName);
        darkTextColor = COURSE_COLOR_DARK_TEXT_HEX[matchedName] || darkTextColor;
      } else {
        lightBg = normalizedHex;
        lightTextColor = isLightColor(normalizedHex) ? darkenColor(normalizedHex, 60) : '#ffffff';
        darkBorder = normalizedHex;
        darkTextColor = '#ffffff';
      }
    }
  } else {
    lightBg = bgColor;
  }

  if (!lightBg) {
    lightBg = getCourseColorVar('course-blue');
  }

  const lightTextOpacity = withAlpha(lightTextColor, 0.6);
  const darkTextOpacity = withAlpha(darkTextColor, 0.7);

  // Build card classes - mobile Apple style, desktop original style
  const cardClasses = [
    'rounded-xl md:rounded-2xl',
    'p-4 md:p-3', // Reduced padding on all sides
    'flex',
    'flex-col',
    'relative',
    'aspect-square md:aspect-auto md:min-h-[10rem]',
    'shadow-sm md:shadow-md hover:shadow-md md:hover:shadow-lg',
    'card-apple-hover md:transition-all md:duration-200',
    'cursor-pointer',
    'course-card'
  ];

  // Build inline styles
  const cardStyles: React.CSSProperties = {
    '--course-card-bg-light': lightBg,
    '--course-card-border-dark': darkBorder || undefined,
    '--course-card-text-light': lightTextColor,
    '--course-card-text-dark': darkTextColor,
    '--course-card-text-opacity-light': lightTextOpacity,
    '--course-card-text-opacity-dark': darkTextOpacity
  } as React.CSSProperties;

  return (
    <div
      className={cardClasses.join(' ')}
      style={cardStyles}
      onClick={() => router.push(`/courses/${course.id}`)}
    >
      {/* Urgency indicator dot */}
      {urgencyIndicator && (
        <div className={`absolute top-2 left-2 md:top-2 md:left-2 w-3 h-3 rounded-full ${
          urgencyIndicator === 'red' ? 'bg-red-500' : 'bg-orange-500'
        } animate-pulse`} />
      )}

      {/* Settings button - moved closer to corner */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenSettings(course);
        }}
        className="absolute top-2 right-2 md:top-2 md:right-2 w-8 h-8 md:w-5 md:h-5 flex items-center justify-center rounded-lg md:rounded-md course-settings-button touch-target-44"
        aria-label="Course settings"
      >
        <Settings className="w-4 h-4 md:w-4 md:h-4 course-settings-icon" />
      </button>

      {/* Course name - mobile Apple style vs desktop original */}
      <div className="flex items-center justify-center flex-1 px-1 py-4 md:px-8 md:py-0">
        <h3 className="text-lg font-medium md:text-lg md:font-bold text-center leading-relaxed md:leading-tight course-card-title line-clamp-2">
          {centerTitle}
        </h3>
      </div>

      {/* Grade progress bar */}
      {gradePercentage && (
        <div className="absolute bottom-3 left-4 right-4 md:bottom-3 md:left-4 md:right-4">
          <div className="flex items-center gap-2">
            {/* Progress bar container */}
            <div className="flex-1 h-1 md:h-1.5 bg-[var(--muted)] bg-opacity-50 rounded-full overflow-hidden">
              {/* Progress bar fill */}
              <div 
                className="h-full transition-all duration-500 ease-out rounded-full"
                style={{ 
                  width: `${gradeValue}%`,
                  backgroundColor: 'var(--course-card-border)'
                }}
              />
            </div>
            {/* Grade text */}
            <span className="text-sm font-bold course-grade-text min-w-[2.5rem] text-right">
              {gradePercentage}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// Floating Add Button Component - Apple-style design
function FloatingAddButton({
  onClick,
  className = "",
  size = "default"
}: {
  onClick: () => void;
  className?: string;
  size?: "default" | "large";
}) {
  const isLarge = size === "large";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        bg-[#4169E1] hover:bg-[#3457C7] active:bg-[#2B4AAB] text-white
        ${isLarge ? 'w-16 h-16' : 'w-12 h-12'}
        rounded-full shadow-lg hover:shadow-xl
        flex items-center justify-center
        transition-all duration-200 ease-out
        hover:scale-105 active:scale-95
        cursor-pointer touch-target-44
        backdrop-blur-sm
        ${className}
      `}
      aria-label="Add a new course"
    >
      <Plus className={`${isLarge ? 'h-7 w-7' : 'h-5 w-5'} stroke-2`} />
    </button>
  );
}
