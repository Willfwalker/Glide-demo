'use client';

import React, { useState, useEffect } from 'react';
import { scheduleStatusService } from '@/services/scheduleStatusService';

interface ScheduleStatus {
  status: string;
  color: string;
  message: string;
  hasWeeklyPlan: boolean;
  hoverMessage?: string;
  completedTasks?: number;
  totalTasks?: number;
  upcomingDeadlines?: number;
  dueThisWeek?: number;
  overdue?: number;
  progressPercentage?: number;
}

export function ScheduleStatusBubble() {
  const [status, setStatus] = useState<ScheduleStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    loadScheduleStatus();
  }, []);

  const loadScheduleStatus = async () => {
    try {
      setLoading(true);
      const statusData = await scheduleStatusService.getScheduleStatus();
      setStatus(statusData as ScheduleStatus);
    } catch (error) {
      console.error('Error loading schedule status:', error);
      // Set default status on error
      setStatus({
        status: 'unknown',
        color: 'gray',
        message: 'Unable to determine status',
        hasWeeklyPlan: false
      });
    } finally {
      setLoading(false);
    }
  };

  const getColorClasses = (color: string) => {
    switch (color) {
      case 'green':
        return 'bg-green-500 hover:bg-green-600';
      case 'yellow':
        return 'bg-yellow-500 hover:bg-yellow-600';
      case 'red':
        return 'bg-red-500 hover:bg-red-600';
      default:
        return 'bg-gray-400 hover:bg-gray-500';
    }
  };

  const getStatusText = () => {
    if (!status) return '';

    if (status.hasWeeklyPlan) {
      // When user has a weekly plan, show today-focused progress messages
      if (status.totalTasks === 0) {
        return status.overdue && status.overdue > 0 ? "Free day, some overdue" : "Free day!";
      } else if (status.progressPercentage !== undefined) {
        if (status.progressPercentage === 100) {
          return "You're done today!";
        } else if (status.progressPercentage >= 70) {
          return "Almost there";
        } else if (status.progressPercentage >= 50) {
          return "Making progress";
        } else if (status.progressPercentage >= 30) {
          return "Keep going";
        } else {
          return "Lots of work today";
        }
      } else {
        // Fallback to status-based messages
        switch (status.status) {
          case 'on_track':
            return "You're on track";
          case 'moderate':
            return "Good progress";
          case 'behind':
            return "Behind schedule";
          default:
            return "Check your plan";
        }
      }
    } else {
      // When no weekly plan exists, show assignment-based messages
      switch (status.status) {
        case 'light_load':
          return "Looking good";
        case 'moderate_load':
          return "Moderate workload";
        case 'heavy_load':
          return "Heavy workload";
        default:
          return "Plan recommended";
      }
    }
  };

  const getTooltipContent = () => {
    if (!status) return '';

    if (!status.hasWeeklyPlan && status.hoverMessage) {
      return status.hoverMessage;
    }

    let content = status.message;

    if (status.hasWeeklyPlan && status.totalTasks !== undefined) {
      content += `\n\nToday's Progress: ${status.completedTasks}/${status.totalTasks} tasks completed`;
      if (status.progressPercentage !== undefined) {
        content += ` (${status.progressPercentage}%)`;
      }
      if (status.overdue && status.overdue > 0) {
        content += `\n${status.overdue} overdue task${status.overdue > 1 ? 's' : ''} from previous days`;
      }
      if (status.totalTasks === 0) {
        content += '\n\nNo tasks planned for today - enjoy your free time!';
      }
    } else if (!status.hasWeeklyPlan) {
      if (status.dueThisWeek !== undefined) {
        content += `\n\n${status.dueThisWeek} assignment${status.dueThisWeek !== 1 ? 's' : ''} due this week`;
      }
      if (status.overdue && status.overdue > 0) {
        content += `\n${status.overdue} overdue assignment${status.overdue > 1 ? 's' : ''}`;
      }
    }

    return content;
  };

  if (loading) {
    return (
      <div className="flex items-center space-x-2">
        <div className="w-3 h-3 rounded-full bg-gray-300 animate-pulse"></div>
        <div className="w-16 h-4 bg-[var(--muted)] rounded animate-pulse"></div>
      </div>
    );
  }

  if (!status) {
    return null;
  }

  return (
    <div className="relative flex items-center space-x-2">
      <div
        className={`w-3 h-3 rounded-full transition-colors cursor-help ${getColorClasses(status.color)}`}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        aria-label={status.message}
      />

      <span className="text-sm text-[var(--text-secondary)] font-medium">
        {getStatusText()}
      </span>

      {showTooltip && (
        <div className="absolute top-full right-0 mt-2 w-64 p-3 bg-gray-900 text-white text-sm rounded-lg shadow-lg z-50 whitespace-pre-line">
          <div className="absolute -top-1 right-3 w-2 h-2 bg-gray-900 transform rotate-45"></div>
          {getTooltipContent()}
        </div>
      )}
    </div>
  );
}
