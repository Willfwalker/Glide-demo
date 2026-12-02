'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../../components/Header';
import { BackButton } from '../../../../components/BackButton';
import { weeklyPlanService } from '../../../../services/weeklyPlanService';
import { useAuth } from '../../../../context/AuthContext';
import {
  Clock,
  Plus,
  Trash2,
  CheckCircle,
  TrendingUp,
  Lightbulb,
  Sparkles,
  Calendar
} from 'lucide-react';

interface TimeBlock {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  subject: string;
  color: string;
  completed: boolean;
  source?: 'manual' | 'weekly_plan';
  plannedDate?: string;
  estimatedHours?: number;
}

interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
}

export default function TimeBlockingPage() {
  const router = useRouter();
  const { user } = useAuth() as AuthContextType;
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const [newBlock, setNewBlock] = useState({
    title: '',
    startTime: '',
    endTime: '',
    subject: '',
    color: '#3b82f6'
  });

  const [showAddForm, setShowAddForm] = useState(false);

  const addBlock = () => {
    if (newBlock.title.trim() && newBlock.startTime && newBlock.endTime) {
      const block: TimeBlock = {
        id: Date.now().toString(),
        title: newBlock.title,
        startTime: newBlock.startTime,
        endTime: newBlock.endTime,
        subject: newBlock.subject,
        color: newBlock.color,
        completed: false
      };
      setBlocks([...blocks, block]);
      setNewBlock({ title: '', startTime: '', endTime: '', subject: '', color: '#3b82f6' });
      setShowAddForm(false);
    }
  };

  const toggleComplete = (id: string) => {
    setBlocks(blocks.map(block =>
      block.id === id ? { ...block, completed: !block.completed } : block
    ));
  };

  const deleteBlock = (id: string) => {
    setBlocks(blocks.filter(block => block.id !== id));
  };

  // Load today's planned tasks and convert to time blocks
  useEffect(() => {
    loadTodaysPlannedTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadTodaysPlannedTasks = async () => {
    if (!user?.uid) return;

    try {
      // Get today's date and day name
      const today = new Date();
      const todayString = today.toISOString().split('T')[0];
      const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });

      // For now, we'll check if there are any saved weekly plans
      // In a real implementation, this would fetch today's planned tasks from Firebase

      // This is a placeholder - in the real implementation, you would:
      // 1. Query Firebase for today's planned tasks
      // 2. Convert them to time blocks
      // 3. Add them to the blocks state

    } catch (error) {
      console.error('Error loading planned tasks:', error);
    }
  };

  const importFromWeeklyPlan = async () => {
    if (!user?.uid) {
      alert('Please log in to import from your weekly plan.');
      return;
    }

    try {
      setLoadingPlan(true);

      // Get today's planned tasks from the weekly plan service
      const plannedTasks = await weeklyPlanService.getTodaysPlannedTasks();

      if (plannedTasks.length === 0) {
        alert('No planned tasks found for today. Generate a weekly plan in the Tasks page first!');
        return;
      }

      // Convert planned tasks to time blocks with smart scheduling
      const newTimeBlocks = createTimeBlocksFromTasks(plannedTasks);

      // Add to existing blocks (avoiding duplicates)
      const existingTitles = blocks.map(block => block.title);
      const uniqueNewBlocks = newTimeBlocks.filter(block =>
        !existingTitles.includes(block.title)
      );

      if (uniqueNewBlocks.length > 0) {
        setBlocks([...blocks, ...uniqueNewBlocks]);
        alert(`Added ${uniqueNewBlocks.length} time blocks from your weekly plan!`);
      } else {
        alert('All planned tasks for today are already in your time blocks.');
      }

    } catch (error) {
      console.error('Error importing from weekly plan:', error);
      alert('Failed to import from weekly plan. Please try again.');
    } finally {
      setLoadingPlan(false);
    }
  };

  const createTimeBlocksFromTasks = (tasks: any[]) => {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
    let currentTime = 9; // Start at 9 AM

    return tasks.map((task, index) => {
      const startHour = Math.floor(currentTime);
      const startMinute = (currentTime % 1) * 60;
      const endTime = currentTime + task.estimatedHours;
      const endHour = Math.floor(endTime);
      const endMinute = (endTime % 1) * 60;

      const startTimeString = `${startHour.toString().padStart(2, '0')}:${Math.round(startMinute).toString().padStart(2, '0')}`;
      const endTimeString = `${endHour.toString().padStart(2, '0')}:${Math.round(endMinute).toString().padStart(2, '0')}`;

      // Add 30-minute break between tasks
      currentTime = endTime + 0.5;

      // Get priority color
      const priorityColorMap: { [key: string]: string } = {
        'high': '#ef4444',
        'medium': '#f59e0b',
        'low': '#10b981'
      };

      return {
        id: task.id || `plan_${Date.now()}_${index}`,
        title: task.title,
        startTime: startTimeString,
        endTime: endTimeString,
        subject: task.subject,
        color: priorityColorMap[task.priority] || colors[index % colors.length],
        completed: false,
        source: 'weekly_plan' as const,
        estimatedHours: task.estimatedHours,
        plannedDate: task.plannedDate
      };
    });
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Time Blocking" />
      <div className="p-8">
        <div className="max-w-6xl mx-auto">
          {/* Back to Study Techniques Button */}
          <div className="mb-6">
            <BackButton onClick={() => router.push('/study-center/study-techniques')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2">
              <div className="space-y-6">
                {/* Add Block Form */}
                {showAddForm ? (
                  <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                    <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">Create Time Block</h2>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-[var(--secondary-color)] mb-2">
                          Title
                        </label>
                        <input
                          type="text"
                          value={newBlock.title}
                          onChange={(e) => setNewBlock({ ...newBlock, title: e.target.value })}
                          placeholder="e.g., Math Study Session"
                          className="w-full p-3 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-[var(--secondary-color)] mb-2">
                            Start Time
                          </label>
                          <input
                            type="time"
                            value={newBlock.startTime}
                            onChange={(e) => setNewBlock({ ...newBlock, startTime: e.target.value })}
                            className="w-full p-3 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[var(--secondary-color)] mb-2">
                            End Time
                          </label>
                          <input
                            type="time"
                            value={newBlock.endTime}
                            onChange={(e) => setNewBlock({ ...newBlock, endTime: e.target.value })}
                            className="w-full p-3 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--secondary-color)] mb-2">
                          Subject
                        </label>
                        <input
                          type="text"
                          value={newBlock.subject}
                          onChange={(e) => setNewBlock({ ...newBlock, subject: e.target.value })}
                          placeholder="e.g., Mathematics"
                          className="w-full p-3 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                        />
                      </div>

                      <div className="flex space-x-4">
                        <button
                          onClick={addBlock}
                          className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                        >
                          Add Block
                        </button>
                        <button
                          onClick={() => setShowAddForm(false)}
                          className="px-6 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl font-semibold text-[var(--primary-color)]">Today&apos;s Schedule</h2>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={importFromWeeklyPlan}
                          disabled={loadingPlan}
                          className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
                        >
                          {loadingPlan ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          ) : (
                            <Sparkles className="w-4 h-4 mr-2" />
                          )}
                          Import from Plan
                        </button>
                        <button
                          onClick={() => setShowAddForm(true)}
                          className="flex items-center px-4 py-2 border border-[var(--glide-blue)] text-[var(--glide-blue)] rounded-lg hover:bg-[var(--glide-blue-10)] transition-colors"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Add Block
                        </button>
                      </div>
                    </div>

                    {blocks.length > 0 ? (
                      <div className="space-y-3">
                        {blocks.sort((a, b) => a.startTime.localeCompare(b.startTime)).map((block) => (
                          <div
                            key={block.id}
                            className={`border rounded-lg p-4 transition-all ${
                              block.completed ? 'bg-green-50 border-green-200' : 'border-[var(--border)]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-4">
                                <div
                                  className="w-4 h-4 rounded-full"
                                  style={{ backgroundColor: block.color }}
                                />
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <h3 className={`font-medium ${
                                      block.completed ? 'text-green-700 line-through' : 'text-[var(--primary-color)]'
                                    }`}>
                                      {block.title}
                                    </h3>
                                    {block.source === 'weekly_plan' && (
                                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-[var(--glide-blue-10)] text-[var(--glide-blue)]">
                                        <Sparkles className="w-3 h-3 mr-1" />
                                        AI Plan
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm text-[var(--secondary-color)]">
                                    {block.startTime} - {block.endTime} • {block.subject}
                                    {block.estimatedHours && ` • ${block.estimatedHours}h estimated`}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center space-x-2">
                                <button
                                  onClick={() => toggleComplete(block.id)}
                                  className={`p-2 rounded-lg transition-colors ${
                                    block.completed
                                      ? 'text-green-600 hover:text-green-700'
                                      : 'text-[var(--text-secondary)] hover:text-green-600'
                                  }`}
                                >
                                  <CheckCircle className="w-5 h-5" />
                                </button>
                                <button
                                  onClick={() => deleteBlock(block.id)}
                                  className="text-red-500 hover:text-red-700 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <Clock className="w-16 h-16 mx-auto text-[var(--text-secondary)] mb-4" />
                        <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">No Time Blocks Yet</h3>
                        <p className="text-[var(--secondary-color)] mb-4">
                          Create time blocks to organize your study schedule, or import from your AI weekly plan.
                        </p>
                        <div className="flex items-center justify-center gap-3">
                          <button
                            onClick={importFromWeeklyPlan}
                            disabled={loadingPlan}
                            className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
                          >
                            {loadingPlan ? (
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                            ) : (
                              <Sparkles className="w-4 h-4 mr-2" />
                            )}
                            Import from Plan
                          </button>
                          <button
                            onClick={() => setShowAddForm(true)}
                            className="px-6 py-3 border border-[var(--glide-blue)] text-[var(--glide-blue)] rounded-lg hover:bg-[var(--glide-blue-10)] transition-colors"
                          >
                            Create Manually
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Stats */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <TrendingUp className="w-5 h-5 mr-2" />
                  Today&apos;s Progress
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--secondary-color)]">Total Blocks</span>
                    <span className="font-semibold text-[var(--primary-color)]">{blocks.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--secondary-color)]">Completed</span>
                    <span className="font-semibold text-[var(--primary-color)]">
                      {blocks.filter(b => b.completed).length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--secondary-color)]">Completion Rate</span>
                    <span className="font-semibold text-[var(--primary-color)]">
                      {blocks.length > 0 ? Math.round((blocks.filter(b => b.completed).length / blocks.length) * 100) : 0}%
                    </span>
                  </div>
                </div>
              </div>

              {/* How it Works */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Lightbulb className="w-5 h-5 mr-2" />
                  How Time Blocking Works
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Schedule specific time slots for different subjects</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Eliminate decision fatigue about what to study</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Create boundaries between different activities</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Track your actual time usage</span>
                  </div>
                </div>
              </div>

              {/* Benefits */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">Benefits</h3>
                <ul className="space-y-2 text-sm text-[var(--secondary-color)]">
                  <li>• Improves time management</li>
                  <li>• Reduces procrastination</li>
                  <li>• Increases productivity</li>
                  <li>• Better work-life balance</li>
                  <li>• Clearer daily structure</li>
                </ul>
              </div>

              {/* AI Integration */}
              <div className="bg-gradient-to-br from-[var(--glide-blue-10)] to-blue-50 dark:to-[var(--bg-elevated)] rounded-lg border border-[var(--glide-blue-20)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Sparkles className="w-5 h-5 mr-2 text-[var(--glide-blue)]" />
                  AI-Powered Time Blocking
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <Sparkles className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    <span>Import time blocks from your AI weekly plan</span>
                  </div>
                  <div className="flex items-start">
                    <Calendar className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    <span>Automatically scheduled based on assignment due dates</span>
                  </div>
                  <div className="flex items-start">
                    <Clock className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    <span>Smart time estimates for different types of work</span>
                  </div>
                  <div className="flex items-start">
                    <TrendingUp className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    <span>Optimized for early completion and work-life balance</span>
                  </div>
                </div>
                <div className="mt-4 p-3 bg-[var(--card)] rounded-lg border border-[var(--glide-blue-20)]">
                  <p className="text-xs text-[var(--secondary-color)]">
                    <strong>Tip:</strong> Generate your weekly plan in the Tasks page, then import today&apos;s scheduled work here for detailed time blocking.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
