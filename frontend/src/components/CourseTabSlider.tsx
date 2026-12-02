'use client';

import React from 'react';
import { getCourseColorBorderVar, getCourseColorName } from '@/lib/courseColors';

interface Tab {
  id: string;
  label: string;
}

interface CourseTabSliderProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  customColor?: string;
}

export function CourseTabSlider({
  tabs,
  activeTab,
  onTabChange,
  customColor = '#7B68EE'
}: CourseTabSliderProps) {
  const colorName = getCourseColorName(customColor);
  const accentColor = colorName
    ? getCourseColorBorderVar(colorName)
    : customColor.startsWith('#')
      ? customColor
      : 'var(--glide-blue)';

  return (
    <div className="px-0 sm:px-4 md:px-6 pt-0 sm:pt-6 pb-0 sm:pb-4">
      {/* Mobile: Minimal tab pills */}
      <div className="sm:hidden sticky top-0 z-20 bg-[var(--card)] border-b border-[var(--border)] px-4 py-2 shadow-sm">
        <div className="flex overflow-x-auto scrollbar-hide gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`course-tab-button px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap flex-shrink-0 transition-all duration-200 ${
                activeTab === tab.id
                  ? 'course-tab-button-active bg-[var(--glide-blue)] text-white'
                  : 'text-[var(--text-secondary)] active:text-[var(--glide-blue)]'
              }`}
              style={{
                '--course-tab-accent': accentColor
              } as React.CSSProperties}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop: Centered pill-style slider */}
      <div className="hidden sm:flex justify-center">
        <div
          className="course-tab-slider-inner rounded-full p-1.5 inline-flex border-2 overflow-x-auto scrollbar-hide"
          style={{
            '--course-tab-bg-light': customColor,
            '--course-tab-border-light': customColor,
            '--course-tab-accent': accentColor,
            maxWidth: tabs.length > 4 ? '1000px' : '800px',
            width: 'auto',
            minWidth: 'fit-content'
          } as React.CSSProperties}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`course-tab-button py-2.5 ${tabs.length > 4 ? 'px-6' : 'px-8'} rounded-full font-medium text-sm transition-all duration-200 cursor-pointer whitespace-nowrap flex-shrink-0 touch-manipulation ${
                activeTab === tab.id
                  ? 'course-tab-button-active bg-[var(--muted)] shadow-sm text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
