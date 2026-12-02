'use client';

import React, { useState, useEffect } from 'react';
import { Send, Paperclip } from 'lucide-react';
import { RichTextEditor } from '../RichTextEditor';

interface DiscussionEntryComposerProps {
  onSubmit: (content: string, attachments?: File[]) => Promise<void>;
  placeholder?: string;
  disabled?: boolean;
  initialPostRequired?: boolean;
  value?: string;
  onContentChange?: (content: string) => void;
}

export function DiscussionEntryComposer({
  onSubmit,
  placeholder = "Write your discussion post...",
  disabled = false,
  initialPostRequired = false,
  value = '',
  onContentChange
}: DiscussionEntryComposerProps) {
  const [content, setContent] = useState(value);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync with external value prop
  useEffect(() => {
    setContent(value);
  }, [value]);

  // Handle content changes
  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    onContentChange?.(newContent);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!content.trim() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(content, attachments);
      handleContentChange('');
      setAttachments([]);
    } catch (error) {
      console.error('Failed to submit discussion entry:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setAttachments(prev => [...prev, ...files]);
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="bg-[var(--card)] border border-gray-100 dark:border-[var(--border)] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5">
        <h3 className="text-lg font-medium text-[var(--text-primary)]">
          {initialPostRequired ? 'Initial Post Required' : 'New Discussion Entry'}
        </h3>

        {initialPostRequired && (
          <p className="text-sm text-orange-600 dark:text-orange-400 mt-4 bg-orange-50 dark:bg-orange-900/20 px-4 py-3 rounded-xl">
            You must post an initial response before viewing other posts
          </p>
        )}
      </div>

      {/* Content Form */}
      <form onSubmit={handleSubmit}>
        <div className="px-6 pb-6">
          {/* Rich Text Editor */}
          <RichTextEditor
            value={content}
            onChange={handleContentChange}
            placeholder={placeholder}
            disabled={disabled || isSubmitting}
            minHeight="200px"
          />

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">Attachments:</p>
              {attachments.map((file, index) => (
                <div key={index} className="flex items-center justify-between bg-[var(--muted)] p-2 rounded">
                  <span className="text-sm text-[var(--text-secondary)] truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(index)}
                    className="text-red-500 hover:text-red-700 text-sm cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-gray-50 dark:border-[var(--border)] bg-[var(--muted)]/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              {/* File Upload */}
              <label className="cursor-pointer">
                <input
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={disabled || isSubmitting}
                />
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                  <Paperclip className="h-4 w-4" />
                  Attach Files
                </div>
              </label>

              <span className="text-sm text-[var(--text-secondary)] font-light">
                {content.length} characters
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!content.trim() || disabled || isSubmitting}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white text-sm font-medium rounded-full hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:text-gray-500 dark:disabled:text-gray-400 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Posting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Post Entry
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
