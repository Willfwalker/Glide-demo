'use client';

import React, { useState } from 'react';
import { Plus, GripVertical, Clock, BookOpen, Edit3, Save, CheckCircle, Circle } from 'lucide-react';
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

interface EditablePlanProps {
  tasks: PlanTask[];
  onTasksChange: (tasks: PlanTask[]) => void;
  onSave: () => void;
  isEditing: boolean;
  onEditingChange: (editing: boolean) => void;
  onTaskComplete?: (taskId: string) => void;
  completingTasks?: Set<string>;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function EditablePlan({ tasks, onTasksChange, onSave, isEditing, onEditingChange, onTaskComplete, completingTasks = new Set() }: EditablePlanProps) {
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [newTaskDay, setNewTaskDay] = useState<string | null>(null);

  // Group tasks by day
  const tasksByDay = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = tasks.filter(task => task.day === day);
    return acc;
  }, {} as Record<string, PlanTask[]>);

  const handleDragEnd = (result: any) => {
    if (!result.destination || !isEditing) return;

    const { source, destination } = result;
    
    // If dropped in the same position, do nothing
    if (source.droppableId === destination.droppableId && source.index === destination.index) {
      return;
    }

    const destDay = destination.droppableId;
    
    const newTasks = [...tasks];
    const taskToMove = newTasks.find(task => task.id === result.draggableId);
    
    if (!taskToMove) return;

    // Update the task's day and date
    taskToMove.day = destDay;
    
    // Calculate new date based on day
    const today = new Date();
    const currentDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const targetDayIndex = DAYS_OF_WEEK.indexOf(destDay);
    const daysUntilTarget = (targetDayIndex + 1 - currentDay + 7) % 7;
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysUntilTarget);
    taskToMove.date = targetDate.toISOString().split('T')[0];

    onTasksChange(newTasks);
  };

  const handleAddCustomTask = (day: string) => {
    const newTask: PlanTask = {
      id: `custom-${Date.now()}`,
      title: 'New Task',
      description: '',
      day,
      date: getDateForDay(day),
      estimatedHours: 1,
      priority: 'medium',
      type: 'custom',
      isCustom: true
    };

    onTasksChange([...tasks, newTask]);
    setEditingTask(newTask.id);
    setNewTaskDay(null);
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

  const getDateForDay = (day: string) => {
    const today = new Date();
    const currentDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const targetDayIndex = DAYS_OF_WEEK.indexOf(day);
    const daysUntilTarget = (targetDayIndex + 1 - currentDay + 7) % 7;
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysUntilTarget);
    return targetDate.toISOString().split('T')[0];
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-50 text-red-600 border-red-200';
      case 'medium': return 'bg-yellow-50 text-yellow-600 border-yellow-200';
      case 'low': return 'bg-green-50 text-green-600 border-green-200';
      default: return 'bg-[var(--muted)] text-[var(--text-secondary)] border-[var(--border)]';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'homework': return <BookOpen className="h-4 w-4" />;
      case 'study': return <BookOpen className="h-4 w-4" />;
      case 'review': return <BookOpen className="h-4 w-4" />;
      case 'project': return <BookOpen className="h-4 w-4" />;
      case 'custom': return <Edit3 className="h-4 w-4" />;
      default: return <BookOpen className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[var(--primary-color)]">My Weekly Plan</h3>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                onClick={onSave}
                className="flex items-center gap-2 px-3 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors text-sm"
              >
                <Save className="h-4 w-4" />
                Save Changes
              </button>
              <button
                onClick={() => onEditingChange(false)}
                className="px-3 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors text-sm"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => onEditingChange(true)}
              className="flex items-center gap-2 px-3 py-2 bg-[var(--card)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors text-sm"
            >
              <Edit3 className="h-4 w-4" />
              Edit Plan
            </button>
          )}
        </div>
      </div>

      {/* Plan Grid */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {DAYS_OF_WEEK.map((day) => {
            const dayTasks = tasksByDay[day] || [];
            const totalHours = dayTasks.reduce((sum, task) => sum + task.estimatedHours, 0);

            return (
              <div key={day} className="border border-[var(--nav-border)] rounded-lg p-4 bg-[var(--card)]">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-[var(--primary-color)]">{day}</h4>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--secondary-color)]">
                      {totalHours}h total
                    </span>
                    {isEditing && (
                      <button
                        onClick={() => setNewTaskDay(day)}
                        className="p-1 text-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] rounded transition-colors"
                        title="Add custom task"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <Droppable droppableId={day} isDropDisabled={!isEditing}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`space-y-2 min-h-[100px] ${
                        snapshot.isDraggingOver ? 'bg-[var(--glide-blue-10)] rounded-lg p-2' : ''
                      }`}
                    >
                      {dayTasks.map((task, index) => (
                        <Draggable
                          key={task.id}
                          draggableId={task.id}
                          index={index}
                          isDragDisabled={!isEditing}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`p-3 bg-[var(--light-grey)] rounded-lg border ${
                                snapshot.isDragging ? 'shadow-lg' : ''
                              } ${isEditing ? 'hover:shadow-md' : ''} transition-shadow`}
                            >
                              <div className="flex items-start gap-2">
                                {isEditing && (
                                  <div
                                    {...provided.dragHandleProps}
                                    className="mt-1 text-[var(--secondary-color)] hover:text-[var(--primary-color)] cursor-grab"
                                  >
                                    <GripVertical className="h-4 w-4" />
                                  </div>
                                )}
                                
                                <div className="flex-1 min-w-0">
                                  {editingTask === task.id ? (
                                    <div className="space-y-2">
                                      <input
                                        type="text"
                                        value={task.title}
                                        onChange={(e) => handleUpdateTask(task.id, { title: e.target.value })}
                                        className="w-full px-2 py-1 text-sm border border-[var(--nav-border)] rounded focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                                        placeholder="Task title"
                                      />
                                      <textarea
                                        value={task.description || ''}
                                        onChange={(e) => handleUpdateTask(task.id, { description: e.target.value })}
                                        className="w-full px-2 py-1 text-xs border border-[var(--nav-border)] rounded focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] resize-none"
                                        rows={2}
                                        placeholder="Description (optional)"
                                      />
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="number"
                                          value={task.estimatedHours}
                                          onChange={(e) => handleUpdateTask(task.id, { estimatedHours: parseFloat(e.target.value) || 1 })}
                                          className="w-16 px-2 py-1 text-xs border border-[var(--nav-border)] rounded focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                                          min="0.5"
                                          max="12"
                                          step="0.5"
                                        />
                                        <span className="text-xs text-[var(--secondary-color)]">hours</span>
                                        <select
                                          value={task.priority}
                                          onChange={(e) => handleUpdateTask(task.id, { priority: e.target.value as 'high' | 'medium' | 'low' })}
                                          className="px-2 py-1 text-xs border border-[var(--nav-border)] rounded focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                                        >
                                          <option value="low">Low</option>
                                          <option value="medium">Medium</option>
                                          <option value="high">High</option>
                                        </select>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() => setEditingTask(null)}
                                          className="px-2 py-1 bg-[var(--glide-blue)] text-white rounded text-xs hover:bg-[var(--glide-blue)]/90 transition-colors"
                                        >
                                          Done
                                        </button>
                                        {task.isCustom && (
                                          <button
                                            onClick={() => handleDeleteTask(task.id)}
                                            className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600 transition-colors"
                                          >
                                            Delete
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-2">
                                          {/* Completion checkbox */}
                                          {onTaskComplete && (
                                            <button
                                              onClick={() => onTaskComplete(task.id)}
                                              className="flex-shrink-0"
                                              disabled={completingTasks.has(task.id)}
                                            >
                                              {completingTasks.has(task.id) ? (
                                                <CheckCircle className="h-4 w-4 text-green-500 animate-pulse" />
                                              ) : (
                                                <Circle className="h-4 w-4 text-[var(--text-secondary)] hover:text-green-500 transition-colors" />
                                              )}
                                            </button>
                                          )}
                                          {getTypeIcon(task.type)}
                                          <p className={`text-sm font-medium truncate ${
                                            completingTasks.has(task.id) ? 'line-through text-[var(--secondary-color)]' : 'text-[var(--primary-color)]'
                                          }`}>
                                            {task.title}
                                          </p>
                                          {completingTasks.has(task.id) && (
                                            <span className="text-xs text-green-600 animate-pulse ml-2">Completing...</span>
                                          )}
                                        </div>
                                        {isEditing && (
                                          <button
                                            onClick={() => setEditingTask(task.id)}
                                            className="p-1 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                                          >
                                            <Edit3 className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                      
                                      {task.description && (
                                        <p className="text-xs text-[var(--secondary-color)] mt-1">
                                          {task.description}
                                        </p>
                                      )}
                                      
                                      {task.relatedAssignment && (
                                        <p className="text-xs text-[var(--secondary-color)] mt-1">
                                          {task.relatedAssignment.course} - Due: {formatAssignmentDueDateTime(task.relatedAssignment.dueDate)}
                                        </p>
                                      )}
                                      
                                      <div className="flex items-center justify-between mt-2">
                                        <div className="flex items-center gap-1">
                                          <Clock className="h-3 w-3 text-[var(--secondary-color)]" />
                                          <span className="text-xs text-[var(--secondary-color)]">
                                            {task.estimatedHours}h
                                          </span>
                                        </div>
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                                          {task.priority}
                                        </span>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      
                      {/* Add task button for empty days */}
                      {dayTasks.length === 0 && isEditing && (
                        <button
                          onClick={() => handleAddCustomTask(day)}
                          className="w-full p-4 border-2 border-dashed border-[var(--nav-border)] rounded-lg text-[var(--secondary-color)] hover:border-[var(--glide-blue)] hover:text-[var(--glide-blue)] transition-colors"
                        >
                          <Plus className="h-5 w-5 mx-auto mb-1" />
                          <p className="text-sm">Add task</p>
                        </button>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      {/* Add Custom Task Modal */}
      {newTaskDay && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Add Custom Task for {newTaskDay}</h3>
            <button
              onClick={() => handleAddCustomTask(newTaskDay)}
              className="w-full px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors"
            >
              Add Task
            </button>
            <button
              onClick={() => setNewTaskDay(null)}
              className="w-full mt-2 px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
