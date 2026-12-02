'use client';

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Plus, Loader2, FileText } from 'lucide-react';
import googleDocsService from '@/services/googleDocsService';

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
}

interface DocumentCreationResult {
  success: boolean;
  documentId?: string;
  documentUrl?: string;
  title?: string;
  message?: string;
  error?: string;
}

interface DocumentCreationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDocumentCreated: () => void;
  availableCourses: Course[];
  onGoogleAuthRequired?: () => void;
  useAIToolsAPI?: boolean; // Whether to use AI tools API instead of main backend
}

export function DocumentCreationModal({
  open,
  onOpenChange,
  onDocumentCreated,
  availableCourses,
  onGoogleAuthRequired,
  useAIToolsAPI = false
}: DocumentCreationModalProps) {
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!open) {
      setSelectedCourseId('');
      setDocumentTitle('');
      setError('');
    }
  }, [open]);

  const handleClose = () => {
    if (!loading) {
      onOpenChange(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedCourseId || !documentTitle.trim()) {
      setError('Please select a course and enter a document title');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // Call the appropriate document creation API
      const result = useAIToolsAPI
        ? await googleDocsService.createGenericDocumentAITools(selectedCourseId, documentTitle.trim()) as DocumentCreationResult
        : await googleDocsService.createGenericDocument(selectedCourseId, documentTitle.trim()) as DocumentCreationResult;

      if (result.success && result.documentUrl) {
        // Open the document in a new tab
        window.open(result.documentUrl, '_blank');

        // Close modal and refresh document list
        onOpenChange(false);
        onDocumentCreated();
      } else {
        throw new Error('Failed to create document');
      }
    } catch (err: any) {
      console.error('Error creating document:', err);

      // Check if this is a Google auth error (same pattern as createNotesDocument)
      const isGoogleAuthError = err && typeof err === 'object' && 'isGoogleAuthError' in err;
      if (isGoogleAuthError) {
        if (onGoogleAuthRequired) {
          onOpenChange(false); // Close this modal first
          onGoogleAuthRequired();
        } else {
          const errorMessage = err && typeof err === 'object' && 'message' in err
            ? (err as { message: string }).message
            : 'Google authentication required. Please complete authentication and try again.';
          setError(errorMessage);
        }
      } else if (err?.message?.includes('Google OAuth required') ||
          err?.message?.includes('GOOGLE_AUTH_EXPIRED') ||
          err?.message?.includes('Authentication required')) {
        if (onGoogleAuthRequired) {
          onOpenChange(false); // Close this modal first
          onGoogleAuthRequired();
        } else {
          setError('Google authentication required. Please authenticate with Google first.');
        }
      } else {
        setError(err instanceof Error ? err.message : 'Failed to create document');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-[var(--primary-color)]">
            <Plus className="w-5 h-5" />
            Create New Document
          </DialogTitle>
          <DialogDescription className="text-[var(--secondary-color)]">
            Create a new Google Doc and save it to your selected class folder.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Course Selection */}
          <div>
            <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
              Select Course *
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              disabled={loading}
              required
            >
              <option value="">Choose a course...</option>
              {availableCourses.map(course => (
                <option key={course.id} value={course.id}>
                  {course.name} {course.code ? `(${course.code})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Document Title */}
          <div>
            <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
              Document Title *
            </label>
            <input
              type="text"
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              placeholder="Enter document title..."
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--input)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              disabled={loading}
              required
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <DialogFooter className="flex gap-2 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] bg-[var(--lighter-grey)] rounded-md hover:bg-[var(--light-grey)] transition-colors cursor-pointer"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[var(--glide-blue)] rounded-md hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
              disabled={loading || !selectedCourseId || !documentTitle.trim()}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <FileText className="w-4 h-4" />
              Create Document
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
