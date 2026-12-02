'use client';

import React, { useState } from 'react';
import { Plus, MoreHorizontal, Edit2, Trash2, Check, X, GripVertical, Columns } from 'lucide-react';

interface TodoList {
  id: string;
  name: string;
  color: string;
  isDefault?: boolean;
}

interface TodoListManagerProps {
  todoLists: TodoList[];
  selectedListId: string;
  openListIds?: string[];
  onSelectList: (listId: string) => void;
  onCreateList: (name: string, color: string) => void;
  onDeleteList: (listId: string) => void;
  onMoveTasksToList?: (sourceListId: string, targetListId: string) => void;
  onDoubleClickList?: (listId: string) => void;
  taskCounts?: Record<string, number>;
}

const PRESET_COLORS = [
  'var(--glide-blue)',
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#06b6d4', // cyan
  '#f97316', // orange
  '#84cc16', // lime
];

export function TodoListManager({
  todoLists,
  selectedListId,
  openListIds = [],
  onSelectList,
  onCreateList,
  onDeleteList,
  onMoveTasksToList,
  onDoubleClickList,
  taskCounts = {}
}: TodoListManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [dragOverListId, setDragOverListId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, listId: string) => {
    const isAlreadyOpen = openListIds?.includes(listId);
    e.dataTransfer.setData('application/x-todo-list', listId);
    e.dataTransfer.setData('application/x-todo-list-to-content', listId); // For dropping to content area
    e.dataTransfer.effectAllowed = isAlreadyOpen ? 'none' : 'copy'; // Prevent dropping if already open
  };

  const handleDragOver = (e: React.DragEvent, listId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverListId(listId);
  };

  const handleDragLeave = () => {
    setDragOverListId(null);
  };

  const handleDrop = (e: React.DragEvent, targetListId: string) => {
    e.preventDefault();
    const sourceListId = e.dataTransfer.getData('application/x-todo-list');

    if (sourceListId && sourceListId !== targetListId && onMoveTasksToList) {
      onMoveTasksToList(sourceListId, targetListId);
    }

    setDragOverListId(null);
  };

  const handleCreateList = () => {
    if (newListName.trim()) {
      onCreateList(newListName.trim(), selectedColor);
      setNewListName('');
      setSelectedColor(PRESET_COLORS[0]);
      setIsCreating(false);
    }
  };

  const handleCancelCreate = () => {
    setNewListName('');
    setSelectedColor(PRESET_COLORS[0]);
    setIsCreating(false);
  };

  return (
    <div className="p-4">
      {/* Task Lists */}
      <div className="space-y-1">
        {todoLists.map((list) => {
          const isOpen = openListIds?.includes(list.id);
          return (
            <div
              key={list.id}
              className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                selectedListId === list.id
                  ? 'bg-[var(--glide-blue-10)] border border-[var(--glide-blue-20)]'
                  : 'hover:bg-[var(--muted)]'
              } ${
                dragOverListId === list.id
                  ? 'ring-2 ring-[var(--glide-blue)] ring-opacity-50 bg-[var(--glide-blue-10)]'
                  : ''
              } ${
                isOpen ? 'bg-green-50 border border-green-200' : ''
              }`}
              onClick={() => onSelectList(list.id)}
              onDoubleClick={() => onDoubleClickList?.(list.id)}
              draggable={!isOpen}
              onDragStart={(e) => handleDragStart(e, list.id)}
              onDragOver={(e) => handleDragOver(e, list.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, list.id)}
              title={isOpen
                ? "This list is already open as a column"
                : "Click to select, double-click to open, or drag to content area"
              }
            >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div
                className={`transition-opacity ${
                  isOpen
                    ? 'opacity-30'
                    : 'opacity-0 group-hover:opacity-100'
                }`}
                title={isOpen
                  ? "List is already open as a column"
                  : "Drag to content area to open multiple lists"
                }
              >
                <GripVertical className={`h-4 w-4 ${
                  isOpen ? 'text-gray-300' : 'text-[var(--text-secondary)]'
                }`} />
              </div>
              <div
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: list.color }}
              />
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className={`font-medium truncate ${
                  selectedListId === list.id
                    ? 'text-[var(--glide-blue)]'
                    : 'text-[var(--primary-color)]'
                }`}>
                  {list.name}
                </span>
                <div className="flex items-center gap-1">
                  {taskCounts[list.id] !== undefined && (
                    <span className="text-xs text-[var(--secondary-color)] bg-[var(--muted)] px-2 py-0.5 rounded-full">
                      {taskCounts[list.id]}
                    </span>
                  )}
                  {isOpen && (
                    <div
                      className="flex items-center gap-1 text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full"
                      title="List is open as a column"
                    >
                      <Columns className="w-3 h-3" />
                      <span>Open</span>
                    </div>
                  )}
                </div>
              </div>
              {dragOverListId === list.id && (
                <span className="text-xs text-[var(--glide-blue)] font-medium">
                  Drop to move tasks here
                </span>
              )}
            </div>
            
            {!list.isDefault && (
              <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingListId(list.id);
                  }}
                  className="p-1 text-[var(--text-secondary)] hover:text-[var(--glide-blue)] transition-colors"
                  title="More options"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
          );
        })}
      </div>

      {/* Create New List */}
      {isCreating ? (
        <div className="mt-4 p-3 border border-[var(--border)] rounded-lg bg-[var(--muted)]">
          <div className="space-y-3">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="List name"
              className="w-full px-3 py-2 border border-[var(--border)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateList();
                if (e.key === 'Escape') handleCancelCreate();
              }}
            />
            
            {/* Color Picker */}
            <div className="flex gap-2">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={`w-6 h-6 rounded-full border-2 transition-all ${
                    selectedColor === color
                      ? 'border-gray-400 scale-110'
                      : 'border-[var(--border)] hover:border-[var(--border)]'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={handleCreateList}
                disabled={!newListName.trim()}
                className="flex items-center gap-1 px-3 py-1.5 bg-[var(--glide-blue)] text-white text-sm rounded-md hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Check className="h-3 w-3" />
                Create
              </button>
              <button
                onClick={handleCancelCreate}
                className="flex items-center gap-1 px-3 py-1.5 bg-[var(--muted)] text-[var(--text-primary)] text-sm rounded-md hover:bg-gray-300 transition-colors"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsCreating(true)}
          className="w-full mt-4 flex items-center gap-2 p-3 text-[var(--secondary-color)] hover:text-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] rounded-lg transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span className="text-sm font-medium">Create new list</span>
        </button>
      )}

      {/* Edit/Delete Menu */}
      {editingListId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-[var(--card)] rounded-lg shadow-xl p-4 w-64">
            <div className="space-y-2">
              <button
                onClick={() => {
                  // TODO: Implement edit functionality
                  setEditingListId(null);
                }}
                className="w-full flex items-center gap-2 p-2 text-left hover:bg-[var(--muted)] rounded-md transition-colors"
              >
                <Edit2 className="h-4 w-4" />
                <span className="text-sm">Rename list</span>
              </button>
              <button
                onClick={() => {
                  onDeleteList(editingListId);
                  setEditingListId(null);
                }}
                className="w-full flex items-center gap-2 p-2 text-left text-red-600 hover:bg-red-50 rounded-md transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span className="text-sm">Delete list</span>
              </button>
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setEditingListId(null)}
                className="w-full px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-md transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
