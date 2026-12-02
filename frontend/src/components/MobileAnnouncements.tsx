'use client';

import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AnnouncementModal } from './AnnouncementModal';
import { getCourseDisplayName, stripHtml, formatRelativeDate } from '@/utils/displayUtils';
import type { Announcement, Course, FavoriteCourse } from '@/types/dashboard';

interface MobileAnnouncementsProps {
  announcements: Announcement[];
  loading: boolean;
  courses?: Course[];
  favoriteCourses?: FavoriteCourse[];
}

export function MobileAnnouncements({
  announcements = [],
  loading = false,
  courses = [],
  favoriteCourses = []
}: MobileAnnouncementsProps) {
  const router = useRouter();
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleAnnouncementClick = (announcement: Announcement) => {
    setSelectedAnnouncement(announcement);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedAnnouncement(null);
  };

  if (loading) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
        <div className="h-5 w-32 bg-[var(--muted)] rounded mb-3 animate-pulse" />
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="py-2 animate-pulse">
              <div className="h-4 w-48 bg-[var(--muted)] rounded mb-1.5" />
              <div className="h-3 w-32 bg-[var(--muted)] rounded" />
            </div>
          ))}
        </div>
        <div className="h-10 w-full bg-[var(--muted)] rounded-lg mt-3 animate-pulse" />
      </div>
    );
  }

  const sortedAnnouncements = [...announcements]
    .sort((a, b) => new Date(b.posted_at || 0).getTime() - new Date(a.posted_at || 0).getTime())
    .slice(0, 2);

  if (sortedAnnouncements.length === 0) {
    return (
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">Announcements</h2>
        <p className="text-sm text-[var(--text-secondary)] py-4 text-center">
          No recent announcements
        </p>
        <button
          type="button"
          onClick={() => router.push('/announcements')}
          className="w-full py-2.5 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
        >
          View All Announcements
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
      <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">Announcements</h2>

      <div className="space-y-0">
        {sortedAnnouncements.map((announcement, index) => {
          const courseName = getCourseDisplayName(announcement.course_id, courses, favoriteCourses, {
            course_name: announcement.course_name,
            course_code: announcement.course_code,
            context_name: announcement.context_name
          });
          const postedDate = formatRelativeDate(announcement.posted_at);
          const title = stripHtml(announcement.title);

          return (
            <div key={announcement.id}>
              <button
                type="button"
                onClick={() => handleAnnouncementClick(announcement)}
                className="w-full flex items-center justify-between py-3 px-1 hover:bg-[var(--muted)] active:bg-[var(--muted)] rounded-lg transition-colors duration-150 cursor-pointer text-left"
              >
                <div className="flex-1 min-w-0 pr-2">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {title}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-xs text-[var(--text-secondary)] truncate">
                      {courseName}
                    </span>
                    {postedDate && (
                      <>
                        <span className="text-xs text-[var(--text-tertiary)]">·</span>
                        <span className="text-xs text-[var(--text-tertiary)] flex-shrink-0">
                          {postedDate}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)] flex-shrink-0" />
              </button>

              {index < sortedAnnouncements.length - 1 && (
                <div className="h-px bg-[var(--muted)] mx-1" />
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => router.push('/announcements')}
        className="w-full mt-3 py-2.5 px-4 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
      >
        View All Announcements
      </button>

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
