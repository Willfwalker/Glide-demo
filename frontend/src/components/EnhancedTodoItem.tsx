'use client';

import React, { useState } from 'react';
import {
  Check,
  Edit2,
  Trash2,
  Plus,
  Calendar,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  GripVertical
} from 'lucide-react';
import type { TodoItem } from '../app/todo/page';

// TodoItem interface is now imported from the main page

interface EnhancedTodoItemProps {
  todo: TodoItem;
  subtasks?: TodoItem[];
  onToggleComplete: (todoId: string, completed: boolean) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (todoId: string) => void;
  onCreateSubtask: (parentId: string, title: string) => void;
  onReorder?: (draggedId: string, targetId: string, position: 'above' | 'below') => void;
  isSubtask?: boolean;
  isDragging?: boolean;

}

export function EnhancedTodoItem({
  todo,
  subtasks = [],
  onToggleComplete,
  onEdit,
  onDelete,
  onCreateSubtask,
  onReorder,
  isSubtask = false,
  isDragging = false,

}: EnhancedTodoItemProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showSubtaskInput, setShowSubtaskInput] = useState(false);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [dragOver, setDragOver] = useState<'above' | 'below' | null>(null);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', todo.id);
    e.dataTransfer.effectAllowed = 'move';

    // Create a custom drag image
    const dragImage = e.currentTarget.cloneNode(true) as HTMLElement;
    dragImage.style.transform = 'rotate(5deg)';
    dragImage.style.opacity = '0.8';
    document.body.appendChild(dragImage);
    e.dataTransfer.setDragImage(dragImage, 0, 0);

    // Clean up the drag image after a short delay
    setTimeout(() => {
      document.body.removeChild(dragImage);
    }, 0);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    if (!onReorder) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position = e.clientY < midpoint ? 'above' : 'below';
    setDragOver(position);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only clear drag over if we're leaving the entire item
    const rect = e.currentTarget.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      setDragOver(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/plain');

    if (draggedId && draggedId !== todo.id && onReorder && dragOver) {
      onReorder(draggedId, todo.id, dragOver);
    }

    setDragOver(null);
  };

  const handleToggleComplete = () => {
    onToggleComplete(todo.id, !todo.completed);
  };

  const handleEdit = () => {
    onEdit(todo);
    setShowMenu(false);
  };

  const handleDelete = async () => {
    if (isDeleting) return;

    if (window.confirm('Are you sure you want to delete this task?')) {
      setIsDeleting(true);
      try {
        await onDelete(todo.id);
      } catch (error) {
        console.error('Error deleting todo:', error);
        setIsDeleting(false);
      }
    }
    setShowMenu(false);
  };

  const handleCreateSubtask = () => {
    if (subtaskTitle.trim()) {
      onCreateSubtask(todo.id, subtaskTitle.trim());
      setSubtaskTitle('');
      setShowSubtaskInput(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return null;
    
    const date = new Date(dateString);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const taskDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    
    const diffTime = taskDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays < -1) return `${Math.abs(diffDays)} days ago`;
    if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days`;
    
    return date.toLocaleDateString();
  };

  const isOverdue = todo.dueDate && new Date(todo.dueDate) < new Date() && !todo.completed;
  const isDueToday = todo.dueDate && formatDate(todo.dueDate) === 'Today';

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600';
      case 'medium': return 'text-yellow-600';
      case 'low': return 'text-green-600';
      default: return 'text-[var(--text-secondary)]';
    }
  };

  const completedSubtasks = subtasks.filter(subtask => subtask.completed).length;
  const totalSubtasks = subtasks.length;

  return (
    <div className={`group relative ${isSubtask ? 'ml-8' : ''}`}>
      {/* Drop indicator above */}
      {dragOver === 'above' && (
        <div className="h-0.5 bg-[var(--glide-blue)] rounded-full mb-2 transition-all duration-200" />
      )}

      {/* Main Task */}
      <div
        className={`
          flex items-start gap-3 p-4 rounded-lg border transition-all duration-200 hover:shadow-sm cursor-move
          ${todo.completed
            ? 'bg-[var(--muted)] border-[var(--border)] opacity-75'
            : isOverdue
            ? 'bg-red-50 border-red-200'
            : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--glide-blue-20)]'
          }
          ${isDragging ? 'opacity-50 scale-95' : ''}
          ${dragOver ? 'ring-2 ring-[var(--glide-blue)] ring-opacity-50' : ''}
        `}
        draggable={!isSubtask && !!onReorder}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Drag Handle */}
        {!isSubtask && onReorder && (
          <div
            className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
            title="Drag to reorder task"
          >
            <GripVertical className="h-4 w-4 text-[var(--text-secondary)] cursor-grab active:cursor-grabbing" />
          </div>
        )}

        {/* Expand/Collapse for tasks with subtasks */}
        {!isSubtask && subtasks.length > 0 && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex-shrink-0 p-1 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Checkbox */}
        <button
          onClick={handleToggleComplete}
          className={`
            flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors
            ${todo.completed
              ? 'bg-[var(--glide-blue)] border-[var(--glide-blue)] text-white'
              : 'border-[var(--border)] hover:border-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)]'
            }
          `}
        >
          {todo.completed && <Check className="h-3 w-3" />}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title and Priority */}
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className={`
              font-medium text-sm leading-tight
              ${todo.completed
                ? 'line-through text-[var(--text-secondary)]'
                : isOverdue
                ? 'text-red-700'
                : 'text-[var(--primary-color)]'
              }
            `}>
              {todo.title}
            </h3>

            {/* Priority Indicator */}
            {todo.priority !== 'medium' && (
              <div className={`flex-shrink-0 ${getPriorityColor(todo.priority)}`}>
                <AlertTriangle className="h-3 w-3" />
              </div>
            )}
          </div>

          {/* Description */}
          {todo.description && (
            <p className={`
              text-xs mb-2 leading-relaxed
              ${todo.completed ? 'text-[var(--text-secondary)]' : 'text-[var(--secondary-color)]'}
            `}>
              {todo.description}
            </p>
          )}

          {/* Metadata */}
          <div className="flex items-center gap-3 text-xs">
            {/* Due Date */}
            {todo.dueDate && (
              <div className={`flex items-center gap-1 ${
                isOverdue
                  ? 'text-red-600'
                  : isDueToday
                  ? 'text-orange-600'
                  : 'text-[var(--secondary-color)]'
              }`}>
                <Calendar className="h-3 w-3" />
                <span>{formatDate(todo.dueDate)}</span>
                {isOverdue && <AlertTriangle className="h-3 w-3" />}
              </div>
            )}

            {/* Subtask Progress */}
            {!isSubtask && subtasks.length > 0 && (
              <div className="flex items-center gap-1 text-[var(--secondary-color)]">
                <span>{completedSubtasks}/{totalSubtasks} subtasks</span>
              </div>
            )}

            {/* Type Badge - Only custom type is supported */}
          </div>
        </div>

        {/* Actions Menu */}
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-secondary)] hover:text-[var(--glide-blue)] transition-all"
            title="More options"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-8 z-10 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-lg py-1 w-40">
              <button
                onClick={handleEdit}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[var(--muted)] transition-colors"
              >
                <Edit2 className="h-3 w-3" />
                Edit
              </button>
              {!isSubtask && (
                <button
                  onClick={() => {
                    setShowSubtaskInput(true);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[var(--muted)] transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  Add subtask
                </button>
              )}
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Subtask Input */}
      {showSubtaskInput && (
        <div className="ml-8 mt-2 p-3 border border-[var(--border)] rounded-lg bg-[var(--muted)]">
          <input
            type="text"
            value={subtaskTitle}
            onChange={(e) => setSubtaskTitle(e.target.value)}
            placeholder="Add a subtask"
            className="w-full px-3 py-2 border border-[var(--border)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateSubtask();
              if (e.key === 'Escape') setShowSubtaskInput(false);
            }}
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleCreateSubtask}
              disabled={!subtaskTitle.trim()}
              className="px-3 py-1 bg-[var(--glide-blue)] text-white text-sm rounded-md hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Add
            </button>
            <button
              onClick={() => setShowSubtaskInput(false)}
              className="px-3 py-1 bg-[var(--muted)] text-[var(--text-primary)] text-sm rounded-md hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Subtasks */}
      {!isSubtask && isExpanded && subtasks.length > 0 && (
        <div className="mt-2 space-y-1">
          {subtasks.map((subtask) => (
            <EnhancedTodoItem
              key={subtask.id}
              todo={subtask}
              onToggleComplete={onToggleComplete}
              onEdit={onEdit}
              onDelete={onDelete}
              onCreateSubtask={onCreateSubtask}
              isSubtask={true}
            />
          ))}
        </div>
      )}

      {/* Drop indicator below */}
      {dragOver === 'below' && (
        <div className="h-0.5 bg-[var(--glide-blue)] rounded-full mt-2 transition-all duration-200" />
      )}

      {/* Click outside to close menu */}
      {showMenu && (
        <div
          className="fixed inset-0 z-5"
          onClick={() => setShowMenu(false)}
        />
      )}
    </div>
  );
}
