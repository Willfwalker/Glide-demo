'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getAllAnnouncementsData, getFavoriteCourses, getCurrentCoursesData } from '../../services/api';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { CustomDropdown, DropdownOption } from '../../components/CustomDropdown';
import { FlagIcon, RefreshCw, AlertCircle, Search, Filter } from 'lucide-react';
import { isDevelopment } from '../../utils/environment';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout?: () => Promise<void>;
}

// Define API response interfaces
interface AnnouncementsResponse {
  status: string;
  source: string;
  announcements: Announcement[];
  timing?: {
    totalTimeMs: number;
    totalTimeSec: string;
    formattedTime: string;
  };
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
  course_name?: string;
  context_name?: string;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
}

interface FavoriteCourse {
  id: number;
  course_id: number;
  course_name: string;
  display_name?: string;
  color?: string;
}

interface AnnouncementCategory {
  title: string;
  announcements: Announcement[];
  icon: React.ReactNode;
  emptyMessage: string;
}

export default function AnnouncementsPage() {
  const { user } = useAuth() as AuthContextType;
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [filteredAnnouncements, setFilteredAnnouncements] = useState<Announcement[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [favoriteCourses, setFavoriteCourses] = useState<FavoriteCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Note: Authentication is now handled by middleware

  // Load announcements and favorite courses
  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const filterAnnouncements = useCallback(() => {
    let filtered = announcements;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(announcement =>
        announcement.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        announcement.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        announcement.html?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by course
    if (selectedCourse !== 'all') {
      filtered = filtered.filter(announcement =>
        announcement.course_id?.toString() === selectedCourse
      );
    }

    setFilteredAnnouncements(filtered);
  }, [announcements, searchTerm, selectedCourse]);

  // Filter announcements when search term or course filter changes
  useEffect(() => {
    filterAnnouncements();
  }, [filterAnnouncements]);

  const loadData = async (forceRefresh = false) => {
    try {
      setError(null);

      // Load announcements, courses, and favorite courses in parallel
      const [announcementsResponse, coursesResponse, favoritesResponse] = await Promise.all([
        getAllAnnouncementsData(500, forceRefresh) as Promise<AnnouncementsResponse>,
        getCurrentCoursesData(forceRefresh),
        getFavoriteCourses()
      ]);

      setAnnouncements(announcementsResponse.announcements || []);
      setDataSource(announcementsResponse.source || '');
      setCourses((coursesResponse as { courses: Course[] }).courses || []);
      setFavoriteCourses(favoritesResponse || []);
    } catch (err) {
      console.error('Error loading announcements data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshData = async () => {
    setRefreshing(true);
    try {
      await loadData(true); // Force refresh from Canvas API
    } finally {
      setRefreshing(false);
    }
  };

  // Get display name for a course
  const getCourseDisplayName = (announcement: Announcement): string => {
    // First check for custom display name in favorites
    const favorite = favoriteCourses.find(fav => fav.id === announcement.course_id || fav.course_id === announcement.course_id);
    if (favorite?.display_name) {
      return favorite.display_name;
    }

    // Then try to find the course in the courses array using course_id
    if (announcement.course_id && courses.length > 0) {
      const course = courses.find(c => c.id === announcement.course_id);
      if (course) {
        return course.name || course.course_code;
      }
    }

    // Fallback to announcement data
    return announcement.course_name || announcement.context_name || 'Unknown Course';
  };

  // Get unique courses for filter dropdown
  const getUniqueCourses = () => {
    const courseMap = new Map();
    announcements.forEach(announcement => {
      if (announcement.course_id) {
        courseMap.set(announcement.course_id, {
          id: announcement.course_id,
          name: getCourseDisplayName(announcement)
        });
      }
    });
    return Array.from(courseMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  };

  // Create dropdown options for course filter
  const getCourseFilterOptions = (): DropdownOption[] => {
    const uniqueCourses = getUniqueCourses();
    const options: DropdownOption[] = [
      {
        value: 'all',
        label: 'All Courses',
        icon: <Filter className="h-4 w-4" />
      }
    ];
    
    uniqueCourses.forEach(course => {
      options.push({
        value: course.id.toString(),
        label: course.name,
        icon: <FlagIcon className="h-4 w-4" />
      });
    });
    
    return options;
  };

  // Categorize announcements by date
  const categorizeAnnouncements = (): AnnouncementCategory[] => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const recentAnnouncements: Announcement[] = [];
    const thisMonthAnnouncements: Announcement[] = [];
    const olderAnnouncements: Announcement[] = [];

    filteredAnnouncements.forEach(announcement => {
      if (!announcement.posted_at) return;
      
      const postedDate = new Date(announcement.posted_at);
      
      if (postedDate >= sevenDaysAgo) {
        recentAnnouncements.push(announcement);
      } else if (postedDate >= thirtyDaysAgo) {
        thisMonthAnnouncements.push(announcement);
      } else {
        olderAnnouncements.push(announcement);
      }
    });

    // Sort function: primary by posted date (newest first), secondary by course name
    const sortAnnouncements = (a: Announcement, b: Announcement) => {
      // Primary sort: posted date (newest first)
      if (a.posted_at && b.posted_at) {
        const dateA = new Date(a.posted_at);
        const dateB = new Date(b.posted_at);
        const dateDiff = dateB.getTime() - dateA.getTime();
        if (dateDiff !== 0) return dateDiff;
      }
      
      // Secondary sort: course name
      const courseA = getCourseDisplayName(a);
      const courseB = getCourseDisplayName(b);
      return courseA.localeCompare(courseB);
    };

    // Sort announcements within each category
    recentAnnouncements.sort(sortAnnouncements);
    thisMonthAnnouncements.sort(sortAnnouncements);
    olderAnnouncements.sort(sortAnnouncements);

    return [
      {
        title: 'Recent (Last 7 Days)',
        announcements: recentAnnouncements,
        icon: <FlagIcon className="h-5 w-5 text-[var(--glide-blue)]" />,
        emptyMessage: 'No recent announcements found'
      },
      {
        title: 'This Month',
        announcements: thisMonthAnnouncements,
        icon: <FlagIcon className="h-5 w-5 text-blue-500" />,
        emptyMessage: 'No announcements from this month'
      },
      {
        title: 'Older Announcements',
        announcements: olderAnnouncements,
        icon: <FlagIcon className="h-5 w-5 text-[var(--text-secondary)]" />,
        emptyMessage: 'No older announcements found'
      }
    ];
  };

  if (!user) {
    return null;
  }

  const categories = categorizeAnnouncements();

  return (
    <div className="min-h-screen bg-[var(--light-grey)]" suppressHydrationWarning>
      <Header title="Announcements" />
      <Breadcrumb />

      <div className="p-8">
        <div className="max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="relative mb-8">
            {/* Desktop: Side-by-side layout */}
            <div className="hidden sm:flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-[var(--primary-color)]">All Announcements</h1>
                <p className="text-[var(--secondary-color)] mt-2">
                  Comprehensive view of all your course announcements organized by date
                </p>
              </div>

              <button
                type="button"
                onClick={handleRefreshData}
                disabled={refreshing}
                className="flex items-center gap-2 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Refreshing...' : 'Refresh Data'}
              </button>
            </div>

            {/* Mobile: Centered title */}
            <div className="sm:hidden">
              <div className="text-center">
                <h1 className="text-3xl font-bold text-[var(--primary-color)]">All Announcements</h1>
                <p className="text-[var(--secondary-color)] mt-2">
                  Comprehensive view of all your course announcements organized by date
                </p>
              </div>
            </div>
          </div>

          {/* Search and Filter Controls */}
          {!loading && (
            <div className="mb-6 space-y-4">
              {/* Mobile: Search Bar + Refresh Button on same line */}
              <div className="flex sm:hidden gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)]" />
                  <input
                    type="text"
                    placeholder="Search announcements..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:border-transparent bg-[var(--card)] text-[var(--primary-color)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRefreshData}
                  disabled={refreshing}
                  className="flex-shrink-0 w-10 h-10 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 transition-colors disabled:opacity-50 flex items-center justify-center shadow-sm"
                  aria-label={refreshing ? 'Refreshing...' : 'Refresh Data'}
                >
                  <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Desktop: Search Bar (full width) */}
              <div className="hidden sm:block relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)]" />
                <input
                  type="text"
                  placeholder="Search announcements..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:border-transparent bg-[var(--card)] text-[var(--primary-color)]"
                />
              </div>

              {/* Course Filter */}
              <div className="flex-shrink-0">
                <CustomDropdown
                  options={getCourseFilterOptions()}
                  value={selectedCourse}
                  onChange={setSelectedCourse}
                  placeholder="Filter by course"
                  icon={<Filter className="h-4 w-4" />}
                  id="course-filter"
                  openDropdown={openDropdown}
                  setOpenDropdown={setOpenDropdown}
                  className="min-w-max"
                />
              </div>
            </div>
          )}

          {/* Data Source Indicator - only show in development */}
          {isDevelopment() && dataSource && (
            <div className={`mb-6 text-xs px-3 py-1 rounded-full inline-block ${
              dataSource === 'database'
                ? 'bg-green-100 text-green-800'
                : 'bg-yellow-100 text-yellow-800'
            }`}>
              ⚡ Loaded from {dataSource}
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-500" />
                <span className="text-red-700">{error}</span>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="space-y-6">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-[var(--card)] rounded-lg shadow-sm p-6 border border-[var(--border)]">
                  <div className="animate-pulse">
                    <div className="h-6 bg-[var(--muted)] rounded w-1/4 mb-4"></div>
                    <div className="space-y-3">
                      {[1, 2, 3].map(j => (
                        <div key={j} className="h-16 bg-[var(--muted)] rounded"></div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Announcement Categories */}
          {!loading && (
            <div className="space-y-8">
              {categories.map((category, index) => (
                <AnnouncementCategorySection
                  key={index}
                  category={category}
                  courses={courses}
                  favoriteCourses={favoriteCourses}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Announcement Category Section Component
interface AnnouncementCategorySectionProps {
  category: AnnouncementCategory;
  courses: Course[];
  favoriteCourses: FavoriteCourse[];
}

function AnnouncementCategorySection({
  category,
  courses,
  favoriteCourses
}: AnnouncementCategorySectionProps) {
  return (
    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
      {/* Category Header */}
      <div className="p-6 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          {category.icon}
          <h2 className="text-xl font-semibold text-[var(--primary-color)]">
            {category.title}
          </h2>
          <span className="text-sm text-[var(--secondary-color)] bg-[var(--muted)] px-2 py-1 rounded-full">
            {category.announcements.length}
          </span>
        </div>
      </div>

      {/* Category Content */}
      <div className="p-6">
        {category.announcements.length === 0 ? (
          <div className="text-center py-8 text-[var(--secondary-color)]">
            <FlagIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>{category.emptyMessage}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {category.announcements.map((announcement) => (
              <AnnouncementItem
                key={announcement.id}
                announcement={announcement}
                courses={courses}
                favoriteCourses={favoriteCourses}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Announcement Item Component
interface AnnouncementItemProps {
  announcement: Announcement;
  courses: Course[];
  favoriteCourses: FavoriteCourse[];
}

function AnnouncementItem({ announcement, courses, favoriteCourses }: AnnouncementItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getCourseDisplayName = (announcement: Announcement): string => {
    // First check for custom display name in favorites
    const favorite = favoriteCourses.find(fav => fav.id === announcement.course_id || fav.course_id === announcement.course_id);
    if (favorite?.display_name) {
      return favorite.display_name;
    }

    // Then try to find the course in the courses array using course_id
    if (announcement.course_id && courses.length > 0) {
      const course = courses.find(c => c.id === announcement.course_id);
      if (course) {
        return course.name || course.course_code;
      }
    }

    // Fallback to announcement data
    return announcement.course_name || announcement.context_name || 'Unknown Course';
  };

  const getCourseColor = (announcement: Announcement): string => {
    const favorite = favoriteCourses.find(fav => fav.id === announcement.course_id || fav.course_id === announcement.course_id);
    return favorite?.color || 'var(--glide-blue)';
  };

  const formatPostedDate = (postedAt: string | null | undefined): string => {
    if (!postedAt) return 'Unknown date';

    const postedDate = new Date(postedAt);
    const now = new Date();
    const diffMs = now.getTime() - postedDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays <= 7) {
      return `${diffDays} days ago`;
    } else {
      return postedDate.toLocaleDateString();
    }
  };

  // Get announcement content (prefer html over message)
  const getAnnouncementContent = () => {
    return announcement.html || announcement.message || '';
  };

  // Strip HTML tags for preview
  const getPreviewText = (content: string, maxLength: number = 150) => {
    const stripped = content.replace(/<[^>]*>/g, '');
    return stripped.length > maxLength ? stripped.substring(0, maxLength) + '...' : stripped;
  };

  const content = getAnnouncementContent();
  const previewText = getPreviewText(content);
  const hasLongContent = content.length > 150;

  return (
    <div className="border border-[var(--border)] rounded-lg bg-[var(--white-grey)] hover:bg-[var(--muted)] transition-colors">
      <div className="flex items-start gap-4 p-4">
        {/* Course Color Indicator */}
        <div
          className="w-1 h-16 rounded-full flex-shrink-0"
          style={{ backgroundColor: getCourseColor(announcement) }}
        />

        {/* Announcement Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between mb-2">
            <h3 className="font-medium text-[var(--primary-color)] text-lg">
              {announcement.title}
            </h3>
            <span className="text-sm text-[var(--secondary-color)] whitespace-nowrap ml-4">
              {formatPostedDate(announcement.posted_at)}
            </span>
          </div>

          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-medium text-[var(--secondary-color)]">
              {getCourseDisplayName(announcement)}
            </span>
          </div>

          {/* Announcement Content */}
          <div className="text-[var(--secondary-color)]">
            {isExpanded ? (
              <div
                className="announcement-content"
                dangerouslySetInnerHTML={{ __html: content }}
              />
            ) : (
              <p className="text-sm">{previewText}</p>
            )}
          </div>

          {/* Expand/Collapse Button */}
          {hasLongContent && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="mt-2 text-sm text-[var(--glide-blue)] hover:text-[var(--glide-blue)]/80 font-medium cursor-pointer"
            >
              {isExpanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
