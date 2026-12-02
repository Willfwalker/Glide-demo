'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Clock, CheckCircle, Circle, Calendar, BookOpen, Check } from 'lucide-react';
import { formatAssignmentDueDateTime } from '../utils/dateUtils';
import type { RelatedAssignment } from '@/types/planning';

interface PlanTask {
  id: string;
  title: string;
  description?: string;
  day: string;
  date: string;
  estimatedHours: number;
  priority: 'high' | 'medium' | 'low';
  type: 'homework' | 'study' | 'review' | 'project' | 'custom';
  relatedAssignment?: RelatedAssignment;
  isCustom?: boolean;
  completed?: boolean;
}

interface WeeklyCalendarProps {
  tasks: PlanTask[];
  onDayClick?: (day: string, dayTasks: PlanTask[]) => void;
  onTaskComplete?: (taskId: string) => void;
  onTaskClick?: (task: PlanTask, event?: React.MouseEvent) => void;
  getTaskHref?: (task: PlanTask) => string | null;
  completingTasks?: Set<string>;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'high': return 'text-red-600 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
    case 'medium': return 'text-orange-600 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
    case 'low': return 'text-green-600 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
    default: return 'text-[var(--text-secondary)] bg-[var(--white-grey)] border-[var(--border)]';
  }
};

const getPriorityLabel = (priority: string) => {
  switch (priority) {
    case 'high': return 'High';
    case 'medium': return 'Med';
    case 'low': return 'Low';
    default: return 'Med';
  }
};

export default function WeeklyCalendar({
  tasks,
  onDayClick,
  onTaskComplete,
  onTaskClick,
  getTaskHref,
  completingTasks = new Set()
}: WeeklyCalendarProps) {
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  // Group tasks by day
  const tasksByDay = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = tasks.filter(task => task.day === day);
    return acc;
  }, {} as Record<string, PlanTask[]>);

  const toggleDayExpansion = (day: string) => {
    const newExpanded = new Set(expandedDays);
    if (newExpanded.has(day)) {
      newExpanded.delete(day);
    } else {
      newExpanded.add(day);
    }
    setExpandedDays(newExpanded);
    
    // Call onDayClick if provided
    if (onDayClick) {
      onDayClick(day, tasksByDay[day] || []);
    }
  };

  const handleTaskComplete = (taskId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (onTaskComplete && !completingTasks.has(taskId)) {
      onTaskComplete(taskId);
    }
  };

  const handleTaskClick = (task: PlanTask, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!onTaskClick || !task.relatedAssignment) return;
    onTaskClick(task, event);
  };

  return (
    <div className="space-y-3">
      {DAYS_OF_WEEK.map((day) => {
        const dayTasks = tasksByDay[day] || [];
        const totalHours = dayTasks.reduce((sum, task) => sum + task.estimatedHours, 0);
        const completedTasks = dayTasks.filter(task => task.completed).length;
        const incompleteTasks = dayTasks.filter(task => !task.completed);
        const allTasksCompleted = dayTasks.length > 0 && completedTasks === dayTasks.length;
        const isExpanded = expandedDays.has(day);
        const hasTasksToShow = dayTasks.length > 0;

        return (
          <div
            key={day}
            className={`border border-[var(--border)] rounded-lg bg-[var(--card)] transition-all duration-200 ${
              hasTasksToShow ? 'hover:shadow-sm cursor-pointer' : 'opacity-60'
            }`}
          >
            {/* Day Header */}
            <div
              className="p-4 flex items-center justify-between"
              onClick={() => hasTasksToShow && toggleDayExpansion(day)}
            >
              <div className="flex items-center gap-3">
                {hasTasksToShow ? (
                  isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-[var(--text-tertiary)]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-[var(--text-tertiary)]" />
                  )
                ) : (
                  <div className="w-4 h-4" />
                )}
                <div>
                  <h4 className="font-medium text-[var(--text-primary)]">{day}</h4>
                  {hasTasksToShow && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {totalHours}h total
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {completedTasks}/{dayTasks.length} completed
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              {hasTasksToShow && (
                <div className="flex items-center gap-2">
                  {allTasksCompleted ? (
                    /* Show green checkmark when all tasks are completed */
                    <div className="flex items-center gap-1" title="All tasks completed">
                      <Check className="w-4 h-4 text-green-500" />
                    </div>
                  ) : (
                    /* Show dots only for incomplete tasks by priority */
                    <div className="flex items-center gap-1">
                      {incompleteTasks.some(t => t.priority === 'high') && (
                        <div className="w-2 h-2 bg-red-500 rounded-full" title="High priority tasks remaining" />
                      )}
                      {incompleteTasks.some(t => t.priority === 'medium') && (
                        <div className="w-2 h-2 bg-orange-500 rounded-full" title="Medium priority tasks remaining" />
                      )}
                      {incompleteTasks.some(t => t.priority === 'low') && (
                        <div className="w-2 h-2 bg-green-500 rounded-full" title="Low priority tasks remaining" />
                      )}
                    </div>
                  )}
                  <span className="text-sm font-medium text-[var(--text-secondary)]">
                    {allTasksCompleted ? 'Complete' : dayTasks.length}
                  </span>
                </div>
              )}
            </div>

            {/* Expanded Task Details */}
            {isExpanded && hasTasksToShow && (
              <div className="border-t border-[var(--border)] p-4 pt-3 space-y-3 animate-in slide-in-from-top-2 duration-200">
                {dayTasks.map((task) => {
                  const isCompleting = completingTasks.has(task.id);
                  const isCompleted = task.completed;
                  const canOpenAssignment = Boolean(onTaskClick && task.relatedAssignment);
                  const taskHref = getTaskHref?.(task);

                  const cardClassName = `border rounded-lg p-3 transition-all duration-200 ${
                    isCompleted
                      ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 opacity-75'
                      : isCompleting
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 opacity-75'
                        : 'bg-[var(--card)] border-[var(--border)] hover:shadow-sm'
                  } ${canOpenAssignment ? 'cursor-pointer' : ''}`;

                  const cardContent = (
                      <div className="flex items-start gap-3">
                        {/* Completion checkbox */}
                        <button
                          onClick={(e) => handleTaskComplete(task.id, e)}
                          className="mt-0.5 flex-shrink-0 cursor-pointer"
                          disabled={isCompleting}
                          type="button"
                        >
                          {isCompleting ? (
                            <CheckCircle className="h-5 w-5 text-blue-500 animate-pulse" />
                          ) : isCompleted ? (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          ) : (
                            <Circle className="h-5 w-5 text-[var(--text-tertiary)] hover:text-[var(--glide-blue)] transition-colors" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0">
                          {/* Task title and priority */}
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h5 className={`font-medium text-sm ${
                              isCompleted || isCompleting
                                ? 'line-through text-[var(--text-secondary)]'
                                : 'text-[var(--text-primary)]'
                            }`}>
                              {task.title}
                            </h5>
                            <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getPriorityColor(task.priority)}`}>
                              {getPriorityLabel(task.priority)}
                            </span>
                          </div>

                          {/* Task details */}
                          <div className="space-y-2">
                            {task.relatedAssignment && (
                              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                <BookOpen className="h-3 w-3" />
                                <span>{task.relatedAssignment.course}</span>
                                <span>•</span>
                                <span>Due: {formatAssignmentDueDateTime(task.relatedAssignment.dueDate)}</span>
                              </div>
                            )}

                            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                              <div className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                <span>{task.estimatedHours}h estimated</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                <span>{task.type}</span>
                              </div>
                            </div>

                            {task.description && (
                              <p className="text-xs text-[var(--text-secondary)] mt-1">
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                  );

                  // Use <a> tag if we have an href for native browser "Open in new tab" support
                  if (taskHref && canOpenAssignment) {
                    return (
                      <a
                        key={task.id}
                        href={taskHref}
                        className={`${cardClassName} block no-underline text-inherit`}
                        onClick={(event) => {
                          // For left-click, use the async handler (for fuzzy matching fallback)
                          if (event.button === 0 && !event.ctrlKey && !event.metaKey) {
                            event.preventDefault();
                            handleTaskClick(task, event);
                          }
                          // Middle-click and Ctrl/Cmd+click will use the href naturally
                        }}
                        title="Open assignment"
                      >
                        {cardContent}
                      </a>
                    );
                  }

                  return (
                    <div
                      key={task.id}
                      className={cardClassName}
                      onClick={(event) => {
                        if (canOpenAssignment) {
                          handleTaskClick(task, event);
                        }
                      }}
                      title={canOpenAssignment ? 'Open assignment' : undefined}
                    >
                      {cardContent}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Empty state for days with no tasks */}
            {!hasTasksToShow && (
              <div className="px-4 pb-4">
                <p className="text-xs text-[var(--text-secondary)] italic">No tasks scheduled</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
