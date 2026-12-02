'use client';

import React from 'react';
import { darkenColor, isLightColor } from '@/lib/utils';
import {
  COURSE_COLOR_LIGHT_HEX,
  getCourseColorBorderVar,
  getCourseColorName,
  getCourseColorTextVar
} from '@/lib/courseColors';

export interface CourseHeaderProps {
  title: string;
  subtitle?: string;
  customColor?: string;
  grade?: number | null;
  gradeText?: string; // Optional explicit grade text (e.g., "4/6")
  actionButton?: {
    label: string;
    onClick: () => void;
  };
  refreshButton?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
  };
  iconButton?: {
    icon: React.ReactNode;
    onClick: () => void;
    ariaLabel: string;
  };
  className?: string;
  isSubmitted?: boolean;
  statusText?: string;
}

const getLightTextColor = (bgColor: string): string => {
  if (!bgColor) return '#2a2a2a';

  const colorName = getCourseColorName(bgColor);
  if (colorName) {
    const hexColor = COURSE_COLOR_LIGHT_HEX[colorName];
    if (isLightColor(hexColor)) {
      return darkenColor(hexColor, 60);
    }
    return 'white';
  }

  if (bgColor.startsWith('var(--')) {
    return '#2a2a2a';
  }

  if (bgColor.startsWith('#')) {
    if (isLightColor(bgColor)) {
      return darkenColor(bgColor, 60);
    } else {
      return 'white';
    }
  }

  return '#2a2a2a';
};

export function CourseHeader({
  title,
  subtitle,
  customColor = '#7B68EE',
  grade,
  gradeText,
  actionButton,
  refreshButton,
  iconButton,
  className = '',
  isSubmitted
}: CourseHeaderProps) {
  const colorName = getCourseColorName(customColor);
  const lightTextColor = getLightTextColor(customColor);
  const accentBorder = colorName
    ? getCourseColorBorderVar(colorName)
    : customColor.startsWith('#')
      ? customColor
      : 'var(--glide-blue)';
  const accentText = colorName
    ? getCourseColorTextVar(colorName)
    : customColor.startsWith('#')
      ? (isLightColor(customColor) ? customColor : '#ffffff')
      : 'var(--text-primary)';

  const showStatus = (grade !== null && grade !== undefined) || gradeText !== undefined || isSubmitted !== undefined;

  // Determine what to display for the grade
  let renderedGrade = '';
  if (grade !== null && grade !== undefined) {
    // If percentage is provided, show only the percentage (points are shown in subtitle)
    renderedGrade = `${Math.round(grade)}%`;
  } else if (gradeText !== undefined && gradeText !== '') {
    // If only explicit grade text is provided without percentage
    renderedGrade = gradeText;
  } else if (isSubmitted) {
    renderedGrade = 'Submitted';
  } else {
    renderedGrade = 'Not Submitted';
  }

  return (
    <div
      className={`course-header-container rounded-t-lg px-4 sm:px-6 py-4 sm:py-8 flex flex-col sm:flex-row justify-between items-start sm:items-start relative ${className}`}
      style={{
        '--course-header-bg-light': customColor,
        '--course-header-text-light': lightTextColor,
        '--course-header-accent': accentBorder,
        '--course-header-text-dark': accentText
      } as React.CSSProperties}
    >
      {/* Background overlay - all screen sizes */}
      <div
        className="course-header-overlay absolute inset-0 rounded-t-lg"
      />

      <div className="flex-1 min-w-0 relative z-10">
        <h1
          className="text-lg sm:text-3xl font-semibold sm:font-bold mb-1 sm:mb-3 ml-0 sm:ml-10 mt-6 sm:mt-8 pb-1 leading-tight pr-36 sm:pr-0"
          style={{
            color: 'inherit'
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className="text-sm sm:text-base mb-2 sm:mb-1 ml-0 sm:ml-10 pb-1 leading-relaxed opacity-80"
            style={{
              color: 'inherit'
            }}
          >
            {subtitle}
          </p>
        )}

        {/* Buttons row */}
        <div className="flex flex-row items-center justify-start gap-2 sm:gap-3 ml-0 sm:ml-10">
          <div className="flex flex-row gap-2 sm:gap-3">
            {actionButton && (
              <button
                type="button"
                className="bg-[var(--white-grey)] hover:bg-[var(--nav-hover)] text-[var(--text-primary)] sm:bg-[var(--card)]/90 sm:hover:bg-[var(--card)] w-8 h-8 sm:w-auto sm:h-auto sm:px-3.5 sm:py-1.5 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-50 shadow-sm border border-[var(--border)] sm:border-white/20 touch-manipulation flex items-center justify-center mobile-icon-button cursor-pointer"
                onClick={actionButton.onClick}
              >
                {/* Mobile: Icon only, Desktop: Icon + Text */}
                <svg className="w-4 h-4 sm:w-5 sm:h-5 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="hidden sm:inline">{actionButton.label}</span>
              </button>
            )}
            {refreshButton && (
              <button
                type="button"
                className="course-action-primary bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] sm:bg-[var(--glide-blue)] sm:hover:bg-[var(--glide-blue)]/90 text-white w-8 h-8 sm:w-auto sm:h-auto sm:px-3.5 sm:py-1.5 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-50 shadow-sm flex items-center justify-center gap-0 sm:gap-1.5 touch-manipulation mobile-icon-button cursor-pointer"
                onClick={refreshButton.onClick}
                disabled={refreshButton.disabled}
              >
                {/* Mobile: Icon only, Desktop: Icon + Text */}
                <div className="sm:hidden">
                  {refreshButton.icon}
                </div>
                <div className="hidden sm:flex items-center gap-1.5">
                  {refreshButton.icon}
                  {refreshButton.label}
                </div>
              </button>
            )}
            {iconButton && (
              <button
                type="button"
                className="bg-[var(--white-grey)] hover:bg-[var(--nav-hover)] text-[var(--text-primary)] sm:bg-[var(--card)]/90 sm:hover:bg-[var(--card)] w-8 h-8 sm:w-8 sm:h-8 sm:px-1.5 sm:py-1.5 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-50 shadow-sm border border-[var(--border)] sm:border-white/20 touch-manipulation flex items-center justify-center mobile-icon-button cursor-pointer"
                onClick={iconButton.onClick}
                aria-label={iconButton.ariaLabel}
                title={iconButton.ariaLabel}
              >
                {iconButton.icon}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grade in top right corner - all screen sizes */}
      {showStatus && (
        <div className="absolute top-10 sm:top-8 right-4 sm:right-7 z-10">
          <div
            className="course-header-grade bg-[var(--muted)] text-base sm:text-2xl font-bold px-3 py-1 sm:px-4 sm:py-2 rounded-full"
          >
            {renderedGrade}
          </div>
        </div>
      )}
    </div>
  );
}
