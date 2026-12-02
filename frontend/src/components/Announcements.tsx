'use client';

import React, { useState } from 'react';
import { FlagIcon, MegaphoneIcon } from 'lucide-react';
import { AnnouncementModal } from './AnnouncementModal';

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

// Define the announcement interface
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

interface AnnouncementsProps {
  announcements: Announcement[];
  loading: boolean;
  disableSkeleton?: boolean;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
}

export function Announcements({
  announcements = [],
  loading = false,
  disableSkeleton = false,
  courses = [],
  favoriteCourses = []
}: AnnouncementsProps) {
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Handle announcement click
  const handleAnnouncementClick = (announcement: Announcement) => {
    setSelectedAnnouncement(announcement);
    setIsModalOpen(true);
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedAnnouncement(null);
  };
  // If loading and skeleton not disabled, show skeleton
  if (loading && !disableSkeleton) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm h-full flex flex-col">
        <div className="h-6 w-36 bg-[var(--lighter-grey)] rounded mb-4 animate-pulse"></div>
        <div className="flex-1 flex flex-col">
          <div className="space-y-3 flex-1">
            {/* Show 3 skeleton cards */}
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 animate-pulse">
                <div className="flex items-start">
                  <div className="h-8 w-8 bg-[var(--lighter-grey)] rounded-lg mr-3 flex-shrink-0"></div>
                  <div className="flex-1 min-w-0">
                    <div className="h-4 w-3/4 bg-[var(--lighter-grey)] rounded mb-2"></div>
                    <div className="h-3 w-1/2 bg-[var(--lighter-grey)] rounded mb-2"></div>
                    <div className="h-3 w-full bg-[var(--lighter-grey)] rounded mb-1"></div>
                    <div className="h-3 w-2/3 bg-[var(--lighter-grey)] rounded"></div>
                  </div>
                </div>
                <div className="flex justify-between items-center mt-3">
                  <div className="h-3 w-20 bg-[var(--lighter-grey)] rounded"></div>
                  <div className="h-3 w-16 bg-[var(--lighter-grey)] rounded"></div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-auto">
            <div className="w-full h-12 bg-[var(--lighter-grey)] rounded-lg animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  // Limit announcements to maximum of 5 items and sort by posted date (most recent first)
  const sortedAnnouncements = [...announcements].sort((a, b) => {
    const dateA = new Date(a.posted_at || 0).getTime();
    const dateB = new Date(b.posted_at || 0).getTime();
    return dateB - dateA; // Most recent first
  });

  const announcementsToDisplay = sortedAnnouncements.slice(0, 5);

  // Empty state
  const hasNoAnnouncements = announcementsToDisplay.length === 0;

  return (
    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm h-full flex flex-col">
      <h2 className="text-xl md:text-2xl font-semibold text-[var(--text-primary)] mb-4">Announcements</h2>

      <div className="flex-1 flex flex-col">
        {hasNoAnnouncements ? (
          <div className="flex flex-col items-center justify-center py-12 text-center flex-1">
            <div className="w-12 h-12 bg-[var(--white-grey)] rounded-xl flex items-center justify-center mb-4">
              <MegaphoneIcon className="h-6 w-6 text-[var(--text-tertiary)]" />
            </div>
            <h3 className="text-base font-medium text-[var(--text-primary)] mb-2">No announcements yet</h3>
            <p className="text-sm text-[var(--text-secondary)] mb-6">New announcements from your courses will appear here.</p>
          </div>
        ) : (
          <>
            {/* Announcement cards - flexible content area */}
            <div className="space-y-3 mb-4 flex-1">
              {announcementsToDisplay.map((announcement: Announcement) => (
                <AnnouncementCard
                  key={announcement.id}
                  announcement={announcement}
                  onClick={() => handleAnnouncementClick(announcement)}
                  courses={courses}
                  favoriteCourses={favoriteCourses}
                />
              ))}
            </div>

            {/* View All Announcements button - pinned to bottom */}
            <div className="mt-4 pt-2">
              <button
                type="button"
                className="w-full flex items-center justify-center py-3 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-xl transition-colors duration-200 cursor-pointer font-medium text-sm hover:bg-[var(--muted)] active:bg-[var(--muted)]"
                onClick={() => window.location.href = '/announcements'}
              >
                View All Announcements
              </button>
            </div>
          </>
        )}
      </div>

      {/* Announcement Modal */}
      <AnnouncementModal
        announcement={selectedAnnouncement}
        isOpen={isModalOpen}
        onClose={handleModalClose}
        courses={courses}
        favoriteCourses={favoriteCourses}
      />
    </div>
  );
}

// Announcement Card Component - Apple-style card design
function AnnouncementCard({
  announcement,
  onClick,
  courses = [],
  favoriteCourses = []
}: {
  announcement: Announcement;
  onClick: () => void;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
}) {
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

  // Format date with cleaner mobile-optimized format
  const formatDate = (dateString?: string) => {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      const today = new Date();
      const diffTime = today.getTime() - date.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      // If it's today, show time only
      if (date.toDateString() === today.toDateString()) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }

      // If it's yesterday
      if (diffDays === 1) {
        return 'Yesterday';
      }

      // If within a week, show day name
      if (diffDays < 7) {
        return date.toLocaleDateString([], { weekday: 'short' });
      }

      // Otherwise show date
      return date.toLocaleDateString([], {
        month: 'short',
        day: 'numeric'
      });
    } catch (e) {
      console.error('Error formatting date:', e);
      return '';
    }
  };

  const postedDate = formatDate(announcement.posted_at);

  // Function to truncate text content - optimized for mobile
  const truncateContent = (content: string, maxLength: number = 100) => {
    const textContent = stripHtml(content);

    if (textContent.length <= maxLength) {
      return textContent;
    }

    // Find a good truncation point at word boundaries
    const truncatedText = textContent.substring(0, maxLength);
    const lastSpaceIndex = truncatedText.lastIndexOf(' ');
    const finalLength = lastSpaceIndex > maxLength * 0.75 ? lastSpaceIndex : maxLength;

    return textContent.substring(0, finalLength) + '…';
  };

  // Get truncated content preview
  const getContentPreview = () => {
    const content = announcement.html || announcement.message;
    if (!content) return 'No content available';
    return truncateContent(content);
  };

  return (
    <div
      className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 hover:bg-[var(--nav-hover)] hover:shadow-md transition-all duration-200 cursor-pointer active:scale-[0.99]"
      onClick={onClick}
    >
      <div className="flex items-start">
        {/* Clean icon in subtle background */}
        <div className="w-8 h-8 bg-[var(--white-grey)] rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
          <FlagIcon className="h-4 w-4 text-[var(--text-tertiary)]" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title - Apple system style */}
          <h3 className="text-base font-medium text-[var(--text-primary)] mb-1 leading-5" title={stripHtml(announcement.title)}>
            {stripHtml(announcement.title)}
          </h3>

          {/* Course name */}
          <p className="text-sm text-[var(--text-secondary)] mb-2 leading-4">{courseName}</p>

          {/* Content preview */}
          <div className="text-sm text-[var(--text-secondary)] leading-5 mb-3">
            <p className="line-clamp-2">{getContentPreview()}</p>
          </div>

          {/* Bottom row - Author and date */}
          <div className="flex justify-between items-center">
            {announcement.author?.display_name ? (
              <p className="text-xs text-[var(--text-tertiary)]">by {announcement.author.display_name}</p>
            ) : (
              <div></div>
            )}

            {postedDate && (
              <span className="text-xs text-[var(--text-tertiary)] font-medium">{postedDate}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
