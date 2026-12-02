'use client';

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { User, Loader2 } from 'lucide-react';

interface NamePromptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (name: string) => Promise<void>;
  title?: string;
  description?: string;
}

export function NamePromptModal({
  open,
  onOpenChange,
  onSave,
  title = "Enter Your Name",
  description = "We need your name to personalize your documents. This will be used in document headers and formatting."
}: NamePromptModalProps) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleClose = () => {
    if (!loading) {
      onOpenChange(false);
      setName('');
      setError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your name');
      return;
    }

    if (trimmedName.length < 2) {
      setError('Name must be at least 2 characters long');
      return;
    }

    if (trimmedName.length > 50) {
      setError('Name must be less than 50 characters');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await onSave(trimmedName);
      handleClose();
    } catch (error) {
      console.error('Error saving name:', error);
      setError('Failed to save name. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-[var(--primary-color)]">
            <User className="w-5 h-5" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-[var(--secondary-color)]">
            {description}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
              Your Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your full name"
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              disabled={loading}
              autoFocus
              maxLength={50}
            />
            {error && (
              <p className="text-sm text-red-600 mt-1">{error}</p>
            )}
          </div>

          <DialogFooter className="flex gap-2 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-medium text-[var(--secondary-color)] bg-[var(--muted)] rounded-md hover:bg-[var(--muted)] transition-colors cursor-pointer"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[var(--glide-blue)] rounded-md hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
              disabled={loading || !name.trim()}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Name
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
