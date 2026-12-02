'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { todoService } from '../services/todoService';
import { EnhancedTodoItem } from './EnhancedTodoItem';
import { AddTodoModal } from './AddTodoModal';
import { Plus, AlertCircle } from 'lucide-react';
import type { TodoItem } from '../app/todo/page';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout?: () => Promise<void>;
}

// TodoItem interface is now imported from the main page



interface EnhancedTodoListProps {
  todos: TodoItem[];
  setTodos: React.Dispatch<React.SetStateAction<TodoItem[]>>;

  loading: boolean;
  error: string;
  selectedListId: string;
  sortBy: 'date' | 'priority' | 'custom';
  showCompleted: boolean;

}

export function EnhancedTodoList({
  todos,
  setTodos,

  loading,
  error,
  selectedListId,
  sortBy,
  showCompleted,

}: EnhancedTodoListProps) {
  const { user } = useAuth() as AuthContextType;
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const [localLoading, setLocalLoading] = useState(true);
  const [quickAddTitle, setQuickAddTitle] = useState('');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [draggedTodoId, setDraggedTodoId] = useState<string | null>(null);

  // Load todos from Firestore and set up real-time listener
  useEffect(() => {
    if (!user?.uid) return;

    setLocalLoading(true);

    // Set up real-time listener
    const unsubscribe = todoService.subscribeToUserTodos(user.uid, (updatedTodos: TodoItem[]) => {
      setTodos(updatedTodos);
      setLocalLoading(false);
    });

    return () => unsubscribe();
  }, [user?.uid, setTodos]);

  // Filter and sort todos
  const filteredTodos = todos
    .filter(todo => {
      // Filter by completion status
      if (!showCompleted && todo.completed) return false;

      return true;
    })
    .sort((a, b) => {
      // Always show overdue tasks first (if not completed)
      const aOverdue = a.dueDate && new Date(a.dueDate) < new Date() && !a.completed;
      const bOverdue = b.dueDate && new Date(b.dueDate) < new Date() && !b.completed;

      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;

      switch (sortBy) {
        case 'date':
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        case 'priority':
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        case 'custom':
          return 0; // No custom ordering available
        default:
          return 0;
      }
    });

  // Use all filtered todos (no parent/subtask grouping)
  const mainTodos = filteredTodos;

  // Separate overdue tasks for special display
  const overdueTodos = mainTodos.filter(todo =>
    todo.dueDate && new Date(todo.dueDate) < new Date() && !todo.completed
  );
  const regularTodos = mainTodos.filter(todo =>
    !todo.dueDate || new Date(todo.dueDate) >= new Date() || todo.completed
  );

  const handleAddTodo = async (todoData: Omit<TodoItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;

    try {
      await todoService.addTodo({
        ...todoData,
        listId: selectedListId,
        userId: user.uid,
      });
      setIsAddModalOpen(false);
    } catch (error) {
      console.error('Error adding todo:', error);
    }
  };

  const handleEditTodo = async (todoId: string, updates: Partial<TodoItem>) => {
    if (!user?.uid) return;

    try {
      await todoService.updateTodo(user.uid, todoId, updates);
      setEditingTodo(null);
    } catch (error) {
      console.error('Error updating todo:', error);
    }
  };

  const handleDeleteTodo = async (todoId: string) => {
    if (!user?.uid) return;

    try {
      await todoService.deleteTodo(user.uid, todoId);
    } catch (error) {
      console.error('Error deleting todo:', error);
    }
  };

  const handleToggleComplete = async (todoId: string, completed: boolean) => {
    if (!user?.uid) return;

    try {
      await todoService.updateTodo(user.uid, todoId, { completed });
    } catch (error) {
      console.error('Error toggling todo completion:', error);
    }
  };

  const handleCreateSubtask = async (parentId: string, title: string) => {
    if (!user?.uid) return;

    try {
      await todoService.addTodo({
        title,
        description: '',
        completed: false,
        priority: 'medium',
        type: 'custom',
        listId: selectedListId,
        parentId,
        userId: user.uid,
      });
    } catch (error) {
      console.error('Error creating subtask:', error);
    }
  };

  const handleQuickAdd = async () => {
    if (!user?.uid || !quickAddTitle.trim()) return;

    try {
      await todoService.addTodo({
        title: quickAddTitle.trim(),
        description: '',
        completed: false,
        priority: 'medium',
        type: 'custom',
        listId: selectedListId,
        userId: user.uid,
      });
      setQuickAddTitle('');
      setShowQuickAdd(false);
    } catch (error) {
      console.error('Error adding quick todo:', error);
    }
  };

  const handleReorder = async () => {
    // Reordering not supported - TodoItem interface doesn't have order property
  };

  if (loading || localLoading) {
    return (
      <div className="p-6">
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-[var(--muted)] rounded"></div>
                <div className="flex-1">
                  <div className="h-4 bg-[var(--muted)] rounded w-3/4 mb-2"></div>
                  <div className="h-3 bg-[var(--muted)] rounded w-1/2"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="flex items-center gap-2 text-red-600 bg-red-50 p-4 rounded-lg">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  if (mainTodos.length === 0) {
    return (
      <div className="p-6 text-center">
        <div className="py-12">
          <div className="w-16 h-16 bg-[var(--glide-blue-10)] rounded-full flex items-center justify-center mx-auto mb-4">
            <Plus className="h-8 w-8 text-[var(--glide-blue)]" />
          </div>
          <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">
            No tasks yet
          </h3>
          <p className="text-[var(--secondary-color)] mb-4">
            Create your first task to get started
          </p>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors"
          >
            Add Task
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-6"
      onDragStart={(e) => {
        const todoId = e.dataTransfer?.getData('text/plain');
        if (todoId) setDraggedTodoId(todoId);
      }}
      onDragEnd={() => setDraggedTodoId(null)}
    >
      {/* Quick Add */}
      <div className="mb-6">
        {showQuickAdd ? (
          <div className="border border-[var(--border)] rounded-lg p-4 bg-[var(--card)] shadow-sm">
            <input
              type="text"
              value={quickAddTitle}
              onChange={(e) => setQuickAddTitle(e.target.value)}
              placeholder="Add a task"
              className="w-full text-sm border-none outline-none resize-none"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleQuickAdd();
                }
                if (e.key === 'Escape') {
                  setShowQuickAdd(false);
                  setQuickAddTitle('');
                }
              }}
            />
            <div className="flex items-center justify-between mt-3">
              <div className="flex gap-2">
                <button
                  onClick={handleQuickAdd}
                  disabled={!quickAddTitle.trim()}
                  className="px-4 py-2 bg-[var(--glide-blue)] text-white text-sm rounded-lg hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Add task
                </button>
                <button
                  onClick={() => {
                    setShowQuickAdd(false);
                    setQuickAddTitle('');
                  }}
                  className="px-4 py-2 text-[var(--secondary-color)] text-sm hover:text-[var(--primary-color)] transition-colors"
                >
                  Cancel
                </button>
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="text-[var(--secondary-color)] hover:text-[var(--glide-blue)] text-sm transition-colors"
              >
                More options
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowQuickAdd(true)}
            className="w-full flex items-center gap-3 p-4 border-2 border-dashed border-[var(--border)] rounded-lg text-[var(--secondary-color)] hover:border-[var(--glide-blue)] hover:text-[var(--glide-blue)] transition-colors"
          >
            <Plus className="h-5 w-5" />
            <span>Add a task</span>
          </button>
        )}
      </div>

      {/* Overdue Tasks Section */}
      {overdueTodos.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <h3 className="text-sm font-semibold text-red-700">Overdue ({overdueTodos.length})</h3>
          </div>
          <div className="space-y-2">
            {overdueTodos.map((todo) => (
              <div key={todo.id}>
                <EnhancedTodoItem
                  todo={todo}
                  onToggleComplete={handleToggleComplete}
                  onEdit={setEditingTodo}
                  onDelete={handleDeleteTodo}
                  onCreateSubtask={handleCreateSubtask}
                  onReorder={handleReorder}
                  subtasks={[]}
                  isDragging={draggedTodoId === todo.id}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Regular Tasks List */}
      {regularTodos.length > 0 && (
        <div className="space-y-2">
          {overdueTodos.length > 0 && (
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-sm font-semibold text-[var(--primary-color)]">Tasks</h3>
            </div>
          )}
          {regularTodos.map((todo) => (
            <div key={todo.id}>
              <EnhancedTodoItem
                todo={todo}
                onToggleComplete={handleToggleComplete}
                onEdit={setEditingTodo}
                onDelete={handleDeleteTodo}
                onCreateSubtask={handleCreateSubtask}
                onReorder={handleReorder}
                subtasks={[]}
                isDragging={draggedTodoId === todo.id}
              />
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <AddTodoModal
        open={isAddModalOpen || !!editingTodo}
        onOpenChange={(open) => {
          if (!open) {
            setIsAddModalOpen(false);
            setEditingTodo(null);
          }
        }}
        todo={editingTodo}
        onSave={editingTodo ? 
          (updates) => handleEditTodo(editingTodo.id, updates) : 
          handleAddTodo
        }
      />
    </div>
  );
}
