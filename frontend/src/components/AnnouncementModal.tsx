'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ExternalLink, Flag } from 'lucide-react';
import { useRouter } from 'next/navigation';

// Helper function to strip HTML tags and decode HTML entities
function stripHtml(html: string): string {
  if (!html) return '';
  
  // Create a temporary element to decode HTML entities
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  
  // Get text content which strips HTML tags
  const text = tmp.textContent || tmp.innerText || '';
  
  // Clean up extra whitespace
  return text.trim().replace(/\s+/g, ' ');
}

interface Announcement {
  id: number;
  title: string;
  message?: string;
  html?: string;
  posted_at?: string;
  delayed_post_at?: string;
  context_code?: string;
  course_id?: number;
  context_name?: string;
  course_name?: string;
  course_code?: string;
  author?: {
    display_name?: string;
    avatar_image_url?: string;
  };
  attachments?: Array<{
    id: number;
    display_name: string;
    filename: string;
    url: string;
    content_type: string;
    size: number;
  }>;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
}

interface FavoriteCourse {
  id: number;
  color?: string;
  displayName?: string;
}

interface AnnouncementModalProps {
  announcement: Announcement | null;
  isOpen: boolean;
  onClose: () => void;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
}

export function AnnouncementModal({ announcement, isOpen, onClose, courses = [], favoriteCourses = [] }: AnnouncementModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Ensure component is mounted before rendering portal
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle escape key press
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Handle click outside modal
  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  // Handle view in course click
  const handleViewInCourse = () => {
    if (announcement?.course_id) {
      router.push(`/courses/${announcement.course_id}/announcements`);
      onClose();
    }
  };

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      console.error('Error formatting date:', e);
      return '';
    }
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (!isOpen || !announcement || !mounted) return null;

  // Extract course name using the same logic as assignments
  // Priority: custom display name > course name > course code > fallback
  const getCourseDisplayName = () => {
    // First check for custom display name in favorites
    if (announcement.course_id && favoriteCourses.length > 0) {
      const favorite = favoriteCourses.find(fav => fav.id === announcement.course_id);
      if (favorite?.displayName) {
        return favorite.displayName;
      }
    }

    // Then try to find the course in the courses array using course_id
    if (announcement.course_id && courses.length > 0) {
      const course = courses.find(c => c.id === announcement.course_id);
      if (course) {
        return course.name || course.course_code;
      }
    }

    // Fallback to announcement data
    return announcement.course_name ||
           announcement.course_code ||
           announcement.context_name ||
           (announcement.context_code ?
             announcement.context_code.replace('course_', 'Course ') :
             'Unknown Course');
  };

  const courseName = getCourseDisplayName();

  const postedDate = formatDate(announcement.posted_at);

  // Render modal using portal to escape parent container constraints
  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9999] flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] rounded-lg shadow-xl w-[90vw] max-w-4xl h-[80vh] max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <div className="flex items-center space-x-3">
            <Flag className="w-5 h-5 text-[var(--glide-blue)]" />
            <h3 className="text-lg font-semibold text-[var(--primary-color)]" title={stripHtml(announcement.title)}>
              {stripHtml(announcement.title)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Close announcement"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="overflow-y-auto flex-1 p-4">
            {/* Course and Date Info */}
            <div className="mb-4 p-3 bg-[var(--muted)] rounded-lg">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
                <span className="font-medium text-[var(--primary-color)]">{courseName}</span>
                {postedDate && (
                  <>
                    <span className="hidden sm:inline text-[var(--text-secondary)]">•</span>
                    <span className="text-[var(--secondary-color)]">{postedDate}</span>
                  </>
                )}
                {announcement.author?.display_name && (
                  <>
                    <span className="hidden sm:inline text-[var(--text-secondary)]">•</span>
                    <span className="text-[var(--secondary-color)]">by {announcement.author.display_name}</span>
                  </>
                )}
              </div>
            </div>

            {/* Announcement Content */}
            <div className="prose max-w-none">
              {announcement.html ? (
                <div
                  className="announcement-content"
                  dangerouslySetInnerHTML={{ __html: announcement.html }}
                />
              ) : announcement.message ? (
                <div
                  className="announcement-content"
                  dangerouslySetInnerHTML={{ __html: announcement.message }}
                />
              ) : (
                <p className="text-[var(--text-secondary)]">No content available</p>
              )}
            </div>

            {/* Attachments */}
            {announcement.attachments && announcement.attachments.length > 0 && (
              <div className="mt-6 pt-6 border-t border-[var(--border)]">
                <h4 className="text-sm font-semibold text-[var(--primary-color)] mb-3">Attachments</h4>
                <div className="space-y-2">
                  {announcement.attachments.map((attachment) => (
                    <a
                      key={attachment.id}
                      href={attachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center p-3 bg-[var(--muted)] rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[var(--primary-color)] truncate">
                          {attachment.display_name || attachment.filename}
                        </div>
                        <div className="text-xs text-[var(--secondary-color)]">
                          {formatFileSize(attachment.size)} • {attachment.content_type}
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[var(--text-secondary)] ml-2 flex-shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fixed Footer with View in Course Button */}
          {announcement.course_id && (
            <div className="border-t border-[var(--border)] p-4 bg-[var(--muted)]">
              <button
                type="button"
                onClick={handleViewInCourse}
                className="w-full px-4 py-2 text-sm font-medium text-white bg-[var(--glide-blue)] rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                View in Course
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
