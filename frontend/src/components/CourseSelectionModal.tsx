'use client';

import React, { useState, useMemo } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { getCurrentSemesterInfo, getTermPriority } from '@/utils/courseFilters';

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
  term?: string;
  teachers?: Teacher[];
  grade?: {
    score: number | null;
    letter: string | null;
    has_grade: boolean;
  };
}

interface CourseSelectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allCourses: Course[];
  currentCourses: Course[];
  onAddCourse: (courseId: number) => void;
  onRemoveCourse?: (courseId: number) => void;
  loading?: boolean;
}

export function CourseSelectionModal({
  open,
  onOpenChange,
  allCourses,
  currentCourses,
  onAddCourse,
  onRemoveCourse,
  loading = false,
}: CourseSelectionModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);

  // Sort courses by semester priority
  const sortedCourses = useMemo(() => {
    if (!allCourses) return [];

    const currentSemester = getCurrentSemesterInfo();

    // Extract term name string from term (which may be an object from Canvas or a string)
    const getTermName = (term: any): string => {
      if (!term) return '';
      if (typeof term === 'string') return term;
      if (typeof term === 'object' && term.name) return String(term.name);
      return '';
    };

    // Sort courses by term priority (current semester first, then by recency)
    return [...allCourses].sort((a, b) => {
      const courseNameA = String(a.name || '');
      const courseNameB = String(b.name || '');
      const courseCodeA = String(a.course_code || '');
      const courseCodeB = String(b.course_code || '');
      const termNameA = getTermName(a.term);
      const termNameB = getTermName(b.term);

      // Check if courses are from current semester (check term name, course name, and code)
      const textA = `${termNameA} ${courseNameA} ${courseCodeA}`;
      const textB = `${termNameB} ${courseNameB} ${courseCodeB}`;

      const isCurrentA = textA.includes(currentSemester.code) ||
                         (textA.includes(currentSemester.term) && textA.includes(String(currentSemester.year)));

      const isCurrentB = textB.includes(currentSemester.code) ||
                         (textB.includes(currentSemester.term) && textB.includes(String(currentSemester.year)));

      // Current semester courses come first
      if (isCurrentA && !isCurrentB) return -1;
      if (!isCurrentA && isCurrentB) return 1;

      // Otherwise sort by term priority (uses term name string, falls back to course name)
      const priorityA = getTermPriority(termNameA || courseNameA);
      const priorityB = getTermPriority(termNameB || courseNameB);

      return priorityB - priorityA;
    });
  }, [allCourses]);

  // Filter courses based on search query
  const filteredCourses = useMemo(() => {
    if (!sortedCourses) return [];

    if (searchQuery.trim() === '') {
      return sortedCourses;
    } else {
      const query = searchQuery.toLowerCase();
      return sortedCourses.filter(
        (course) =>
          course.name.toLowerCase().includes(query) ||
          course.course_code.toLowerCase().includes(query) ||
          (course.teachers &&
            course.teachers.some((teacher) =>
              teacher.display_name.toLowerCase().includes(query)
            ))
      );
    }
  }, [searchQuery, sortedCourses]);

  // Check if a course is already in current courses
  const isCourseSelected = (courseId: number) => {
    return currentCourses.some((course) => course.id === courseId);
  };

  // Handle search input change
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  // Handle toggling a course (add or remove)
  const handleToggleCourse = (courseId: number, isSelected: boolean) => {
    // Prevent rapid clicks
    if (isAnimating) return;

    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 300);

    if (isSelected) {
      // If already selected, remove it
      if (onRemoveCourse) {
        onRemoveCourse(courseId);
      }
    } else {
      // If not selected, add it
      onAddCourse(courseId);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] lg:max-w-[1000px] xl:max-w-[1200px] max-h-[90vh] flex flex-col bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xl overflow-hidden">
        {/* Header - Title Row */}
        <DialogHeader className="px-4 sm:px-6 pt-4 pb-2">
          <DialogTitle className="text-lg sm:text-xl font-semibold text-[var(--text-primary)]">Add Courses</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Select courses to add to your dashboard. All your courses are available regardless of semester.
          </DialogDescription>
        </DialogHeader>

        {/* Search Row */}
        <div className="px-4 sm:px-6 pb-3 border-b border-[var(--border)]">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 pointer-events-none">
              <Search className="w-4 h-4 text-[var(--text-secondary)]" />
            </div>
            <input
              type="text"
              className="bg-[var(--muted)] border border-[var(--border)] text-[var(--text-primary)] text-sm rounded-xl focus:ring-2 focus:ring-[#4169E1] focus:border-transparent focus:bg-[var(--card)] block w-full pl-10 sm:pl-11 pr-3 sm:pr-4 py-2.5 sm:py-3 transition-all duration-200 outline-none"
              placeholder="Search courses by name, code, or instructor"
              value={searchQuery}
              onChange={handleSearchChange}
            />
          </div>
        </div>

        {/* Course list */}
        <div className="flex-grow overflow-y-auto px-4 sm:px-6 pb-4 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-[var(--card)] p-3 sm:p-4 rounded-lg animate-pulse border border-[var(--border)]">
                  <div className="h-4 sm:h-5 w-1/4 bg-[var(--muted)] rounded mb-2"></div>
                  <div className="h-5 sm:h-6 w-3/4 bg-[var(--muted)] rounded mb-2"></div>
                  <div className="h-3 sm:h-4 w-1/2 bg-[var(--muted)] rounded"></div>
                </div>
              ))}
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="text-center py-8 text-sm text-[var(--text-secondary)]">
              No courses found matching your search.
            </div>
          ) : (
            <div className="space-y-1.5 sm:space-y-2">
              {filteredCourses.map((course, index) => {
                const isSelected = isCourseSelected(course.id);
                const primaryTeacher = course.teachers && course.teachers.length > 0
                  ? course.teachers[0].display_name
                  : null;

                // Determine if this course is from current semester
                const currentSemester = getCurrentSemesterInfo();
                const courseName = String(course.name || '');
                const courseCode = String(course.course_code || '');
                const termName = course.term && typeof course.term === 'object' ? String((course.term as any).name || '') : String(course.term || '');
                const courseText = `${termName} ${courseName} ${courseCode}`;
                const isCurrentSemester = courseText.includes(currentSemester.code) ||
                                         (courseText.includes(currentSemester.term) && courseText.includes(String(currentSemester.year)));

                // Check if we need to show a semester divider
                const prevCourse = index > 0 ? filteredCourses[index - 1] : null;
                const prevTermName = prevCourse?.term && typeof prevCourse.term === 'object' ? String((prevCourse.term as any).name || '') : String(prevCourse?.term || '');
                const prevText = prevCourse ? `${prevTermName} ${String(prevCourse.name || '')} ${String(prevCourse.course_code || '')}` : '';
                const prevIsCurrentSemester = prevCourse ? (
                  prevText.includes(currentSemester.code) ||
                  (prevText.includes(currentSemester.term) && prevText.includes(String(currentSemester.year)))
                ) : null;

                const showDivider = index > 0 && prevIsCurrentSemester && !isCurrentSemester;

                return (
                  <React.Fragment key={course.id}>
                    {showDivider && (
                      <div className="flex items-center gap-2 sm:gap-3 py-2 sm:py-3">
                        <div className="flex-1 h-px bg-[var(--muted)]"></div>
                        <span className="text-[10px] sm:text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider whitespace-nowrap">Previous Semesters</span>
                        <div className="flex-1 h-px bg-[var(--muted)]"></div>
                      </div>
                    )}
                    {index === 0 && isCurrentSemester && (
                      <div className="flex items-center gap-3 pb-2 sm:pb-3">
                        <span className="text-[10px] sm:text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                          {currentSemester.term} {currentSemester.year}
                        </span>
                      </div>
                    )}
                    <div className="transform transition-transform duration-200">
                      <button
                      type="button"
                      onClick={() => handleToggleCourse(course.id, isSelected)}
                      className={cn(
                        "w-full text-left p-3 sm:p-4 rounded-xl border transition-colors duration-200 flex items-start gap-2 sm:gap-3 cursor-pointer transform-gpu",
                        isSelected
                          ? "bg-[var(--glide-blue-10)] border-[var(--glide-blue)] shadow-sm"
                          : "bg-[var(--card)] border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border)]"
                      )}
                    >
                      <div className={cn(
                        "w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 transition-colors duration-200",
                        isSelected ? "bg-[#4169E1]" : "bg-[var(--muted)]"
                      )}>
                        {isSelected ? (
                          <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white stroke-2" />
                        ) : (
                          <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--text-secondary)] stroke-2" />
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-[10px] sm:text-xs font-medium text-[var(--text-secondary)] truncate">
                            {course.course_code}
                          </span>
                          {course.grade?.score !== null && course.grade?.score !== undefined && (
                            <span className="text-[10px] sm:text-xs font-medium bg-[var(--muted)] px-1.5 sm:px-2 py-0.5 rounded flex-shrink-0">
                              {Math.round(course.grade.score)}%
                            </span>
                          )}
                        </div>
                        <h4 className="font-semibold text-sm sm:text-base text-[var(--text-primary)] mt-0.5">{course.name}</h4>
                        {primaryTeacher && (
                          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 truncate">{primaryTeacher}</p>
                        )}
                      </div>
                    </button>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[var(--border)] bg-[var(--muted)]">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full px-4 sm:px-6 py-2.5 sm:py-3 bg-[#4169E1] hover:bg-[#3457C7] active:bg-[#2B4AAB] text-white rounded-xl transition-colors duration-200 font-medium text-sm sm:text-base transform-gpu"
          >
            Done
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
