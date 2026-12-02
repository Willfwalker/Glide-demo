import React, { useState, useEffect } from 'react';
import { LatexDocument } from '../../types/latex';
import { X, ExternalLink, Calendar, Edit3 } from 'lucide-react';

// Simple time formatting utility
const formatDistanceToNow = (date: Date): string => {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
};

interface Course {
  id: number;
  name: string;
  course_code: string;
}

interface DocumentMetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: LatexDocument | null;
  courses: Course[];
  onSave: (updates: Partial<LatexDocument>) => void;
}

export function DocumentMetadataModal({
  isOpen,
  onClose,
  document,
  courses,
  onSave,
}: DocumentMetadataModalProps) {
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Initialize form when document changes
  useEffect(() => {
    if (document) {
      setTitle(document.title);
      setCourseId(document.courseId || '');
    }
  }, [document]);

  if (!isOpen || !document) return null;

  const handleSave = async () => {
    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }

    setIsSaving(true);

    try {
      const selectedCourse = courses.find(c => c.id.toString() === courseId);
      await onSave({
        title: title.trim(),
        courseId: courseId || undefined,
        courseName: selectedCourse?.name || undefined,
      });
      onClose();
    } catch (error) {
      console.error('Error saving metadata:', error);
      alert('Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (date: any) => {
    if (!date) return 'Never';
    const timestamp = date.toDate ? date.toDate() : new Date(date);
    return formatDistanceToNow(timestamp);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[var(--card)] rounded-lg shadow-xl max-w-md w-full border border-[var(--border)]">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-[var(--text-secondary)]" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Document Settings
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1 hover:bg-[var(--muted)] rounded transition-colors"
            >
              <X className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4">
            {/* Title Input */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-[var(--background)] text-[var(--text-primary)]"
                placeholder="Document title..."
              />
            </div>

            {/* Course Selection */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Course (Optional)
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-[var(--background)] text-[var(--text-primary)]"
              >
                <option value="">Uncategorized</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id.toString()}>
                    {course.course_code ? `${course.course_code} - ${course.name}` : course.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Metadata Display */}
            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <div className="flex items-start gap-2 text-sm">
                <Calendar className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                <div>
                  <p className="text-[var(--text-tertiary)]">Created</p>
                  <p className="text-[var(--text-primary)]">
                    {formatDate(document.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 text-sm">
                <Calendar className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                <div>
                  <p className="text-[var(--text-tertiary)]">Last edited</p>
                  <p className="text-[var(--text-primary)]">
                    {formatDate(document.lastEditedAt)}
                  </p>
                </div>
              </div>

              {/* Google Drive Link */}
              {document.googleDriveUrl && (
                <div className="flex items-start gap-2 text-sm">
                  <ExternalLink className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                  <div className="flex-1">
                    <p className="text-[var(--text-tertiary)]">Google Drive</p>
                    <a
                      href={document.googleDriveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      Open in Google Docs
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-4 border-t border-[var(--border)]">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-[var(--text-primary)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving || !title.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
