'use client';

import React, { useState, useEffect } from 'react';
import { X, Loader2, Globe } from 'lucide-react';
import {
  updateFlashcardSet,
  type FlashcardSetWithCards
} from '@/services/flashcardSetsService';

interface EditSetModalProps {
  isOpen: boolean;
  onClose: () => void;
  set: FlashcardSetWithCards | null;
  userId: string;
  onUpdate: () => void;
}

export const EditSetModal: React.FC<EditSetModalProps> = ({
  isOpen,
  onClose,
  set,
  userId,
  onUpdate
}) => {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen && set) {
      setName(set.title);
    }
  }, [isOpen, set]);

  if (!isOpen || !set) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !userId) return;

    try {
      setLoading(true);

      // Update the set title if changed
      if (name !== set.title) {
        await updateFlashcardSet(userId, set.id, { title: name });
      }

      onUpdate();
      onClose();
    } catch (error) {
      console.error('Error updating set:', error);
      alert('Failed to update set. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-[var(--card)] rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">Edit Set</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[var(--muted)] rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Set Title
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Chapter 1: Introduction"
              className="w-full px-4 py-3 border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent outline-none transition-all"
              autoFocus
            />
          </div>

          {/* Public notice */}
          <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl text-sm text-[var(--glide-blue)]">
            <Globe className="w-4 h-4 flex-shrink-0" />
            <span>This set is shared with the community in the library</span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-xl transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || loading}
              className="flex items-center px-6 py-2.5 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
