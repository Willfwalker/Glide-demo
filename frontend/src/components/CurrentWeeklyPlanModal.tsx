'use client';

import React, { useState } from 'react';
import { Calendar, Clock, CheckCircle, AlertCircle, Sparkles, RefreshCw, Edit3 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatAssignmentDueDateTime } from '../utils/dateUtils';
import type { RelatedAssignment } from '@/types/planning';

interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  dueDate?: string;
  priority: 'high' | 'medium' | 'low';
  plannedDay?: string;
  plannedDate?: string;
  estimatedHours?: number;
  relatedAssignment?: RelatedAssignment;
}

interface WeeklyPlan {
  id: string;
  summary: string;
  weeklyBreakdown: {
    week1?: string;
    week2?: string;
    week3?: string;
  };
  generatedAt: string;
  savedAt: string;
  assignmentsCount: number;
}

interface CurrentWeeklyPlanData {
  plan: WeeklyPlan;
  todos: Task[];
  tasksCount: number;
  completedCount: number;
}

interface CurrentWeeklyPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planData: CurrentWeeklyPlanData | null;
  loading: boolean;
  onRegenerate: () => void;
  onRequestModifications: (feedback: string) => void;
  onTaskToggle?: (taskId: string) => void;
  onTaskOpenAssignment?: (task: Task, event?: React.MouseEvent) => void;
}

export function CurrentWeeklyPlanModal({
  open,
  onOpenChange,
  planData,
  loading,
  onRegenerate,
  onRequestModifications,
  onTaskToggle,
  onTaskOpenAssignment
}: CurrentWeeklyPlanModalProps) {
  const [feedback, setFeedback] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const handleClose = () => {
    if (!loading && !regenerating) {
      onOpenChange(false);
      setFeedback('');
      setShowFeedback(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await onRegenerate();
    } finally {
      setRegenerating(false);
    }
  };

  const handleRequestModifications = () => {
    if (feedback.trim()) {
      onRequestModifications(feedback.trim());
      setFeedback('');
      setShowFeedback(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-green-600 bg-green-50';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[1600px] w-[90vw] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="border-b border-[var(--border)] pb-4 px-6 pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Sparkles className="h-6 w-6 text-[var(--glide-blue)]" />
              <DialogTitle className="text-2xl font-semibold text-[var(--primary-color)]">
                My Weekly Plan Details
              </DialogTitle>
            </div>
            <button
              onClick={handleClose}
              className="px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-lg transition-colors text-sm font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[var(--glide-blue)] mx-auto mb-6"></div>
                <p className="text-[var(--secondary-color)] text-lg">Loading your weekly plan...</p>
              </div>
            </div>
          ) : planData ? (
            <div className="space-y-8">
              {/* Plan Summary */}
              <div className="bg-gradient-to-r from-[var(--glide-blue-10)] to-blue-50 rounded-2xl p-6 border border-blue-100">
                <h3 className="font-bold text-[var(--primary-color)] mb-3 text-xl">Plan Overview</h3>
                <p className="text-[var(--primary-color)] mb-5 text-base leading-relaxed">{planData.plan.summary}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)]">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <Calendar className="h-5 w-5 text-[var(--glide-blue)]" />
                      </div>
                      <div>
                        <div className="text-xs text-[var(--secondary-color)] mb-1">Created</div>
                        <div className="font-semibold text-[var(--primary-color)]">{formatDate(planData.plan.savedAt)}</div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)]">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <div className="text-xs text-[var(--secondary-color)] mb-1">Progress</div>
                        <div className="font-semibold text-[var(--primary-color)]">{planData.todos.filter(todo => todo.completed).length}/{planData.todos.length} tasks</div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)]">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-orange-100 rounded-lg">
                        <AlertCircle className="h-5 w-5 text-orange-600" />
                      </div>
                      <div>
                        <div className="text-xs text-[var(--secondary-color)] mb-1">Analyzed</div>
                        <div className="font-semibold text-[var(--primary-color)]">{planData.plan.assignmentsCount} assignments</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>



              {/* Weekly Breakdown */}
              {planData.plan.weeklyBreakdown && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-[var(--primary-color)]">Weekly Breakdown</h3>
                  {Object.entries(planData.plan.weeklyBreakdown).map(([week, summary]) => (
                    <div key={week} className="border border-[var(--border)] rounded-lg p-3">
                      <h4 className="font-medium text-[var(--primary-color)] capitalize mb-1">
                        {week.replace(/(\d+)/, ' $1')}
                      </h4>
                      <p className="text-sm text-[var(--secondary-color)]">{summary}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tasks by Day */}
              <div className="space-y-4">
                <h3 className="font-semibold text-[var(--primary-color)]">Weekly Schedule ({planData.todos.length} tasks)</h3>
                <div className="max-h-80 overflow-y-auto">
                  {(() => {
                    // Group tasks by day
                    const tasksByDay = planData.todos.reduce((acc, task) => {
                      const day = task.plannedDay || 'Unscheduled';
                      if (!acc[day]) acc[day] = [];
                      acc[day].push(task);
                      return acc;
                    }, {} as Record<string, typeof planData.todos>);

                    // Define day order
                    const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Unscheduled'];

                    return dayOrder.map(day => {
                      const dayTasks = tasksByDay[day];
                      if (!dayTasks || dayTasks.length === 0) return null;

                      const completedTasks = dayTasks.filter(task => task.completed).length;
                      const totalTasks = dayTasks.length;

                      return (
                        <div key={day} className="border border-[var(--border)] rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-medium text-[var(--primary-color)]">{day}</h4>
                            <span className="text-xs text-[var(--secondary-color)]">
                              {completedTasks}/{totalTasks} completed
                            </span>
                          </div>
                          <div className="space-y-2">
                            {dayTasks.map((task) => {
                              const canOpenAssignment = Boolean(onTaskOpenAssignment && task.relatedAssignment);
                              const canToggleCompletion = Boolean(onTaskToggle);

                              return (
                                <div
                                  key={task.id}
                                  className={`border rounded-lg p-3 hover:shadow-sm transition-shadow ${
                                    task.completed ? 'bg-green-50 border-green-200' : 'bg-[var(--card)] border-[var(--border)]'
                                  } ${canOpenAssignment || canToggleCompletion ? 'cursor-pointer' : ''}`}
                                  onClick={(event) => {
                                    if (canOpenAssignment) {
                                      onTaskOpenAssignment?.(task, event);
                                      return;
                                    }

                                    if (onTaskToggle) {
                                      onTaskToggle(task.id);
                                    }
                                  }}
                                  title={canOpenAssignment ? 'Open assignment' : undefined}
                                >
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                      {onTaskToggle ? (
                                        <button
                                          onClick={(event) => {
                                            event.stopPropagation();
                                            onTaskToggle(task.id);
                                          }}
                                          className="cursor-pointer"
                                          type="button"
                                          aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                                        >
                                          <CheckCircle className={`h-4 w-4 ${task.completed ? 'text-green-600' : 'text-[var(--text-secondary)]'}`} />
                                        </button>
                                      ) : (
                                        <CheckCircle className={`h-4 w-4 ${task.completed ? 'text-green-600' : 'text-[var(--text-secondary)]'}`} />
                                      )}
                                      <h5 className={`font-medium text-sm ${task.completed ? 'text-green-800 line-through' : 'text-[var(--primary-color)]'}`}>
                                        {task.title}
                                      </h5>
                                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(task.priority)}`}>
                                        {task.priority}
                                      </span>
                                    </div>
                                    {task.description && (
                                      <p className="text-xs text-[var(--secondary-color)] mb-2">{task.description}</p>
                                    )}
                                    {task.relatedAssignment && (
                                      <p className="text-xs text-[var(--secondary-color)] mb-2">
                                        {task.relatedAssignment.course} • Due {formatAssignmentDueDateTime(task.relatedAssignment.dueDate)}
                                      </p>
                                    )}
                                    <div className="flex items-center gap-4 text-xs text-[var(--secondary-color)]">
                                      {task.estimatedHours && (
                                        <span className="flex items-center gap-1">
                                          <Clock className="h-3 w-3" />
                                          {task.estimatedHours}h
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }).filter(Boolean);
                  })()}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <AlertCircle className="h-16 w-16 mx-auto text-[var(--text-secondary)] mb-4" />
              <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">No Weekly Plan Found</h3>
              <p className="text-[var(--secondary-color)]">
                You don&apos;t have a current weekly plan. Generate one to get started!
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        {planData && !loading && (
          <div className="border-t p-6">
            {showFeedback ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                    What would you like to change about this plan?
                  </label>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="e.g., I prefer to study on weekends, move the math assignment earlier, etc."
                    className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowFeedback(false)}
                    className="px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleRequestModifications}
                    disabled={!feedback.trim()}
                    className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
                  >
                    <Edit3 className="h-4 w-4" />
                    Request Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={() => setShowFeedback(true)}
                  className="px-6 py-2 border border-[var(--border)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                  Request Changes
                </button>
                <button
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="px-6 py-2 bg-[var(--muted)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {regenerating ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[var(--primary-color)]"></div>
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Regenerate Plan
                </button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
