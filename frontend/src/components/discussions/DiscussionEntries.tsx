'use client';

import React, { useState, memo, useEffect, useRef, useCallback } from 'react';
import { MessageCircle, ThumbsUp, MoreHorizontal, Reply, User, Download, FileText, Image as ImageIcon, Video, Music, Archive, X, UserCheck } from 'lucide-react';
import { RichTextEditor } from '../RichTextEditor';

interface DiscussionEntry {
  id: number;
  message: string;
  user_name: string;
  created_at: string;
  updated_at?: string;
  rating_sum?: number;
  rating_count?: number;
  replies?: DiscussionEntry[];
  user_id: number;
  read_state?: 'read' | 'unread';
  attachments?: Array<{
    id: number;
    display_name: string;
    filename: string;
    url: string;
    content_type: string;
    size: number;
  }>;
}

interface DiscussionEntriesProps {
  entries: DiscussionEntry[];
  loading?: boolean;
  onReply?: (entryId: number, content: string) => Promise<void>;
  onRate?: (entryId: number, rating: number) => Promise<void>;
  currentUserId?: number;
  currentUserName?: string;
}

// Memoized reply form component using RichTextEditor
const ReplyForm = memo(function ReplyForm({
  onSubmit,
  onCancel
}: {
  entryId: number;
  onSubmit: (content: string) => void;
  onCancel: () => void;
}) {
  const [content, setContent] = React.useState('');

  const handleSubmit = () => {
    if (content.trim()) {
      onSubmit(content);
      setContent(''); // Clear after submit
    }
  };

  return (
    <div className="bg-[var(--card)] border border-gray-100 rounded-2xl p-6">
      <RichTextEditor
        value={content}
        onChange={setContent}
        placeholder="Write your reply..."
        minHeight="150px"
      />
      <div className="flex items-center justify-end gap-4 mt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!content.trim()}
          className="px-6 py-2 bg-blue-600 text-white text-sm font-medium rounded-full hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-sm"
        >
          Post Reply
        </button>
      </div>
    </div>
  );
});

export function DiscussionEntries({
  entries,
  loading = false,
  onReply,
  onRate,
  currentUserId,
  currentUserName
}: DiscussionEntriesProps) {
  const [expandedReplies, setExpandedReplies] = useState<Set<number>>(new Set());
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [selectedImage, setSelectedImage] = useState<{url: string, name: string} | null>(null);
  const [showOnlyMyPosts, setShowOnlyMyPosts] = useState(false);

  // Refs to track entry elements
  const entryRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && selectedImage) {
        setSelectedImage(null);
      }
    };

    if (selectedImage) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [selectedImage]);

  // Note: Removed automatic scroll to prevent page jumping
  // Reply forms and submitted replies appear inline and are naturally visible

  // Helper function to check if entry matches current user
  const isCurrentUser = useCallback((entry: DiscussionEntry): boolean => {
    // Try to match by user_id if we have it
    if (currentUserId !== undefined && entry.user_id) {
      // Convert both to numbers for comparison
      const entryUserId = typeof entry.user_id === 'number' ? entry.user_id : parseInt(String(entry.user_id));
      const compareUserId = typeof currentUserId === 'number' ? currentUserId : parseInt(String(currentUserId));
      if (!isNaN(entryUserId) && !isNaN(compareUserId) && entryUserId === compareUserId) {
        return true;
      }
    }

    // Fallback to matching by user name (case-insensitive contains check)
    if (currentUserName && entry.user_name) {
      const entryName = entry.user_name.toLowerCase().trim();
      const userName = currentUserName.toLowerCase().trim();
      // Check if either name contains the other (handles partial matches)
      if (entryName.includes(userName) || userName.includes(entryName)) {
        return true;
      }
    }

    return false;
  }, [currentUserId, currentUserName]);

  // Helper function to check if entry or its replies contain user's posts
  const entryContainsUserPost = useCallback((entry: DiscussionEntry): boolean => {
    // Check if this entry is by the current user
    if (isCurrentUser(entry)) return true;

    // Recursively check replies
    if (entry.replies && entry.replies.length > 0) {
      return entry.replies.some(reply => entryContainsUserPost(reply));
    }

    return false;
  }, [isCurrentUser]);

  // Filter entries based on showOnlyMyPosts
  const filteredEntries = useCallback(() => {
    if (!showOnlyMyPosts) return entries;
    return entries.filter(entry => entryContainsUserPost(entry));
  }, [entries, showOnlyMyPosts, entryContainsUserPost]);

  // Count user's posts and replies
  const countUserPosts = useCallback(() => {
    let count = 0;
    const countRecursive = (entry: DiscussionEntry) => {
      if (isCurrentUser(entry)) count++;
      if (entry.replies) {
        entry.replies.forEach(reply => countRecursive(reply));
      }
    };
    entries.forEach(entry => countRecursive(entry));
    return count;
  }, [entries, isCurrentUser]);

  const toggleReplies = (entryId: number) => {
    const newExpanded = new Set(expandedReplies);
    if (newExpanded.has(entryId)) {
      newExpanded.delete(entryId);
    } else {
      newExpanded.add(entryId);
    }
    setExpandedReplies(newExpanded);
  };

  const handleReplySubmit = async (entryId: number, content: string) => {
    if (!content.trim() || !onReply) return;

    try {
      await onReply(entryId, content);
      setReplyingTo(null);
      // Expand the replies if not already expanded so user can see their new reply
      if (!expandedReplies.has(entryId)) {
        setExpandedReplies(prev => new Set(prev).add(entryId));
      }
      // Note: Removed automatic scroll to prevent page jumping
      // The reply appears inline and is naturally visible
    } catch (error) {
      console.error('Failed to submit reply:', error);
    }
  };



  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  const getFileIcon = (contentType: string) => {
    if (!contentType) return FileText; // Default for undefined/null content types
    if (contentType.startsWith('image/')) return Image;
    if (contentType.startsWith('video/')) return Video;
    if (contentType.startsWith('audio/')) return Music;
    if (contentType.includes('pdf') || contentType.includes('document') || contentType.includes('text')) return FileText;
    if (contentType.includes('zip') || contentType.includes('archive')) return Archive;
    return FileText; // Default icon
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const DiscussionEntryItem = ({ entry, isReply = false }: { entry: DiscussionEntry; isReply?: boolean }) => {
    // Callback ref to track this entry's DOM element
    const setEntryRef = useCallback((node: HTMLDivElement | null) => {
      if (node) {
        entryRefs.current.set(entry.id, node);
      } else {
        entryRefs.current.delete(entry.id);
      }
    }, [entry.id]);

    return (
      <div ref={setEntryRef} className={`${isReply ? 'ml-6 border-l-2 border-gray-100 pl-6' : ''} mb-6 [overflow-anchor:none]`}>
        <div className="bg-[var(--card)] rounded-2xl border border-gray-100 overflow-hidden">
        {/* Entry Header - Apple-like clean header */}
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              {/* Clean Avatar */}
              <div className="relative flex-shrink-0">
                <div className="w-10 h-10 bg-[var(--muted)] rounded-full flex items-center justify-center">
                  <User className="h-5 w-5 text-[var(--text-secondary)]" />
                </div>
                {entry.read_state === 'unread' && (
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border-2 border-white" title="Unread" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-medium text-[var(--text-primary)] truncate">{entry.user_name}</p>
                <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] mt-1">
                  <span className="truncate">{formatDate(entry.created_at)}</span>
                  {entry.updated_at && entry.updated_at !== entry.created_at && (
                    <span className="text-[var(--text-secondary)] ml-2">(edited)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                title="More options"
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-full cursor-pointer transition-colors"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Entry Content */}
        <div className="px-6 pb-6">
          <div
            className="discussion-content max-w-none"
            dangerouslySetInnerHTML={{ __html: entry.message }}
          />

          {/* Attachments */}
          {entry.attachments && entry.attachments.length > 0 && (
            <div className="mt-4 space-y-3">
              {entry.attachments.map((attachment) => {
                const FileIcon = getFileIcon(attachment.content_type);
                // Check both content_type and file extension for images
                const isImageByType = attachment.content_type && attachment.content_type.startsWith('image/');
                const isImageByExtension = /\.(jpg|jpeg|png|gif|bmp|webp|svg)$/i.test(attachment.filename || attachment.display_name);
                const isImage = isImageByType || isImageByExtension;

                return (
                  <div key={attachment.id} className="border border-[var(--border)] rounded-lg overflow-hidden">
                    {isImage ? (
                      // Image attachment indicator (no preview)
                      <div className="p-4 bg-[var(--muted)] cursor-pointer hover:bg-[var(--muted)] transition-colors" onClick={() => setSelectedImage({url: attachment.url, name: attachment.display_name})}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                              <ImageIcon className="h-5 w-5 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {attachment.display_name}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {formatFileSize(attachment.size)} • Click to view
                              </p>
                            </div>
                          </div>
                          <a
                            href={attachment.url}
                            download={attachment.filename}
                            className="ml-3 p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-lg cursor-pointer transition-colors"
                            title="Download"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      // File attachment
                      <div className="p-4 bg-[var(--muted)]">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-[var(--muted)] rounded-lg flex items-center justify-center">
                              <FileIcon className="h-5 w-5 text-[var(--text-secondary)]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {attachment.display_name}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {formatFileSize(attachment.size)}
                              </p>
                            </div>
                          </div>
                          <a
                            href={attachment.url}
                            download={attachment.filename}
                            className="ml-3 p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-lg cursor-pointer transition-colors"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Entry Actions - Apple-like clean actions */}
        <div className="px-6 py-4 border-t border-gray-50 bg-[var(--muted)]/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              {/* Reply Button */}
              {onReply && (
                <button
                  type="button"
                  onClick={() => setReplyingTo(replyingTo === entry.id ? null : entry.id)}
                  className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <Reply className="h-4 w-4" />
                  <span>Reply</span>
                </button>
              )}

              {/* Replies Count */}
              {entry.replies && entry.replies.length > 0 && (
                <button
                  type="button"
                  onClick={() => toggleReplies(entry.id)}
                  className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {entry.replies.length} {entry.replies.length === 1 ? 'reply' : 'replies'}
                  </span>
                </button>
              )}
            </div>

            {/* Rating */}
            {entry.rating_sum !== undefined && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRate?.(entry.id, 1)}
                  className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <ThumbsUp className="h-4 w-4" />
                  <span className="text-[var(--text-secondary)]">{entry.rating_sum || 0}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reply Form */}
      {replyingTo === entry.id && (
        <div className="mt-3 ml-4 [overflow-anchor:none]">
          <ReplyForm
            entryId={entry.id}
            onSubmit={(content) => handleReplySubmit(entry.id, content)}
            onCancel={() => setReplyingTo(null)}
          />
        </div>
      )}

      {/* Replies - Now recursive with onReply support */}
      {entry.replies && expandedReplies.has(entry.id) && (
        <div className="mt-4 animate-in slide-in-from-top-2 duration-300">
          {entry.replies.map((reply) => (
            <DiscussionEntryItem key={reply.id} entry={reply} isReply={true} />
          ))}
        </div>
      )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-[var(--card)] rounded-xl border border-[var(--border)] shadow-sm overflow-hidden">
            <div className="animate-pulse">
              {/* Header skeleton */}
              <div className="px-6 py-4 border-b border-gray-100">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-gray-300 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-300 rounded w-32" />
                    <div className="h-3 bg-gray-300 rounded w-20" />
                  </div>
                </div>
              </div>

              {/* Content skeleton */}
              <div className="px-6 py-5 space-y-3">
                <div className="h-4 bg-gray-300 rounded w-full" />
                <div className="h-4 bg-gray-300 rounded w-5/6" />
                <div className="h-4 bg-gray-300 rounded w-3/4" />
              </div>

              {/* Actions skeleton */}
              <div className="px-6 py-4 border-t border-gray-100 bg-[var(--muted)]/50">
                <div className="flex items-center gap-6">
                  <div className="h-8 bg-gray-300 rounded-lg w-16" />
                  <div className="h-8 bg-gray-300 rounded-lg w-20" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-16">
        <div className="bg-[var(--muted)] rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6">
          <MessageCircle className="h-10 w-10 text-[var(--text-secondary)]" />
        </div>
        <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
          No Discussion Posts Yet
        </h3>
        <p className="text-[var(--text-secondary)] text-lg max-w-md mx-auto">
          Be the first to start the conversation! Share your thoughts and engage with your classmates.
        </p>
      </div>
    );
  }

  const displayedEntries = filteredEntries();
  const userPostCount = countUserPosts();

  return (
    <>
      {/* Filter Button - Always show if we have entries, let user decide */}
      {entries.length > 0 && (currentUserId || currentUserName) && (
        <div className="mb-6">
          <button
            type="button"
            onClick={() => setShowOnlyMyPosts(!showOnlyMyPosts)}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-medium transition-all cursor-pointer min-w-[180px] ${
              showOnlyMyPosts
                ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700'
                : 'bg-[var(--card)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--muted)]'
            }`}
          >
            <UserCheck className="h-4 w-4 flex-shrink-0" />
            <span className="whitespace-nowrap">
              {showOnlyMyPosts ? 'Show All Posts' : `My Responses (${userPostCount})`}
            </span>
          </button>
        </div>
      )}

      {displayedEntries.length === 0 && showOnlyMyPosts ? (
        <div className="text-center py-16">
          <div className="bg-[var(--muted)] rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6">
            <UserCheck className="h-10 w-10 text-[var(--text-secondary)]" />
          </div>
          <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
            No Posts Found
          </h3>
          <p className="text-[var(--text-secondary)] text-lg max-w-md mx-auto">
            You haven&apos;t posted any responses or replies in this discussion yet.
          </p>
        </div>
      ) : (
        <div className="space-y-6 [overflow-anchor:none]">
          {displayedEntries.map((entry) => (
            <DiscussionEntryItem key={entry.id} entry={entry} />
          ))}
        </div>
      )}

      {/* Image Modal Window */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-8"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-[var(--border)] bg-[var(--card)]">
              <h3 className="text-xl font-semibold text-[var(--text-primary)] truncate pr-4">
                {selectedImage.name}
              </h3>
              <div className="flex items-center gap-3">
                {/* Download button */}
                <a
                  href={selectedImage.url}
                  download={selectedImage.name}
                  className="p-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] rounded-xl transition-colors"
                  title="Download"
                >
                  <Download className="h-5 w-5" />
                </a>
                {/* Close button */}
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  className="p-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] rounded-xl transition-colors"
                  title="Close (ESC)"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 flex items-center justify-center p-8 bg-[var(--muted)] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedImage.url}
                alt={selectedImage.name}
                className="max-w-full max-h-full object-contain rounded-xl shadow-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
