'use client';

import React, { useState, useEffect } from 'react';
import { X, Link, Globe, Copy, Check, Loader2 } from 'lucide-react';
import { type FlashcardSet, shareFlashcardSet, extractSchoolName } from '@/services/flashcardSetsService';
import { getCanvasCredentials } from '@/services/api';

interface ShareFlashcardModalProps {
  isOpen: boolean;
  onClose: () => void;
  set: FlashcardSet | null;
  userId: string;
  userName: string;
  onShareStatusChange?: () => void;
}

export const ShareFlashcardModal: React.FC<ShareFlashcardModalProps> = ({
  isOpen,
  onClose,
  set,
  userId,
  userName,
  onShareStatusChange
}) => {
  const [copied, setCopied] = useState(false);
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  // When modal opens, check if we need to share the set
  useEffect(() => {
    if (!isOpen || !set || !userId) {
      setShareCode(null);
      setCopied(false);
      return;
    }

    // If already shared, use existing code
    if (set.shareCode) {
      setShareCode(set.shareCode);
      return;
    }

    // Otherwise, share the set now
    const doShare = async () => {
      setIsSharing(true);
      try {
        const creds = await getCanvasCredentials(userId);
        const schoolName = extractSchoolName(creds?.canvasUrl || '');
        const code = await shareFlashcardSet(userId, set.id, userName, schoolName, 'public');
        setShareCode(code);
        onShareStatusChange?.();
      } catch (error) {
        console.error('Error sharing set:', error);
      } finally {
        setIsSharing(false);
      }
    };

    doShare();
  }, [isOpen, set, userId, userName, onShareStatusChange]);

  if (!isOpen || !set) return null;

  const shareUrl = shareCode
    ? `${window.location.origin}/study-center/flashcard-maker/shared/${shareCode}`
    : '';

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Error copying link:', error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-[var(--card)] rounded-2xl w-full max-w-md shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Share Set</h2>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[var(--muted)] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Set info */}
          <div className="bg-[var(--muted)] rounded-xl p-3">
            <p className="font-medium text-[var(--text-primary)]">{set.title}</p>
            <p className="text-sm text-[var(--text-secondary)]">{set.cardCount} cards · {set.courseName}</p>
          </div>

          {/* Public notice */}
          <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl text-sm text-[var(--glide-blue)]">
            <Globe className="w-4 h-4 flex-shrink-0" />
            <span>This set is visible to everyone in the library</span>
          </div>

          {/* Share link section */}
          {shareUrl ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[var(--text-primary)]">Share link</p>
              <div className="flex gap-2">
                <div className="flex-1 bg-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] truncate">
                  {shareUrl}
                </div>
                <button
                  onClick={handleCopyLink}
                  className="px-3 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-4 text-[var(--text-secondary)] text-sm">
              {isSharing ? (
                <>
                  <Loader2 className="w-8 h-8 mx-auto mb-2 text-[var(--glide-blue)] animate-spin" />
                  <p>Generating share link...</p>
                </>
              ) : (
                <>
                  <Link className="w-8 h-8 mx-auto mb-2 text-[var(--text-tertiary)]" />
                  <p>Could not generate share link. Please try again.</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
