'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap } from 'lucide-react';
import type { Course } from '@/types/dashboard';

interface MobileGradesListProps {
  courses: Course[];
  loading: boolean;
}

export function MobileGradesList({ courses = [], loading = false }: MobileGradesListProps) {
  const router = useRouter();

  if (loading) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
        <div className="h-5 w-40 bg-[var(--muted)] rounded mb-3 animate-pulse" />
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2 animate-pulse">
              <div className="h-4 w-32 bg-[var(--muted)] rounded" />
              <div className="h-4 w-12 bg-[var(--muted)] rounded" />
            </div>
          ))}
        </div>
        <div className="h-10 w-full bg-[var(--muted)] rounded-lg mt-3 animate-pulse" />
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">Grades at a Glance</h2>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="w-10 h-10 bg-[var(--muted)] rounded-full flex items-center justify-center mb-2">
            <GraduationCap className="w-5 h-5 text-[var(--text-secondary)]" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">No courses to display</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
      <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">Grades at a Glance</h2>

      <div className="space-y-0">
        {courses.map((course, index) => {
          const displayName = course.displayName || course.name;
          const hasGrade = course.grade !== null && course.grade !== undefined;
          const gradeText = hasGrade ? `${Math.round(course.grade!)}%` : '—';

          return (
            <div key={course.id}>
              <button
                type="button"
                onClick={() => router.push(`/courses/${course.id}`)}
                className="w-full flex items-center justify-between py-2.5 px-1 hover:bg-[var(--muted)] active:bg-[var(--muted)] rounded-lg transition-colors duration-150 cursor-pointer"
              >
                <span className="text-sm text-[var(--text-primary)] truncate pr-3 text-left flex-1">
                  {displayName}
                </span>
                <span className={`text-sm font-medium flex-shrink-0 ${
                  hasGrade ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                }`}>
                  {gradeText}
                </span>
              </button>

              {index < courses.length - 1 && (
                <div className="h-px bg-[var(--muted)] mx-1" />
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => router.push('/courses')}
        className="w-full mt-3 py-2.5 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
      >
        View All Courses
      </button>
    </div>
  );
}
