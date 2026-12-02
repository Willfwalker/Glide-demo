'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, Clock, CheckCircle, AlertCircle, Sparkles, CalendarPlus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { weeklyPlanService } from '../services/weeklyPlanService';
import { useAuth } from '../context/AuthContext';
import { formatAssignmentDueDateTime } from '../utils/dateUtils';
import type { RelatedAssignment } from '@/types/planning';

interface Task {
  id: string;
  title: string;
  day: string;
  date: string;
  estimatedHours: number;
  priority: 'high' | 'medium' | 'low';
  type: string;
  relatedAssignment?: RelatedAssignment;
}

interface WeeklyPlan {
  summary: string;
  tasks: Task[];
  weeklyBreakdown: {
    week1?: string;
    week2?: string;
    week3?: string;
  };
  generatedAt: string;
  assignmentsCount: number;
}

interface CustomPrompt {
  id: string;
  type: 'schedule' | 'preference' | 'constraint';
  title: string;
  description: string;
  days?: string[];
  priority: 'high' | 'medium' | 'low';
}

interface WeeklyPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPlanGenerated?: (plan: WeeklyPlan) => void;
  customPrompts?: CustomPrompt[];
}

export function WeeklyPlanModal({
  open,
  onOpenChange,
  onPlanGenerated,
  customPrompts = []
}: WeeklyPlanModalProps) {
  const { user } = useAuth() as { user: { uid: string } | null };
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [addingToCalendar, setAddingToCalendar] = useState(false);
  const [calendarSuccess, setCalendarSuccess] = useState<string | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('Getting started...');

  // Planning window preferences
  const getTodayDayName = () => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[new Date().getDay()];
  };
  const [startDay, setStartDay] = useState(getTodayDayName());
  const [endDay, setEndDay] = useState('Saturday');
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Generate plan when modal opens (only once per modal session)
  useEffect(() => {
    if (open && !plan && !loading && !hasGenerated) {
      setHasGenerated(true);
      generatePlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plan, loading, hasGenerated]);

  const generatePlan = async () => {
    try {
      setLoading(true);
      setError(null);
      setCalendarSuccess(null);
      setLoadingProgress(0);
      setLoadingMessage('Getting started...');

      // More realistic progress updates that reflect actual processing time
      const progressSteps = [
        { progress: 5, message: 'Analyzing your assignments...', delay: 500 },
        { progress: 15, message: 'Creating your personalized study plan...', delay: 800 },
        { progress: 25, message: 'AI is processing your schedule...', delay: 1000 },
        { progress: 40, message: 'Generating task recommendations...', delay: 1200 },
        { progress: 55, message: 'Optimizing daily workload distribution...', delay: 1500 },
        { progress: 70, message: 'Balancing weekly priorities...', delay: 1800 },
        { progress: 85, message: 'Finalizing your study plan...', delay: 1000 },
        { progress: 95, message: 'Almost ready...', delay: 500 }
      ];

      let currentStep = 0;

      const scheduleNextStep = () => {
        if (currentStep < progressSteps.length) {
          const step = progressSteps[currentStep];
          setTimeout(() => {
            setLoadingProgress(step.progress);
            setLoadingMessage(step.message);
            currentStep++;
            scheduleNextStep();
          }, step.delay);
          totalDelay += step.delay;
        }
      };

      scheduleNextStep();

      const result = await weeklyPlanService.generateWeeklyPlan(customPrompts, { startDay, endDay });

      // Final progress update
      setLoadingProgress(100);
      setLoadingMessage('Plan generated successfully!');


      const planData = (result as any).data?.plan || (result as any).plan;
      setPlan(planData);
    } catch (err) {
      console.error('[WeeklyPlanModal] Error generating weekly plan:', err);
      console.error('[WeeklyPlanModal] Error type:', typeof err);
      console.error('[WeeklyPlanModal] Error details:', {
        message: err instanceof Error ? err.message : String(err),
        name: err instanceof Error ? err.name : 'Unknown',
        stack: err instanceof Error ? err.stack : undefined
      });

      // Check if the error is about no assignments
      let errorMessage = 'Failed to generate weekly plan';
      if (err instanceof Error) {
        const errorMsg = err.message;

        // Check for "no assignments" error
        if (errorMsg.includes('No upcoming assignments found') || errorMsg.includes('no upcoming assignments')) {
          errorMessage = 'NO_ASSIGNMENTS'; // Special flag for no assignments
        } else {
          errorMessage = errorMsg;
          // If the error message is too generic, add more context
          if (errorMessage === 'Failed to generate weekly plan' || errorMessage.includes('Failed to generate weekly plan:')) {
            errorMessage += '. Please check your internet connection and try again. If the problem persists, contact support.';
          }
        }
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
      setLoadingProgress(0);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onOpenChange(false);
      setPlan(null);
      setError(null);
      setFeedback('');
      setShowFeedback(false);
      setHasGenerated(false); // Reset flag for next time modal opens
      setCalendarSuccess(null);
      setAddingToCalendar(false);
    }
  };

  const handleApprove = async () => {
    if (!plan) return;

    try {
      setLoading(true);
      await weeklyPlanService.saveWeeklyPlan(plan);
      onPlanGenerated?.(plan);
      handleClose();
    } catch (err) {
      console.error('Error saving weekly plan:', err);
      setError('Failed to save weekly plan');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestModifications = async () => {
    if (!feedback.trim() || !plan) return;

    try {
      setLoading(true);
      setError(null);

      // For now, just regenerate the plan
      // In a full implementation, you'd send the feedback to modify the existing plan
      await generatePlan();
      setFeedback('');
      setShowFeedback(false);
    } catch (err) {
      console.error('Error requesting modifications:', err);
      setError('Failed to modify plan');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCalendar = async () => {
    if (!plan || !user?.uid) return;

    try {
      setAddingToCalendar(true);
      setError(null);
      setCalendarSuccess(null);

      const result = await weeklyPlanService.addPlanToCalendar(plan, user.uid) as any;

      if (result.success) {
        setCalendarSuccess(`Successfully added ${result.successCount} tasks to your calendar!`);
        if (result.errorCount > 0) {
          console.warn(`${result.errorCount} tasks failed to be added to calendar:`, result.errors);
        }
      } else {
        throw new Error('Failed to add plan to calendar');
      }
    } catch (err) {
      console.error('Error adding plan to calendar:', err);
      setError(err instanceof Error ? err.message : 'Failed to add plan to calendar');
    } finally {
      setAddingToCalendar(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
      case 'medium': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
      case 'low': return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  const groupTasksByDay = (tasks: Task[]) => {
    const grouped: { [key: string]: Task[] } = {};
    tasks.forEach(task => {
      if (!grouped[task.day]) {
        grouped[task.day] = [];
      }
      grouped[task.day].push(task);
    });
    return grouped;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Sparkles className="h-6 w-6 text-[var(--glide-blue)]" />
            <DialogTitle className="text-xl font-semibold text-[var(--primary-color)]">
              AI Weekly Study Plan
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Planning Window Settings */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-[var(--muted)] border-b border-gray-200 dark:border-[var(--border)]">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">
                Plan from
              </label>
              <select
                value={startDay}
                onChange={(e) => setStartDay(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-[var(--input)] border border-gray-300 dark:border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-[var(--glide-blue)] text-gray-900 dark:text-[var(--text-primary)]"
              >
                {weekdays.map((day) => (
                  <option key={day} value={day}>{day}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">
                Plan through
              </label>
              <select
                value={endDay}
                onChange={(e) => setEndDay(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-[var(--input)] border border-gray-300 dark:border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-[var(--glide-blue)] text-gray-900 dark:text-[var(--text-primary)]"
              >
                {weekdays.map((day) => (
                  <option key={day} value={day}>{day}</option>
                ))}
              </select>
            </div>
            <div className="pt-6">
              <button
                onClick={() => { setPlan(null); setHasGenerated(false); generatePlan(); }}
                disabled={loading}
                className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
              >
                Update Plan
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center max-w-md w-full">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--glide-blue)] mx-auto mb-6"></div>

                {/* Progress Bar */}
                <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-4">
                  <div
                    className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${loadingProgress}%` }}
                  ></div>
                </div>

                {/* Progress Message */}
                <p className="text-[var(--secondary-color)] mb-2">{loadingMessage}</p>
                <p className="text-sm text-[var(--secondary-color)] opacity-75">{loadingProgress}% complete</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center max-w-md">
                {error === 'NO_ASSIGNMENTS' ? (
                  <>
                    <Calendar className="h-16 w-16 text-[var(--text-secondary)] mx-auto mb-4 opacity-50" />
                    <h3 className="text-xl font-medium text-[var(--primary-color)] mb-3">No Assignments Found</h3>
                    <p className="text-[var(--secondary-color)] mb-2">
                      You do not have any upcoming assignments in Canvas to plan around.
                    </p>
                    <p className="text-sm text-[var(--secondary-color)] opacity-75 mb-6">
                      The weekly planner needs assignments from your courses to create a study schedule.
                      Try syncing your Canvas account or check back after your instructors post new assignments.
                    </p>
                    <button
                      onClick={handleClose}
                      className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors"
                    >
                      Got it
                    </button>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">Failed to Generate Plan</h3>
                    <p className="text-[var(--secondary-color)] mb-4">{error}</p>
                    <button
                      onClick={generatePlan}
                      className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors"
                    >
                      Try Again
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : plan ? (
            <div className="space-y-6">
              {/* Plan Summary */}
              <div className="bg-[var(--glide-blue-10)] rounded-lg p-4">
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">Plan Overview</h3>
                <p className="text-[var(--secondary-color)] mb-3">{plan.summary}</p>
                <div className="flex items-center gap-4 text-sm text-[var(--secondary-color)]">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {plan.assignmentsCount} assignments analyzed
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {plan.tasks.length} tasks planned
                  </span>
                </div>
              </div>

              {/* Weekly Breakdown */}
              {plan.weeklyBreakdown && Object.keys(plan.weeklyBreakdown).length > 0 && (
                <div>
                  <h3 className="font-semibold text-[var(--primary-color)] mb-3">Weekly Focus</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Object.entries(plan.weeklyBreakdown).map(([week, description]) => (
                      <div key={week} className="border border-[var(--border)] rounded-lg p-3">
                        <h4 className="font-medium text-[var(--primary-color)] capitalize mb-1">
                          {week.replace('week', 'Week ')}
                        </h4>
                        <p className="text-sm text-[var(--secondary-color)]">{description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Daily Schedule */}
              <div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-3">Daily Schedule</h3>
                <div className="space-y-4">
                  {Object.entries(groupTasksByDay(plan.tasks)).map(([day, tasks]) => (
                    <div key={day} className="border border-[var(--border)] rounded-lg p-4">
                      <h4 className="font-medium text-[var(--primary-color)] mb-3">{day}</h4>
                      <div className="space-y-2">
                        {tasks.map((task) => (
                          <div key={task.id} className="flex items-start gap-3 p-3 bg-[var(--muted)] rounded">
                            <div className="flex-1">
                              <h5 className="font-medium text-[var(--primary-color)]">{task.title}</h5>
                              {task.relatedAssignment && (
                                <p className="text-sm text-[var(--secondary-color)] mt-1">
                                  {task.relatedAssignment.course} - Due: {formatAssignmentDueDateTime(task.relatedAssignment.dueDate)}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-1 rounded text-xs font-medium ${getPriorityColor(task.priority)}`}>
                                {task.priority}
                              </span>
                              <span className="text-sm text-[var(--secondary-color)]">
                                {task.estimatedHours}h
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <AlertCircle className="h-12 w-12 text-[var(--text-secondary)] mx-auto mb-4" />
                <p className="text-[var(--secondary-color)]">No plan data available</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {plan && !loading && (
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
                    className="px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleRequestModifications}
                    disabled={!feedback.trim()}
                    className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue-dark)] transition-colors disabled:opacity-50"
                  >
                    Request Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Success/Error Messages */}
                {calendarSuccess && (
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                    <p className="text-sm text-green-600 dark:text-green-400">{calendarSuccess}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowFeedback(true)}
                    className="px-4 py-2 border border-[var(--border)] text-[var(--secondary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                  >
                    Request Changes
                  </button>
                  <button
                    onClick={handleAddToCalendar}
                    disabled={addingToCalendar || !user?.uid}
                    className="flex items-center gap-2 px-4 py-2 border border-purple-300 dark:border-purple-700 text-purple-600 dark:text-purple-400 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors disabled:opacity-50"
                  >
                    {addingToCalendar ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 dark:border-purple-400"></div>
                    ) : (
                      <CalendarPlus className="h-4 w-4" />
                    )}
                    {addingToCalendar ? 'Adding...' : 'Add to Calendar'}
                  </button>
                  <button
                    onClick={handleApprove}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue-dark)] transition-colors"
                  >
                    <CheckCircle className="h-4 w-4" />
                    Approve & Save Plan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
