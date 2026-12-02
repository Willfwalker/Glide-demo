'use client';

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Clock, FileText, RefreshCw, X } from 'lucide-react';

interface CacheRestoreDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onRestore: () => void;
  onDiscard: () => void;
  notesType: 'guided' | 'math';
  cacheInfo: {
    lastModified: Date | null;
    blocksCount: number;
    topic?: string;
    courseName?: string;
  };
}

export function CacheRestoreDialog({
  isOpen,
  onClose,
  onRestore,
  onDiscard,
  notesType,
  cacheInfo
}: CacheRestoreDialogProps) {
  const formatTimeAgo = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-blue-600" />
            Restore Previous Work?
          </DialogTitle>
          <DialogDescription>
            We found unsaved {notesType} notes from a previous session.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Cache Info */}
          <div className="bg-[var(--muted)] rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Clock className="w-4 h-4" />
              <span>
                Last modified: {cacheInfo.lastModified ? formatTimeAgo(cacheInfo.lastModified) : 'Unknown'}
              </span>
            </div>
            
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <FileText className="w-4 h-4" />
              <span>{cacheInfo.blocksCount} block{cacheInfo.blocksCount !== 1 ? 's' : ''}</span>
            </div>

            {cacheInfo.topic && (
              <div className="text-sm text-[var(--text-primary)]">
                <span className="font-medium">Topic:</span> {cacheInfo.topic}
              </div>
            )}

            {cacheInfo.courseName && (
              <div className="text-sm text-[var(--text-primary)]">
                <span className="font-medium">Course:</span> {cacheInfo.courseName}
              </div>
            )}
          </div>

          {/* Warning */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-sm text-amber-800">
              <strong>Note:</strong> Restoring will replace any current work you have in progress.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={onRestore}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Restore Notes
            </button>
            
            <button
              onClick={onDiscard}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] transition-colors"
            >
              <X className="w-4 h-4" />
              Start Fresh
            </button>
          </div>

          {/* Cancel */}
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            Cancel
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
