'use client';

import React, { useState, useEffect } from 'react';
import { X, FileText, Calendar, Hash, Loader2 } from 'lucide-react';
import { getDocumentContent } from '@/services/api';
import {
  Dialog,
  DialogContent,
  DialogOverlay,
  DialogPortal,
} from '@/components/ui/dialog';

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  dueDate?: string;
  points?: number;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}

interface DocumentDetailsModalProps {
  document: Document | null;
  onClose: () => void;
}

export function DocumentDetailsModal({ document, onClose }: DocumentDetailsModalProps) {
  const [documentContent, setDocumentContent] = useState<string | null>(null);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);

  // Fetch document content when modal opens
  useEffect(() => {
    if (document) {
      // Reset state when document changes
      setDocumentContent(null);
      setContentError(null);

      // Check if document already has content
      if (document.content && document.content.trim() && document.content !== document.name) {
        setDocumentContent(document.content);
      } else {
        fetchDocumentContent();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id]);

  const fetchDocumentContent = async () => {
    if (!document) return;

    setIsLoadingContent(true);
    setContentError(null);

    try {
      const response = await getDocumentContent(document.id) as any;

      if (response.success && response.content) {
        setDocumentContent(response.content);
      } else {
        console.warn('No content in response:', response);
        setContentError('No content available for this document');
      }
    } catch (error) {
      console.error('Error fetching document content:', error);
      setContentError('Failed to load document content');
    } finally {
      setIsLoadingContent(false);
    }
  };

  if (!document) return null;

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getDocumentTypeLabel = (type: string) => {
    const typeMap: Record<string, string> = {
      'note': 'Note',
      'material': 'Material',
      'lecture_notes': 'Lecture Notes',
      'guided_notes': 'Guided Notes',
      'math_notes': 'Math Notes',
      'assignment': 'Assignment',
      'study_guide': 'Study Guide',
      'practice_quiz': 'Practice Quiz'
    };
    return typeMap[type] || type;
  };

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogContent className="max-w-3xl w-full max-h-[90vh] overflow-hidden p-0 bg-[var(--white-grey)] border-[var(--nav-border)]">
          {/* Header */}
          <div className="p-6 border-b border-[var(--nav-border)] flex items-start justify-between bg-[var(--card)]">
            <div className="flex items-start gap-3 flex-1">
              <div className="w-10 h-10 bg-[var(--glide-blue-10)] rounded-lg flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-[var(--glide-blue)]" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-semibold text-[var(--primary-color)] break-words">
                  {document.name}
                </h2>
                <p className="text-sm text-[var(--secondary-color)] mt-1">
                  {document.courseName}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="ml-4 p-2 hover:bg-[var(--muted)] rounded-lg transition-colors flex-shrink-0 absolute top-4 right-4"
              aria-label="Close modal"
            >
              <X className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 bg-[var(--white-grey)]">
            {/* Metadata */}
            <div className="bg-[var(--card)] rounded-lg p-4 mb-4 border border-[var(--nav-border)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-sm">
                <Hash className="w-4 h-4 text-[var(--secondary-color)]" />
                <span className="text-[var(--secondary-color)]">Type:</span>
                <span className="font-medium text-[var(--primary-color)]">
                  {getDocumentTypeLabel(document.type)}
                </span>
              </div>

              {document.createdDate && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="w-4 h-4 text-[var(--secondary-color)]" />
                  <span className="text-[var(--secondary-color)]">Created:</span>
                  <span className="font-medium text-[var(--primary-color)]">
                    {formatDate(document.createdDate)}
                  </span>
                </div>
              )}

              {document.dueDate && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="w-4 h-4 text-[var(--secondary-color)]" />
                  <span className="text-[var(--secondary-color)]">Due:</span>
                  <span className="font-medium text-[var(--primary-color)]">
                    {formatDate(document.dueDate)}
                  </span>
                </div>
              )}

              {document.points !== undefined && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-[var(--secondary-color)]">Points:</span>
                  <span className="font-medium text-[var(--primary-color)]">
                    {document.points}
                  </span>
                </div>
              )}

              {document.wordCount && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-[var(--secondary-color)]">Word Count:</span>
                  <span className="font-medium text-[var(--primary-color)]">
                    {document.wordCount.toLocaleString()}
                  </span>
                </div>
              )}

              {document.size && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-[var(--secondary-color)]">Size:</span>
                  <span className="font-medium text-[var(--primary-color)]">
                    {(document.size / 1024).toFixed(1)} KB
                  </span>
                </div>
              )}
            </div>
            </div>

            {/* Description */}
            {document.description && (
              <div className="mb-4 bg-[var(--card)] rounded-lg p-4 border border-[var(--nav-border)]">
                <h3 className="text-sm font-semibold text-[var(--primary-color)] mb-2">
                  Description
                </h3>
                <p className="text-sm text-[var(--secondary-color)] leading-relaxed">
                  {document.description}
                </p>
              </div>
            )}

            {/* Content Preview */}
            <div className="bg-[var(--card)] rounded-lg p-4 border border-[var(--nav-border)]">
              <h3 className="text-sm font-semibold text-[var(--primary-color)] mb-3">
                Content Preview
              </h3>
              {isLoadingContent ? (
                <div className="bg-[var(--white-grey)] rounded-lg p-8 border border-[var(--nav-border)] flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-[var(--glide-blue)] animate-spin mr-2" />
                  <span className="text-sm text-[var(--secondary-color)]">Loading content...</span>
                </div>
              ) : contentError ? (
                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <p className="text-sm text-red-600">{contentError}</p>
                </div>
              ) : documentContent ? (
                <div className="bg-[var(--white-grey)] rounded-lg p-4 border border-[var(--nav-border)] max-h-96 overflow-y-auto">
                  <pre className="text-sm text-[var(--secondary-color)] whitespace-pre-wrap font-sans leading-relaxed">
                    {documentContent.length > 5000
                      ? documentContent.substring(0, 5000) + '...\n\n[Content truncated - full content available in chat]'
                      : documentContent
                    }
                  </pre>
                </div>
              ) : (
                <div className="bg-[var(--white-grey)] rounded-lg p-4 border border-[var(--nav-border)]">
                  <p className="text-sm text-[var(--secondary-color)]">No content available</p>
                </div>
              )}
            </div>

            {/* URL for materials */}
            {document.url && (
              <div className="mt-4 bg-[var(--card)] rounded-lg p-4 border border-[var(--nav-border)]">
                <h3 className="text-sm font-semibold text-[var(--primary-color)] mb-2">
                  Link
                </h3>
                <a
                  href={document.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[var(--glide-blue)] hover:underline break-all"
                >
                  {document.url}
                </a>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-[var(--nav-border)] bg-[var(--card)] flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Close
            </button>
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}

