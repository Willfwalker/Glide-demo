'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Calendar, Clock, BookOpen, AlertCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface CustomPrompt {
  id: string;
  type: 'schedule' | 'preference' | 'constraint';
  title: string;
  description: string;
  days?: string[];
  priority: 'high' | 'medium' | 'low';
}

interface CustomPromptsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (prompts: CustomPrompt[]) => void;
  existingPrompts?: CustomPrompt[];
}

const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' }
];

const PROMPT_TYPES = [
  { value: 'schedule', label: 'Schedule Constraint', icon: Calendar, description: 'Days when you have limited time' },
  { value: 'preference', label: 'Study Preference', icon: BookOpen, description: 'How you prefer to study' },
  { value: 'constraint', label: 'Time Constraint', icon: Clock, description: 'Time limitations or requirements' }
];

export function CustomPromptsModal({ open, onOpenChange, onSave, existingPrompts = [] }: CustomPromptsModalProps) {
  const [prompts, setPrompts] = useState<CustomPrompt[]>(existingPrompts);
  const [editingPrompt, setEditingPrompt] = useState<CustomPrompt | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Reset when modal opens
  useEffect(() => {
    if (open) {
      setPrompts(existingPrompts);
      setEditingPrompt(null);
      setShowAddForm(false);
    }
  }, [open, existingPrompts]);

  const handleAddPrompt = () => {
    const newPrompt: CustomPrompt = {
      id: Date.now().toString(),
      type: 'schedule',
      title: '',
      description: '',
      days: [],
      priority: 'medium'
    };
    setEditingPrompt(newPrompt);
    setShowAddForm(true);
  };

  const handleSavePrompt = (prompt: CustomPrompt) => {
    if (prompt.title.trim() === '' || prompt.description.trim() === '') {
      return;
    }

    const existingIndex = prompts.findIndex(p => p.id === prompt.id);
    if (existingIndex >= 0) {
      const updatedPrompts = [...prompts];
      updatedPrompts[existingIndex] = prompt;
      setPrompts(updatedPrompts);
    } else {
      setPrompts([...prompts, prompt]);
    }

    setEditingPrompt(null);
    setShowAddForm(false);
  };

  const handleDeletePrompt = (id: string) => {
    setPrompts(prompts.filter(p => p.id !== id));
  };

  const handleSaveAll = () => {
    onSave(prompts);
    onOpenChange(false);
  };

  const getPromptTypeIcon = (type: string) => {
    const promptType = PROMPT_TYPES.find(pt => pt.value === type);
    return promptType?.icon || Calendar;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border-[var(--nav-border)] bg-[var(--white-grey)]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <BookOpen className="h-6 w-6 text-[var(--glide-blue)]" />
            <div>
              <DialogTitle className="text-xl font-semibold text-[var(--primary-color)]">Custom AI Prompts</DialogTitle>
              <p className="text-sm text-[var(--secondary-color)]">
                Help AI create better weekly plans by sharing your schedule and preferences
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Existing Prompts */}
          {prompts.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-medium text-[var(--primary-color)]">Your Custom Prompts</h3>
              {prompts.map((prompt) => {
                const IconComponent = getPromptTypeIcon(prompt.type);
                return (
                  <div key={prompt.id} className="border border-[var(--nav-border)] rounded-lg p-4 bg-[var(--card)]">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <IconComponent className="h-5 w-5 text-[var(--glide-blue)] mt-0.5" />
                        <div className="flex-1">
                          <h4 className="font-medium text-[var(--primary-color)]">{prompt.title}</h4>
                          <p className="text-sm text-[var(--secondary-color)] mt-1">{prompt.description}</p>
                          {prompt.days && prompt.days.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {prompt.days.map(day => (
                                <span key={day} className="px-2 py-1 bg-[var(--glide-blue-10)] text-[var(--glide-blue)] rounded text-xs">
                                  {DAYS_OF_WEEK.find(d => d.value === day)?.label}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs text-[var(--secondary-color)]">
                              {PROMPT_TYPES.find(pt => pt.value === prompt.type)?.label}
                            </span>
                            <span className={`px-2 py-1 rounded text-xs ${
                              prompt.priority === 'high' ? 'bg-red-50 text-red-600' :
                              prompt.priority === 'medium' ? 'bg-yellow-50 text-yellow-600' :
                              'bg-green-50 text-green-600'
                            }`}>
                              {prompt.priority} priority
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <button
                          onClick={() => {
                            setEditingPrompt(prompt);
                            setShowAddForm(true);
                          }}
                          className="p-1 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeletePrompt(prompt.id)}
                          className="p-1 text-red-500 hover:text-red-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add New Prompt Button */}
          {!showAddForm && (
            <button
              onClick={handleAddPrompt}
              className="w-full border-2 border-dashed border-[var(--nav-border)] rounded-lg p-6 text-center hover:border-[var(--glide-blue)] hover:bg-[var(--glide-blue-10)] transition-colors cursor-pointer"
            >
              <Plus className="h-6 w-6 mx-auto mb-2 text-[var(--secondary-color)]" />
              <p className="text-[var(--secondary-color)]">Add Custom Prompt</p>
            </button>
          )}

          {/* Add/Edit Form */}
          {showAddForm && editingPrompt && (
            <div className="border border-[var(--nav-border)] rounded-lg p-4 bg-[var(--card)]">
              <h4 className="font-medium text-[var(--primary-color)] mb-4">
                {prompts.find(p => p.id === editingPrompt.id) ? 'Edit Prompt' : 'Add New Prompt'}
              </h4>
              
              <div className="space-y-4">
                {/* Prompt Type */}
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">Type</label>
                  <div className="grid grid-cols-1 gap-2">
                    {PROMPT_TYPES.map((type) => {
                      const IconComponent = type.icon;
                      return (
                        <button
                          key={type.value}
                          onClick={() => setEditingPrompt({ ...editingPrompt, type: type.value as any })}
                          className={`flex items-center gap-3 p-3 rounded-lg border transition-colors text-left cursor-pointer ${
                            editingPrompt.type === type.value
                              ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                              : 'border-[var(--nav-border)] hover:border-[var(--glide-blue)]'
                          }`}
                        >
                          <IconComponent className="h-5 w-5 text-[var(--glide-blue)]" />
                          <div>
                            <p className="font-medium text-[var(--primary-color)]">{type.label}</p>
                            <p className="text-sm text-[var(--secondary-color)]">{type.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">Title</label>
                  <input
                    type="text"
                    value={editingPrompt.title}
                    onChange={(e) => setEditingPrompt({ ...editingPrompt, title: e.target.value })}
                    placeholder="e.g., Soccer practice schedule"
                    className="w-full px-3 py-2 border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">Description</label>
                  <textarea
                    value={editingPrompt.description}
                    onChange={(e) => setEditingPrompt({ ...editingPrompt, description: e.target.value })}
                    placeholder="e.g., I have soccer practice on Monday, Tuesday, and Wednesday from 4-6 PM, so please schedule lighter homework on those days"
                    rows={3}
                    className="w-full px-3 py-2 border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none"
                  />
                </div>

                {/* Days (for schedule type) */}
                {editingPrompt.type === 'schedule' && (
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">Days Affected</label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => (
                        <button
                          key={day.value}
                          onClick={() => {
                            const days = editingPrompt.days || [];
                            const newDays = days.includes(day.value)
                              ? days.filter(d => d !== day.value)
                              : [...days, day.value];
                            setEditingPrompt({ ...editingPrompt, days: newDays });
                          }}
                          className={`px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                            (editingPrompt.days || []).includes(day.value)
                              ? 'bg-[var(--glide-blue)] text-white'
                              : 'bg-[var(--light-grey)] text-[var(--secondary-color)] hover:bg-[var(--glide-blue-10)]'
                          }`}
                        >
                          {day.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Priority */}
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">Priority</label>
                  <div className="flex gap-2">
                    {['high', 'medium', 'low'].map((priority) => (
                      <button
                        key={priority}
                        onClick={() => setEditingPrompt({ ...editingPrompt, priority: priority as any })}
                        className={`px-4 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                          editingPrompt.priority === priority
                            ? priority === 'high' ? 'bg-red-500 text-white' :
                              priority === 'medium' ? 'bg-yellow-500 text-white' :
                              'bg-green-500 text-white'
                            : 'bg-[var(--light-grey)] text-[var(--secondary-color)] hover:bg-[var(--glide-blue-10)]'
                        }`}
                      >
                        {priority.charAt(0).toUpperCase() + priority.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t border-[var(--nav-border)]">
                  <button
                    onClick={() => {
                      setEditingPrompt(null);
                      setShowAddForm(false);
                    }}
                    className="px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSavePrompt(editingPrompt)}
                    disabled={!editingPrompt.title.trim() || !editingPrompt.description.trim()}
                    className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Save Prompt
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Example Prompts */}
          {prompts.length === 0 && !showAddForm && (
            <div className="bg-[var(--light-grey)] rounded-lg p-4">
              <h4 className="font-medium text-[var(--primary-color)] mb-3 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Example Prompts
              </h4>
              <div className="space-y-2 text-sm text-[var(--secondary-color)]">
                <p>• &quot;I have soccer practice Mon-Wed 4-6 PM, schedule lighter homework those days&quot;</p>
                <p>• &quot;I prefer to do math homework in the morning when I&apos;m most focused&quot;</p>
                <p>• &quot;I work part-time on weekends, so please avoid heavy assignments then&quot;</p>
                <p>• &quot;I study better with shorter sessions, break large tasks into 30-minute chunks&quot;</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--nav-border)] p-4 bg-[var(--light-grey)]">
          <div className="flex justify-between items-center">
            <p className="text-sm text-[var(--secondary-color)]">
              {prompts.length} custom prompt{prompts.length !== 1 ? 's' : ''} configured
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => onOpenChange(false)}
                className="px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAll}
                className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors cursor-pointer"
              >
                Save & Use for Planning
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
