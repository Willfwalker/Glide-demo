'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Save,
  Loader2,
  BookOpen
} from 'lucide-react';

interface FlashcardInput {
  id: string;
  front: string;
  back: string;
}

interface ManualFlashcardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (flashcards: FlashcardInput[]) => Promise<void>;
}

export const ManualFlashcardModal: React.FC<ManualFlashcardModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [flashcards, setFlashcards] = useState<FlashcardInput[]>([
    { id: '1', front: '', back: '' }
  ]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (isOpen) {
      // Reset form when modal opens
      setFlashcards([{ id: '1', front: '', back: '' }]);
      setErrors({});
      setSaving(false);
      // Lock body scroll
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const addFlashcard = () => {
    const newId = (flashcards.length + 1).toString();
    setFlashcards([...flashcards, { id: newId, front: '', back: '' }]);
  };

  const removeFlashcard = (id: string) => {
    if (flashcards.length > 1) {
      setFlashcards(flashcards.filter(card => card.id !== id));
    }
  };

  const updateFlashcard = (id: string, field: 'front' | 'back', value: string) => {
    setFlashcards(flashcards.map(card =>
      card.id === id ? { ...card, [field]: value } : card
    ));

    // Clear error for this field
    const errorKey = `${id}-${field}`;
    if (errors[errorKey]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[errorKey];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    flashcards.forEach(card => {
      if (!card.front.trim()) {
        newErrors[`${card.id}-front`] = 'Front side is required';
      }
      if (!card.back.trim()) {
        newErrors[`${card.id}-back`] = 'Back side is required';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setSaving(true);
    try {
      await onSave(flashcards);
      onClose();
    } catch (error) {
      console.error('Error saving flashcards:', error);
      setErrors({ general: 'Failed to save flashcards. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (!saving) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--card)] rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-[var(--border)]">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-[var(--primary-color)]">
                Create Flashcards
              </h2>
              <p className="text-sm text-[var(--secondary-color)] hidden sm:block">
                Add flashcards manually to your collection
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={saving}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* General Error */}
          {errors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-sm">{errors.general}</p>
            </div>
          )}

          {/* Flashcards */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-[var(--primary-color)]">
              Flashcards ({flashcards.length})
            </h3>

            {flashcards.map((card, index) => (
              <div key={card.id} className="border border-[var(--border)] rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-[var(--primary-color)]">
                    Card {index + 1}
                  </h4>
                  {flashcards.length > 1 && (
                    <button
                      onClick={() => removeFlashcard(card.id)}
                      disabled={saving}
                      className="p-1 text-red-500 hover:text-red-700 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-1">
                      Front (Question) *
                    </label>
                    <textarea
                      value={card.front}
                      onChange={(e) => updateFlashcard(card.id, 'front', e.target.value)}
                      placeholder="Enter the question or term..."
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none ${
                        errors[`${card.id}-front`] ? 'border-red-300' : 'border-[var(--border)]'
                      }`}
                      rows={2}
                      maxLength={550}
                      disabled={saving}
                    />
                    {errors[`${card.id}-front`] && (
                      <p className="text-red-500 text-sm mt-1">{errors[`${card.id}-front`]}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-1">
                      Back (Answer) *
                    </label>
                    <textarea
                      value={card.back}
                      onChange={(e) => updateFlashcard(card.id, 'back', e.target.value)}
                      placeholder="Enter the answer or definition..."
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none ${
                        errors[`${card.id}-back`] ? 'border-red-300' : 'border-[var(--border)]'
                      }`}
                      rows={2}
                      maxLength={550}
                      disabled={saving}
                    />
                    {errors[`${card.id}-back`] && (
                      <p className="text-red-500 text-sm mt-1">{errors[`${card.id}-back`]}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Add Card bar at the bottom */}
            <button
              onClick={addFlashcard}
              disabled={saving}
              className="w-full py-3 border-2 border-dashed border-[var(--border)] rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--glide-blue)] hover:text-[var(--glide-blue)] hover:bg-blue-50/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Add Card
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-end space-y-3 sm:space-y-0 sm:space-x-3 p-4 sm:p-6 border-t border-[var(--border)]">
          <button
            onClick={handleClose}
            disabled={saving}
            className="w-full sm:w-auto px-4 py-2 border border-[var(--border)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || flashcards.length === 0}
            className="w-full sm:w-auto flex items-center justify-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Flashcards
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
