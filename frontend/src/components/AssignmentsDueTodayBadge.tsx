'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAssignmentsDueToday } from '@/hooks/useAssignmentsDueToday';

interface AssignmentsDueTodayBadgeProps {
  className?: string;
}

export function AssignmentsDueTodayBadge({ className = '' }: AssignmentsDueTodayBadgeProps) {
  const { count, loading, error } = useAssignmentsDueToday();
  const router = useRouter();

  const handleClick = () => {
    router.push('/assignments');
  };

  try {

    // Debug logging

    // Show loading state
    if (loading) {
      return (
        <div className={`inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] ${className}`}>
          <div className="w-2 h-2 bg-current rounded-full"></div>
          <span>Loading assignments...</span>
        </div>
      );
    }

    // Show error state
    if (error) {
      return (
        <div className={`inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] ${className}`}>
          <div className="w-2 h-2 bg-current rounded-full"></div>
          <span>Unable to load assignments</span>
        </div>
      );
    }

    // Determine color based on count
    const getColorClasses = (count: number): string => {
      if (count === 0) {
        return 'text-green-600'; // Green for no assignments due
      } else if (count <= 2) {
        return 'text-green-600';
      } else if (count === 3) {
        return 'text-orange-600';
      } else {
        return 'text-red-600';
      }
    };

    const colorClasses = getColorClasses(count);

    // Handle different count scenarios
    let displayText: string;
    if (count === 0) {
      displayText = 'No assignments due today';
    } else if (count === 1) {
      displayText = '1 assignment due today';
    } else {
      displayText = `${count} assignments due today`;
    }

    return (
      <button
        onClick={handleClick}
        className={`inline-flex items-center gap-2 text-sm ${colorClasses} ${className} hover:opacity-70 transition-opacity cursor-pointer`}
        aria-label={`${displayText}. Click to view assignments page.`}
      >
        {/* Colored dot indicator */}
        <div className="w-2 h-2 bg-current rounded-full"></div>
        <span>{displayText}</span>
      </button>
    );
  } catch (err) {
    console.error('[AssignmentsDueTodayBadge] Error:', err);
    // Fallback display
    return (
      <div className={`inline-flex items-center gap-2 text-sm text-green-600 ${className}`}>
        <div className="w-2 h-2 bg-current rounded-full"></div>
        <span>No assignments due today</span>
      </div>
    );
  }
}


