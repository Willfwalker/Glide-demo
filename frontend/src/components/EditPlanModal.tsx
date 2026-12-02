'use client';

import React, { useState, useEffect } from 'react';
import { Plus, GripVertical, Calendar, Clock, BookOpen, Edit3, Save, Trash2, CheckCircle, Circle, ChevronDown, Settings } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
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
}

interface EditPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: PlanTask[];
  onTasksChange: (tasks: PlanTask[]) => void;
  onSave: () => void;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'high': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800';
    case 'medium': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800';
    case 'low': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800';
    default: return 'bg-[var(--muted)] text-[var(--text-primary)] border-[var(--border)]';
  }
};

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'homework': return <BookOpen className="h-4 w-4" />;
    case 'study': return <Circle className="h-4 w-4" />;
    case 'review': return <CheckCircle className="h-4 w-4" />;
    case 'project': return <Calendar className="h-4 w-4" />;
    default: return <Circle className="h-4 w-4" />;
  }
};

// TaskCard component for individual task editing
interface TaskCardProps {
  task: PlanTask;
  provided: any;
  snapshot: any;
  editingTask: string | null;
  setEditingTask: (taskId: string | null) => void;
  onUpdateTask: (taskId: string, updates: Partial<PlanTask>) => void;
  onDeleteTask: (taskId: string) => void;
}

function TaskCard({
  task,
  provided,
  snapshot,
  editingTask,
  setEditingTask,
  onUpdateTask,
  onDeleteTask
}: TaskCardProps) {
  const isEditing = editingTask === task.id;
  const [localTitle, setLocalTitle] = useState(task.title);
  const [localHours, setLocalHours] = useState(task.estimatedHours);
  const [localPriority, setLocalPriority] = useState(task.priority);
  const [localType, setLocalType] = useState(task.type);

  const handleSaveEdit = () => {
    onUpdateTask(task.id, {
      title: localTitle,
      estimatedHours: localHours,
      priority: localPriority,
      type: localType
    });
    setEditingTask(null);
  };

  const handleCancelEdit = () => {
    setLocalTitle(task.title);
    setLocalHours(task.estimatedHours);
    setLocalPriority(task.priority);
    setLocalType(task.type);
    setEditingTask(null);
  };

  return (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      className={`border rounded-lg sm:rounded-xl p-2.5 sm:p-5 bg-[var(--card)] transition-all ${
        snapshot.isDragging
          ? 'shadow-lg rotate-1 scale-105'
          : 'hover:shadow-md border-[var(--border)]'
      }`}
    >
      <div className="flex items-start gap-2 sm:gap-4">
        <div
          {...provided.dragHandleProps}
          className="mt-1 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="space-y-3 sm:space-y-4">
              {/* Title Input */}
              <div>
                <label className="block text-xs sm:text-sm font-medium text-[var(--text-primary)] mb-1.5 sm:mb-2">Task Title</label>
                <input
                  type="text"
                  value={localTitle}
                  onChange={(e) => setLocalTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 sm:px-3 sm:py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                  placeholder="Enter task title..."
                />
              </div>

              {/* Dropdowns Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                {/* Priority Dropdown */}
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[var(--text-primary)] mb-1.5 sm:mb-2">Priority</label>
                  <div className="relative">
                    <select
                      value={localPriority}
                      onChange={(e) => setLocalPriority(e.target.value as 'high' | 'medium' | 'low')}
                      className="w-full px-2.5 py-1.5 sm:px-3 sm:py-2 pr-8 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] text-sm"
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-secondary)] pointer-events-none" />
                  </div>
                </div>

                {/* Hours Dropdown */}
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[var(--text-primary)] mb-1.5 sm:mb-2">Hours</label>
                  <div className="relative">
                    <select
                      value={localHours}
                      onChange={(e) => setLocalHours(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 sm:px-3 sm:py-2 pr-8 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] text-sm"
                    >
                      {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8].map(hours => (
                        <option key={hours} value={hours}>{hours}h</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-secondary)] pointer-events-none" />
                  </div>
                </div>

                {/* Type Dropdown */}
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[var(--text-primary)] mb-1.5 sm:mb-2">Type</label>
                  <div className="relative">
                    <select
                      value={localType}
                      onChange={(e) => setLocalType(e.target.value as PlanTask['type'])}
                      className="w-full px-2.5 py-1.5 sm:px-3 sm:py-2 pr-8 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] text-sm"
                    >
                      <option value="homework">Homework</option>
                      <option value="study">Study</option>
                      <option value="review">Review</option>
                      <option value="project">Project</option>
                      <option value="custom">Custom</option>
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-secondary)] pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
                <button
                  onClick={handleSaveEdit}
                  className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  Save
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] rounded-lg transition-colors text-xs sm:text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                {task.isCustom && (
                  <button
                    onClick={() => onDeleteTask(task.id)}
                    className="ml-auto p-1.5 sm:p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className="cursor-pointer"
              onClick={() => setEditingTask(task.id)}
            >
              {/* Task Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-0 mb-2 sm:mb-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                  <span className={`px-2 sm:px-3 py-0.5 sm:py-1 text-xs font-medium rounded-full w-fit ${getPriorityColor(task.priority)}`}>
                    {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                  </span>
                  <h5 className="font-semibold text-sm sm:text-lg text-[var(--primary-color)]">
                    {task.title}
                  </h5>
                </div>
                {task.isCustom && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTask(task.id);
                    }}
                    className="p-1.5 sm:p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md sm:rounded-lg transition-colors cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                )}
              </div>

              {/* Task Details */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-0">
                <div className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm text-[var(--secondary-color)]">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    <span>{task.estimatedHours}h</span>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {getTypeIcon(task.type)}
                    <span className="capitalize">{task.type}</span>
                  </div>
                </div>
                {task.relatedAssignment && (
                  <div className="text-left sm:text-right">
                    <div className="font-medium text-[var(--primary-color)] text-xs sm:text-sm">
                      {task.relatedAssignment.course}
                    </div>
                    <div className="text-xs text-[var(--secondary-color)]">
                      Due {formatAssignmentDueDateTime(task.relatedAssignment.dueDate)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function EditPlanModal({
  open,
  onOpenChange,
  tasks,
  onTasksChange,
  onSave
}: EditPlanModalProps) {
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [newTaskDay, setNewTaskDay] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Group tasks by day
  const tasksByDay = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = tasks.filter(task => task.day === day);
    return acc;
  }, {} as Record<string, PlanTask[]>);

  // Track changes
  useEffect(() => {
    setHasChanges(true);
  }, [tasks]);

  const handleDragEnd = (result: any) => {
    if (!result.destination) return;

    const { source, destination } = result;
    
    if (source.droppableId === destination.droppableId && source.index === destination.index) {
      return;
    }

    const sourceDay = source.droppableId;
    const destDay = destination.droppableId;
    
    const sourceTasks = [...tasksByDay[sourceDay]];
    const destTasks = sourceDay === destDay ? sourceTasks : [...tasksByDay[destDay]];
    
    const [movedTask] = sourceTasks.splice(source.index, 1);
    movedTask.day = destDay;
    
    destTasks.splice(destination.index, 0, movedTask);
    
    const newTasks = tasks.map(task => {
      if (task.id === movedTask.id) {
        return movedTask;
      }
      return task;
    });
    
    onTasksChange(newTasks);
  };



  const handleUpdateTask = (taskId: string, updates: Partial<PlanTask>) => {
    const newTasks = tasks.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    );
    onTasksChange(newTasks);
  };

  const handleDeleteTask = (taskId: string) => {
    const newTasks = tasks.filter(task => task.id !== taskId);
    onTasksChange(newTasks);
  };

  const handleSave = () => {
    onSave();
    setHasChanges(false);
    onOpenChange(false);
  };

  const handleClose = () => {
    if (hasChanges) {
      const confirmClose = window.confirm('You have unsaved changes. Are you sure you want to close?');
      if (!confirmClose) return;
    }
    onOpenChange(false);
    setHasChanges(false);
  };

  const getDateForDay = (day: string) => {
    const today = new Date();
    const currentDay = today.getDay();
    const targetDay = DAYS_OF_WEEK.indexOf(day) + 1;
    const daysUntilTarget = (targetDay - currentDay + 7) % 7;
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysUntilTarget);
    return targetDate.toISOString().split('T')[0];
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-[1600px] w-[95vw] sm:w-[90vw] max-h-[95vh] overflow-hidden flex flex-col">
        <DialogHeader className="border-b border-[var(--border)] pb-3 sm:pb-5 px-3 sm:px-8 pt-3 sm:pt-7">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-4">
              <Edit3 className="h-5 w-5 sm:h-7 sm:w-7 text-[var(--glide-blue)]" />
              <DialogTitle className="text-lg sm:text-2xl font-bold text-[var(--primary-color)]">
                Edit Weekly Plan
              </DialogTitle>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
              <button
                onClick={handleSave}
                disabled={!hasChanges}
                className={`flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg transition-colors text-xs sm:text-sm font-medium flex-1 sm:flex-initial ${
                  hasChanges
                    ? 'bg-[var(--glide-blue)] text-white hover:bg-[var(--glide-blue)]/90 cursor-pointer'
                    : 'bg-[var(--muted)] text-[var(--text-secondary)] cursor-not-allowed'
                }`}
              >
                <Save className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Save Changes</span>
                <span className="sm:hidden">Save</span>
              </button>
              <button
                onClick={handleClose}
                className="px-3 sm:px-5 py-2 sm:py-2.5 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-lg transition-colors text-xs sm:text-sm font-medium border border-[var(--border)] cursor-pointer flex-1 sm:flex-initial"
              >
                Cancel
              </button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-3 sm:px-8 py-3 sm:py-6">
          <div className="mb-3 sm:mb-6">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg sm:rounded-xl p-3 sm:p-5">
              <div className="flex items-start gap-2 sm:gap-4">
                <div className="flex-shrink-0">
                  <Settings className="h-3.5 w-3.5 sm:h-5 sm:w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                </div>
                <div>
                  <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-1.5 sm:mb-3 text-sm sm:text-lg">How to Edit Your Plan</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-1 sm:gap-y-2">
                    <div className="text-xs sm:text-sm text-blue-700 dark:text-blue-400 flex items-center gap-1.5 sm:gap-2">
                      <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></div>
                      Drag and drop tasks between days
                    </div>
                    <div className="text-xs sm:text-sm text-blue-700 dark:text-blue-400 flex items-center gap-1.5 sm:gap-2">
                      <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></div>
                      Click tasks to edit details
                    </div>
                    <div className="text-xs sm:text-sm text-blue-700 dark:text-blue-400 flex items-center gap-1.5 sm:gap-2">
                      <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></div>
                      Use + button to add custom tasks
                    </div>
                    <div className="text-xs sm:text-sm text-blue-700 dark:text-blue-400 flex items-center gap-1.5 sm:gap-2">
                      <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></div>
                      Delete with trash icon
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="space-y-4 sm:space-y-8">
              {DAYS_OF_WEEK.map((day) => {
                const dayTasks = tasksByDay[day] || [];
                const totalHours = dayTasks.reduce((sum, task) => sum + task.estimatedHours, 0);

                return (
                  <div key={day} className="bg-[var(--card)] border border-[var(--border)] rounded-lg sm:rounded-2xl shadow-sm hover:shadow-md transition-shadow">
                    <div className="px-3 sm:px-8 py-3 sm:py-5 border-b border-[var(--border)] bg-gradient-to-r from-gray-50 to-white dark:from-gray-800/50 dark:to-gray-900/50 rounded-t-lg sm:rounded-t-2xl">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-6 w-full sm:w-auto">
                          <h4 className="font-bold text-base sm:text-xl text-[var(--primary-color)]">{day}</h4>
                          <div className="flex items-center gap-2 sm:gap-5 text-sm text-[var(--secondary-color)]">
                            <div className="flex items-center gap-1.5 sm:gap-2 bg-[var(--card)] px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg border border-[var(--border)]">
                              <Clock className="h-3 w-3 sm:h-4 sm:w-4 text-[var(--glide-blue)]" />
                              <span className="font-medium text-xs sm:text-sm">{totalHours}h</span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2 bg-[var(--card)] px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg border border-[var(--border)]">
                              <Calendar className="h-3 w-3 sm:h-4 sm:w-4 text-[var(--glide-blue)]" />
                              <span className="font-medium text-xs sm:text-sm">{dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => setNewTaskDay(day)}
                          className="flex items-center justify-center gap-1.5 px-3 sm:px-5 py-1.5 sm:py-2.5 text-white bg-[var(--glide-blue)] hover:bg-[var(--glide-blue)]/90 rounded-md sm:rounded-lg transition-colors text-xs sm:text-sm font-medium shadow-sm cursor-pointer w-full sm:w-auto"
                          title="Add custom task"
                        >
                          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span>Add Task</span>
                        </button>
                      </div>
                    </div>

                    <Droppable droppableId={day}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`p-3 sm:p-8 min-h-[100px] sm:min-h-[140px] transition-colors ${
                            snapshot.isDraggingOver ? 'bg-blue-50 dark:bg-blue-900/20 border-2 border-dashed border-[var(--glide-blue)]' : ''
                          }`}
                        >
                          {dayTasks.length === 0 ? (
                            <div className="text-center py-8 sm:py-16 text-[var(--secondary-color)]">
                              <Calendar className="h-8 w-8 sm:h-14 sm:w-14 mx-auto mb-2 sm:mb-4 opacity-30" />
                              <p className="text-xs sm:text-base font-medium">No tasks scheduled for {day}</p>
                              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 sm:mt-2">Drag tasks here or click &quot;Add Task&quot; above</p>
                            </div>
                          ) : (
                            <div className="space-y-2 sm:space-y-5">
                              {dayTasks.map((task, index) => (
                                <Draggable key={task.id} draggableId={task.id} index={index}>
                                  {(provided, snapshot) => (
                                    <TaskCard
                                      task={task}
                                      provided={provided}
                                      snapshot={snapshot}
                                      editingTask={editingTask}
                                      setEditingTask={setEditingTask}
                                      onUpdateTask={handleUpdateTask}
                                      onDeleteTask={handleDeleteTask}
                                    />
                                  )}
                                </Draggable>
                              ))}
                            </div>
                          )}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                );
              })}
            </div>
          </DragDropContext>

          {/* Add Task Modal */}
          {newTaskDay && (
            <div className="fixed inset-0 bg-black/25 dark:bg-black/50 flex items-center justify-center z-50 p-3">
              <div className="bg-[var(--card)] rounded-lg sm:rounded-xl p-4 sm:p-8 w-full sm:w-[600px] max-w-[90vw] shadow-xl">
                <h3 className="text-base sm:text-xl font-semibold mb-3 sm:mb-6 text-[var(--primary-color)]">Add Task to {newTaskDay}</h3>
                <div className="space-y-3 sm:space-y-6">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium mb-1.5 sm:mb-3 text-[var(--primary-color)]">Task Title</label>
                    <input
                      type="text"
                      placeholder="Enter task title..."
                      className="w-full px-3 py-2 sm:px-4 sm:py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-xs sm:text-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const title = (e.target as HTMLInputElement).value.trim();
                          if (title) {
                            const input = e.target as HTMLInputElement;
                            const newTask: PlanTask = {
                              id: `custom-${Date.now()}`,
                              title: title,
                              description: '',
                              day: newTaskDay,
                              date: getDateForDay(newTaskDay),
                              estimatedHours: 1,
                              priority: 'medium',
                              type: 'custom',
                              isCustom: true
                            };
                            onTasksChange([...tasks, newTask]);
                            input.value = '';
                            setNewTaskDay(null);
                          }
                        }
                      }}
                    />
                  </div>
                  <div className="flex gap-2 sm:gap-3">
                    <button
                      onClick={() => {
                        const input = document.querySelector('input[placeholder="Enter task title..."]') as HTMLInputElement;
                        const title = input?.value.trim();
                        if (title) {
                          const newTask: PlanTask = {
                            id: `custom-${Date.now()}`,
                            title: title,
                            description: '',
                            day: newTaskDay,
                            date: getDateForDay(newTaskDay),
                            estimatedHours: 1,
                            priority: 'medium',
                            type: 'custom',
                            isCustom: true
                          };
                          onTasksChange([...tasks, newTask]);
                          input.value = '';
                          setNewTaskDay(null);
                        }
                      }}
                      className="flex-1 px-4 py-2 sm:px-5 sm:py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors font-medium text-xs sm:text-sm cursor-pointer"
                    >
                      Add Task
                    </button>
                    <button
                      onClick={() => setNewTaskDay(null)}
                      className="px-4 py-2 sm:px-5 sm:py-3 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-lg transition-colors font-medium text-xs sm:text-sm border border-[var(--border)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
