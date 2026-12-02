'use client';

import React, { useState, useEffect } from 'react';
import { getCurrentCoursesData } from '@/services/api';
import { ChevronDown, BookOpen, Loader2 } from 'lucide-react';

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  color?: string;
}

interface CourseSelectorProps {
  selectedCourse: string | null;
  onCourseSelect: (courseId: string | null) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  label?: string;
  showLabel?: boolean;
}

export function CourseSelector({
  selectedCourse,
  onCourseSelect,
  placeholder = "Choose a course...",
  required = false,
  disabled = false,
  className = "",
  label = "Select Course",
  showLabel = true
}: CourseSelectorProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await getCurrentCoursesData() as { courses?: Course[] };

      // Filter to only current semester courses
      if (response?.courses) {
        // Group courses by term and get the most recent term
        const coursesByTerm: Record<string, Course[]> = {};
        response.courses.forEach(course => {
          const term = course.term || 'Unknown Term';
          if (!coursesByTerm[term]) {
            coursesByTerm[term] = [];
          }
          coursesByTerm[term].push(course);
        });

        // Get the most recent term (current semester)
        const sortedTerms = Object.keys(coursesByTerm).sort((a, b) => {
          // Prioritize 2025 Fall as current semester
          if (a.includes('2025') && a.includes('Fall')) return -1;
          if (b.includes('2025') && b.includes('Fall')) return 1;
          if (a.includes('2025') && a.includes('Spring')) return -1;
          if (b.includes('2025') && b.includes('Spring')) return 1;
          return b.localeCompare(a);
        });

        const currentSemesterCourses = sortedTerms.length > 0 ? coursesByTerm[sortedTerms[0]] : [];
        setCourses(currentSemesterCourses);
      } else {
        setCourses([]);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setError('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const selectedCourseData = courses.find(course => course.id === selectedCourse);

  if (loading) {
    return (
      <div className={`space-y-2 ${className}`}>
        {showLabel && (
          <label className="block text-sm font-medium text-[var(--text-primary)]">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
        )}
        <div className="flex items-center justify-center py-3 px-4 border border-[var(--border)] rounded-lg bg-[var(--muted)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--glide-blue)] mr-2" />
          <span className="text-sm text-[var(--text-secondary)]">Loading courses...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`space-y-2 ${className}`}>
        {showLabel && (
          <label className="block text-sm font-medium text-[var(--text-primary)]">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
        )}
        <div className="py-3 px-4 border border-red-300 rounded-lg bg-red-50">
          <span className="text-sm text-red-600">{error}</span>
          <button
            onClick={loadCourses}
            className="ml-2 text-sm text-red-700 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {showLabel && (
        <label className="block text-sm font-medium text-[var(--text-primary)]">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          value={selectedCourse || ''}
          onChange={(e) => onCourseSelect(e.target.value || null)}
          disabled={disabled || courses.length === 0}
          className={`
            w-full px-3 py-2 pr-10 border border-[var(--border)] rounded-lg 
            focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent
            disabled:opacity-50 disabled:cursor-not-allowed
            appearance-none bg-white
            ${selectedCourse ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}
          `}
        >
          <option value="">{placeholder}</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code} - {course.name}
            </option>
          ))}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
        </div>
      </div>
      
      {/* Selected Course Display */}
      {selectedCourseData && (
        <div className="flex items-center p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div 
            className="w-3 h-3 rounded-full mr-3"
            style={{ backgroundColor: selectedCourseData.color || '#3b82f6' }}
          />
          <BookOpen className="w-4 h-4 text-blue-600 mr-2" />
          <div className="flex-1">
            <div className="text-sm font-medium text-blue-900">
              {selectedCourseData.code}
            </div>
            <div className="text-xs text-blue-700">
              {selectedCourseData.name}
            </div>
          </div>
          <div className="text-xs text-blue-600">
            {selectedCourseData.term}
          </div>
        </div>
      )}
      
      {courses.length === 0 && !loading && (
        <div className="text-center py-4 text-[var(--text-secondary)]">
          <BookOpen className="w-8 h-8 mx-auto text-[var(--text-tertiary)] mb-2" />
          <p className="text-sm">No courses found</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Make sure you have enrolled courses in your account
          </p>
        </div>
      )}
    </div>
  );
}

// Compact version for use in modals or tight spaces
export function CompactCourseSelector({
  selectedCourse,
  onCourseSelect,
  placeholder = "Choose course...",
  disabled = false,
  className = ""
}: Omit<CourseSelectorProps, 'showLabel' | 'label'>) {
  return (
    <CourseSelector
      selectedCourse={selectedCourse}
      onCourseSelect={onCourseSelect}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
      showLabel={false}
    />
  );
}

// Hook for course data
export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError(null);
      const coursesData = await getCurrentCoursesData();
      setCourses(coursesData as Course[]);
    } catch (error) {
      console.error('Error loading courses:', error);
      setError('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const getCourseById = (courseId: string) => {
    return courses.find(course => course.id === courseId);
  };

  const refetch = () => {
    loadCourses();
  };

  return {
    courses,
    loading,
    error,
    getCourseById,
    refetch
  };
}
