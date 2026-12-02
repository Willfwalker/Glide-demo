'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import {
  // getTwoStageData, // REMOVED - was redundant and causing 6-8 second performance delays
  // getDetailedCourseData, // Commented out since progress calculations moved to database-first approach
  getCurrentCoursesData,
  getRecentAnnouncementsData,
  getAllAssignmentsData,
  getFavoriteCourses,
  addFavoriteCourse,
  removeFavoriteCourse,
  updateFavoriteCourseColor,
  updateFavoriteCourseDisplayName,
  getRemovedCourses,
  testBackendConnectivity
} from '../../services/api';


import { CurrentCourses } from '../../components/CurrentCourses';
import { UpcomingAssignments } from '../../components/UpcomingAssignments';
import { Announcements } from '../../components/Announcements';
import { MobileDueSoon } from '../../components/MobileDueSoon';
import { MobileGradesList } from '../../components/MobileGradesList';
import { MobileAnnouncements } from '../../components/MobileAnnouncements';
import { PendingInvitations } from '../../components/PendingInvitations';
import { getCurrentSemesterCourses } from '../../utils/courseFilters';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { isDevelopment } from '../../utils/environment';
import { useUserSettings } from '../../context/UserSettingsContext';
import { getUserTimezone } from '../../utils/dateUtils';
import analyticsService from '../../services/analyticsService';
import { useDashboardTracking } from '../../hooks/usePageTracking';
import { auth } from '../../config/firebase';

const BACKEND_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';


// Course color mapping (shared across component)
const courseColors = [
  'bg-[var(--course-blue)]',
  'bg-[var(--course-purple)]',
  'bg-[var(--course-green)]',
  'bg-[var(--course-amber)]',
  'bg-[var(--course-pink)]',
  'bg-[var(--course-indigo)]',
  'bg-[var(--course-teal)]',
  'bg-[var(--course-orange)]',
  'bg-[var(--course-rose)]',
  'bg-[var(--course-slate)]',
  'bg-[var(--course-lime)]',
  'bg-[var(--course-lavender)]'
];

// Get a consistent color for a course based on its ID
// This ensures the same course always gets the same color
const getCourseColor = (courseId) => {
  // Use a simple hash of the course ID to get a consistent index
  const index = Math.abs(courseId) % courseColors.length;
  return courseColors[index];
};

export default function Dashboard() {
  const [error, setError] = useState('');
  const [refreshingCache, setRefreshingCache] = useState(false);



  // Phase 2: Current courses with database-first approach
  // Initialize loading as true to show skeleton immediately and prevent flash
  const [currentCoursesData, setCurrentCoursesData] = useState({
    loading: true,
    error: null,
    data: null,
    source: null
  });

  // Phase 2: Recent announcements with database-first approach
  const [recentAnnouncementsData, setRecentAnnouncementsData] = useState({
    loading: true,
    error: null,
    data: null,
    source: null
  });

  // Phase 2: Upcoming assignments with database-first approach
  const [upcomingAssignmentsData, setUpcomingAssignmentsData] = useState({
    loading: true,
    error: null,
    data: null,
    source: null
  });


  // Note: Removed twoStageData state - was redundant and causing 6-8 second performance delays

  // State to track favorite/current courses
  const [favoriteCourses, setFavoriteCourses] = useState([]);
  const [favoriteCoursesData, setFavoriteCoursesData] = useState([]); // Store complete favorite data with colors

  const { user } = useAuth();
  const router = useRouter();
  const { settings } = useUserSettings();
  const userTimezone = getUserTimezone(settings?.display);

  // Track dashboard page analytics
  useDashboardTracking();

  // Check if user is from Belhaven - redirect to waitlist if not
  useEffect(() => {
    const checkSchoolAccess = async () => {
      if (!user) return;

      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const response = await fetch(`${BACKEND_URL}/api/school/check-access`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          if (!data.isBelhaven) {
            router.push('/waitlist');
          }
        }
      } catch (error) {
        console.error('Error checking school access:', error);
      }
    };

    checkSchoolAccess();
  }, [user, router]);

  // Handle Google authentication from both URL parameters and popup window messages
  useEffect(() => {
    if (!user) {
      return;
    }

    // Function to process the auth code
    const processAuthCode = async (authCode) => {
      try {

        // Call the backend to process the auth code
        const response = await fetch(`${process.env.NEXT_PUBLIC_GENOA_API_URL || 'http://localhost:8000/api'}/v1/google/callback`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await user.getIdToken()}`
          },
          body: JSON.stringify({
            user_id: user.uid,
            auth_code: authCode
          })
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            setError('Google authentication successful!');
          } else {
            setError('Failed to authenticate with Google: ' + (result.message || 'Unknown error'));
          }
        } else {
          setError('Failed to authenticate with Google: Server error');
        }
      } catch (err) {
        console.error('Error processing Google auth code:', err);
        setError('Failed to process Google authentication: ' + (err.message || 'Unknown error'));
      }
    };

    // Handle error from Google OAuth
    const handleAuthError = (errorMessage) => {
      console.error('Error from Google OAuth:', errorMessage);
      setError(`Google authentication error: ${errorMessage}`);
    };

    // Check for auth_code in URL query parameters (for backward compatibility)
    const urlParams = new URLSearchParams(window.location.search);
    const authCode = urlParams.get('auth_code');
    const errorParam = urlParams.get('error');

    if (errorParam) {
      handleAuthError(errorParam);

      // Remove the error parameter from the URL
      const newUrl = window.location.pathname;
      window.history.replaceState({}, document.title, newUrl);
    }

    if (authCode) {
      processAuthCode(authCode);

      // Remove the auth_code parameter from the URL
      const newUrl = window.location.pathname;
      window.history.replaceState({}, document.title, newUrl);
    }

    // Set up event listener for messages from the popup window
    const handleMessage = (event) => {
      // Validate the message
      if (!event.data || typeof event.data !== 'object') return;

      const { type, authCode, error } = event.data;

      if (type === 'GOOGLE_AUTH_SUCCESS' && authCode) {
        processAuthCode(authCode);
      } else if (type === 'GOOGLE_AUTH_ERROR' && error) {
        handleAuthError(error);
      }
    };

    // Add event listener for messages from the popup
    window.addEventListener('message', handleMessage);

    // Clean up the event listener when the component unmounts
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [user]);

  // Progressive data loading - render immediately as data becomes available
  useEffect(() => {
    if (!user) {
      return;
    }

    const fetchDataProgressively = async () => {
      try {
        const startTime = performance.now();

        // Track dashboard load start
        analyticsService.trackUserJourney('dashboard', 'load_started', {
          user_id: user?.uid,
          timestamp: new Date().toISOString()
        });

        // Test backend connectivity (non-blocking)
        testBackendConnectivity().catch(() => {});

        // STAGE 1: Load critical courses data FIRST for immediate rendering
        // Note: loading is already true from initial state, just clear any previous error
        setCurrentCoursesData(prev => prev.error ? { ...prev, error: null } : prev);

        try {
          const coursesResult = await getCurrentCoursesData();

          setCurrentCoursesData({
            loading: false,
            error: null,
            data: coursesResult,
            source: coursesResult.source
          });

        } catch (error) {
          console.error('Courses failed:', error);
          setCurrentCoursesData(prev => ({
            ...prev,
            loading: false,
            error: error.message || 'Failed to fetch courses'
          }));
        }

        // STAGE 2: Load secondary data in parallel (assignments + announcements)
        // This happens AFTER courses are already rendering

        // Load assignments and announcements in parallel but don't block rendering
        const secondaryPromises = [
          (async () => {
            try {
              const result = await getAllAssignmentsData(200);

              setUpcomingAssignmentsData({
                loading: false,
                error: null,
                data: result,
                source: result.source
              });

              return { type: 'assignments', success: true, data: result };
            } catch (error) {
              console.error('Assignments failed:', error);
              setUpcomingAssignmentsData(prev => ({
                ...prev,
                loading: false,
                error: error.message || 'Failed to fetch assignments'
              }));
              return { type: 'assignments', success: false, error };
            }
          })(),

          (async () => {
            try {
              const result = await getRecentAnnouncementsData(10);

              setRecentAnnouncementsData({
                loading: false,
                error: null,
                data: result,
                source: result.source
              });

              return { type: 'announcements', success: true, data: result };
            } catch (error) {
              console.error('Announcements failed:', error);
              setRecentAnnouncementsData(prev => ({
                ...prev,
                loading: false,
                error: error.message || 'Failed to fetch announcements'
              }));
              return { type: 'announcements', success: false, error };
            }
          })()
        ];

        // Wait for secondary data but don't block the UI
        const secondaryResults = await Promise.allSettled(secondaryPromises);

        const endTime = performance.now();
        const totalTime = endTime - startTime;

        // Track dashboard load completion with current data structure
        analyticsService.trackUserJourney('dashboard', 'load_completed', {
          user_id: user?.uid,
          load_time_ms: Math.round(totalTime),
          courses_count: currentCoursesData.data?.courses?.length || 0,
          assignments_count: upcomingAssignmentsData.data?.assignments?.length || 0,
          announcements_count: recentAnnouncementsData.data?.announcements?.length || 0
        });

        // Track performance metrics
        analyticsService.trackPerformance('dashboard_load_time', Math.round(totalTime), {
          user_id: user?.uid,
          data_source: 'progressive_loading'
        });

      } catch (err) {
        console.error('Dashboard loading failed:', err);
        // Set error states for any components that failed to load
        setCurrentCoursesData(prev => ({
          ...prev,
          loading: false,
          error: prev.loading ? err.message : prev.error
        }));
        setRecentAnnouncementsData(prev => ({
          ...prev,
          loading: false,
          error: prev.loading ? err.message : prev.error
        }));
        setUpcomingAssignmentsData(prev => ({
          ...prev,
          loading: false,
          error: prev.loading ? err.message : prev.error
        }));
      }
    };

    fetchDataProgressively();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, router]);



  // Fetch favorite courses from Firestore - OPTIMIZED FOR FAST DASHBOARD LOADING
  useEffect(() => {
    if (!user) return;

    const fetchFavoriteCourses = async () => {
      try {
        // Step 1: Show default courses immediately for fast perceived load time
        if (currentCoursesData.data?.courses && currentCoursesData.data.courses.length > 0) {
          const currentCourses = getCurrentSemesterCourses(currentCoursesData.data.courses);
          const defaultFavorites = currentCourses.slice(0, 6).map(c => c.id);
          setFavoriteCourses(defaultFavorites);
        }

        // Step 2: Fetch actual favorites in background (non-blocking)
        const favorites = await getFavoriteCourses();

        // Store the complete favorite data for color information
        setFavoriteCoursesData(favorites || []);

        let favoriteIds = [];
        if (favorites && Array.isArray(favorites) && favorites.length > 0) {
          favoriteIds = favorites.map(course => course.id);
          setFavoriteCourses(favoriteIds);
        } else if (currentCoursesData.data?.courses && currentCoursesData.data.courses.length > 0) {
          // Background processing for new users (don't block UI)
          
          // Get removed courses list
          let removedCourseIds = [];
          try {
            removedCourseIds = await getRemovedCourses();
          } catch (removedError) {
            // Silently handle removed courses fetch error
          }

          const currentCourses = getCurrentSemesterCourses(currentCoursesData.data.courses);
          const availableCourses = currentCourses.filter(c => !removedCourseIds.includes(c.id));
          const defaultFavorites = availableCourses.slice(0, 6).map(c => c.id);

          // Add these default courses to favorites in Firestore with consistent colors (background)
          Promise.all(defaultFavorites.map((courseId) => {
            const defaultColor = getCourseColor(courseId);
            return addFavoriteCourse(courseId, defaultColor).catch(() => {});
          }));

          setFavoriteCourses(defaultFavorites);
        }
        
      } catch (error) {
        console.error('Error fetching favorite courses:', error);

        // Fallback: Default to first 6 courses if there's an error
        if (currentCoursesData.data?.courses) {
          const fallbackCourses = currentCoursesData.data.courses.slice(0, 6).map(c => c.id);
          setFavoriteCourses(fallbackCourses);
        }
      }
    };

    fetchFavoriteCourses();
  }, [user, currentCoursesData.data]);

  // Handle adding a course to favorites
  const handleAddCourse = async (courseId) => {
    try {
      // Only add if not already in favorites
      if (!favoriteCourses.includes(courseId)) {
        // Find the course details from Phase 2 current courses data
        const course = currentCoursesData.data?.courses?.find(c => c.id === courseId);
        if (!course) {
          console.error(`[Phase 2] Course with ID ${courseId} not found`);
          return;
        }

        // Get a consistent color for this course based on its ID
        const defaultColor = getCourseColor(courseId);

        // Add to Firestore with consistent color
        await addFavoriteCourse(courseId, defaultColor);

        // Update local state
        setFavoriteCourses(prev => [...prev, courseId]);
        
        // Also update favoriteCoursesData to include the new course with its color
        setFavoriteCoursesData(prev => [...prev, { id: courseId, color: defaultColor }]);
      }
    } catch (error) {
      console.error('[Phase 2] Error adding course to favorites:', error);
    }
  };

  // Handle removing a course from favorites
  const handleRemoveCourse = async (courseId) => {
    try {
      // Remove from Firestore
      await removeFavoriteCourse(courseId);

      // Update local state
      const newFavorites = favoriteCourses.filter(id => id !== courseId);
      setFavoriteCourses(newFavorites);
    } catch (error) {
      console.error('Error removing course from favorites:', error);
    }
  };

  // Handle updating a favorite course's color
  const handleUpdateFavoriteColor = async (courseId, color) => {
    try {
      await updateFavoriteCourseColor(courseId, color);

      // Refresh favorite courses to get the updated color
      const favorites = await getFavoriteCourses();
      if (favorites && Array.isArray(favorites)) {
        setFavoriteCoursesData(favorites);

        // Get removed courses to filter them out
        const removedCourseIds = await getRemovedCourses();
        const favoriteIds = favorites.map(course => course.id);

        // Filter out removed courses before updating state
        const filteredFavoriteIds = favoriteIds.filter(id => !removedCourseIds.includes(id));
        setFavoriteCourses(filteredFavoriteIds);
      }
    } catch (error) {
      console.error('Error updating favorite course color:', error);
    }
  };

  // Handle updating a favorite course's display name
  const handleUpdateFavoriteDisplayName = async (courseId, displayName) => {
    try {
      await updateFavoriteCourseDisplayName(courseId, displayName);

      // Refresh favorite courses to get the updated display name
      const favorites = await getFavoriteCourses();
      if (favorites && Array.isArray(favorites)) {
        setFavoriteCoursesData(favorites);

        // Get removed courses to filter them out
        const removedCourseIds = await getRemovedCourses();
        const favoriteIds = favorites.map(course => course.id);

        // Filter out removed courses before updating state
        const filteredFavoriteIds = favoriteIds.filter(id => !removedCourseIds.includes(id));
        setFavoriteCourses(filteredFavoriteIds);
      }
    } catch (error) {
      console.error('Error updating favorite course display name:', error);
    }
  };



  const handleRefreshData = async () => {
    try {
      setRefreshingCache(true);
      setError('');

      const startTime = performance.now();

      // DON'T set loading state - keep showing cached data while refreshing
      // This implements stale-while-revalidate pattern

      // Use Promise.allSettled to refresh essential data only
      const promises = [
        (async () => {
          const result = await getCurrentCoursesData(true); // Force refresh
          return { type: 'currentCourses', data: result };
        })(),
        (async () => {
          const result = await getRecentAnnouncementsData(10, true); // Force refresh
          return { type: 'announcements', data: result };
        })(),
        (async () => {
          const result = await getAllAssignmentsData(200, true); // Force refresh
          return { type: 'assignments', data: result };
        })()
        // Note: Removed getTwoStageData call - was redundant and causing 6-8 second refresh delays
      ];

      const results = await Promise.allSettled(promises);

      // Process results and update state
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          const { type, data } = result.value;

          switch (type) {
            case 'currentCourses':
              setCurrentCoursesData(prev => ({
                ...prev,
                loading: false,
                data: data,
                source: data.source,
                lastRefreshed: new Date().toISOString()
              }));
              break;
            case 'announcements':
              setRecentAnnouncementsData(prev => ({
                ...prev,
                loading: false,
                data: data,
                source: data.source,
                lastRefreshed: new Date().toISOString()
              }));
              break;
            case 'assignments':
              setUpcomingAssignmentsData(prev => ({
                ...prev,
                loading: false,
                data: data,
                source: data.source,
                lastRefreshed: new Date().toISOString()
              }));
              break;
            // Note: Removed 'twoStage' case - no longer using that redundant data source
          }
        } else {
          // Handle individual failures
          const error = result.reason?.message || 'Failed to refresh data';
          console.error(`[Simultaneous Refresh] Operation ${index} failed:`, result.reason);

          // Set error for the specific component based on index
          if (index === 0) {
            setCurrentCoursesData(prev => ({ ...prev, loading: false, error }));
          } else if (index === 1) {
            setRecentAnnouncementsData(prev => ({ ...prev, loading: false, error }));
          } else if (index === 2) {
            setUpcomingAssignmentsData(prev => ({ ...prev, loading: false, error }));
          }
          // Note: Removed index 3 (twoStageData) error handling - no longer using that data source
        }
      });

      // Note: Detailed course data refresh commented out since progress calculations moved to database-first approach
      // console.log('Refreshing detailed course data...');
      // const detailedResult = await getDetailedCourseData();
      // console.log('Detailed course data refreshed successfully:', detailedResult);

      // setDetailedCourseData(prev => ({
      //   ...prev,
      //   loading: false,
      //   data: detailedResult
      // }));

      // Show success message
      setError('Data refreshed successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => {
        setError('');
      }, 3000);
    } catch (err) {
      console.error('[Optimized Refresh] Failed to refresh data:', err);
      // Set essential components to error state
      const errorMessage = err.message || 'Failed to refresh data';
      setCurrentCoursesData(prev => ({ ...prev, loading: false, error: errorMessage }));
      setRecentAnnouncementsData(prev => ({ ...prev, loading: false, error: errorMessage }));
      setUpcomingAssignmentsData(prev => ({ ...prev, loading: false, error: errorMessage }));
      // Note: Removed setTwoStageData - no longer using that redundant data source
      setError('Failed to refresh data: ' + (err.message || 'Unknown error'));
    } finally {
      setRefreshingCache(false);
    }
  };

  // Note: Progress calculations (GPA, credits, deadlines) are now handled by the database-first progress endpoint

  // Compute courses to display immediately without waiting for favorites to load
  // This eliminates the flash by showing default courses as soon as they're available
  const displayCourses = useMemo(() => {
    const allCourses = currentCoursesData.data?.courses || [];
    if (allCourses.length === 0) return [];

    // If favorites have loaded, use them
    if (favoriteCourses.length > 0) {
      return allCourses
        .filter(course => favoriteCourses.includes(course.id))
        .map(course => {
          const favoriteData = favoriteCoursesData.find(fav => fav.id === course.id);
          return {
            ...course,
            customColor: favoriteData?.color || null,
            displayName: favoriteData?.displayName || null
          };
        });
    }

    // Otherwise, show first 6 current semester courses as defaults (no waiting)
    const currentCourses = getCurrentSemesterCourses(allCourses);
    return currentCourses.slice(0, 6);
  }, [currentCoursesData.data?.courses, favoriteCourses, favoriteCoursesData]);

  return (
    <>
      <Header title="Dashboard" />
      <Breadcrumb />

      {/* Content with smooth transitions - always render but with loading states per component */}
      <div className="opacity-100 transition-opacity duration-300" data-testid="dashboard-content">
        {/* Show refresh indicator only when explicitly refreshing, not on initial load */}
        {refreshingCache && (
          <div className="fixed top-20 right-4 bg-[var(--card)] shadow-lg rounded-lg p-3 border border-[var(--border)] z-40">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-[var(--glide-blue)] rounded-full animate-pulse"></div>
              <span className="text-sm text-[var(--primary-color)]">Refreshing...</span>
            </div>
          </div>
        )}
        
        {/* Floating Toast Notification - doesn't affect layout */}
        {error && (
          <div
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-xl p-4 text-sm font-medium shadow-lg transition-all duration-300 ${
              error.includes('successfully')
                ? 'bg-green-50 text-green-800 border border-green-100'
                : 'bg-red-50 text-red-800 border border-red-100'
            } ${error ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}
            data-testid="refresh-message"
          >
            {error.includes('successfully') && (
              <svg className="inline-block mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
            {error}
          </div>
        )}

        <div className="px-4 py-6 md:px-6 md:py-6">

          {/* MOBILE LAYOUT - Quick Check optimized for phone */}
          <div className="md:hidden space-y-4">
            <PendingInvitations onAccepted={handleRefreshData} />
            <MobileDueSoon
              assignments={upcomingAssignmentsData.data?.assignments || []}
              courses={currentCoursesData.data?.courses || []}
              favoriteCourses={favoriteCoursesData || []}
              loading={upcomingAssignmentsData.loading}
              userTimezone={userTimezone}
            />
            <MobileGradesList
              courses={displayCourses}
              loading={currentCoursesData.loading}
            />
            <MobileAnnouncements
              announcements={recentAnnouncementsData.data?.announcements || []}
              loading={recentAnnouncementsData.loading}
              courses={currentCoursesData.data?.courses || []}
              favoriteCourses={favoriteCoursesData || []}
            />
          </div>

          {/* DESKTOP LAYOUT - Unchanged */}
          <div className="hidden md:block">
            <PendingInvitations onAccepted={handleRefreshData} />

            {/* Current Courses Section - Phase 2 with Database-First */}
            <div className="animate-spring-in" style={{ animationDelay: '0.1s' }}>
              <CurrentCourses
                courses={displayCourses}
                allCourses={currentCoursesData.data?.courses || []}
                loading={currentCoursesData.loading}
                disableSkeleton={false}
                upcomingAssignments={upcomingAssignmentsData.data?.assignments || []}
                refreshing={refreshingCache}
                dataSource={currentCoursesData.source}
                onAddCourse={handleAddCourse}
                onRemoveCourse={handleRemoveCourse}
                onUpdateColor={handleUpdateFavoriteColor}
                onUpdateDisplayName={handleUpdateFavoriteDisplayName}
                onRefreshData={handleRefreshData}
              />
            </div>

            {/* Phase 2 Debug Info - only show in development */}
            {isDevelopment() && currentCoursesData.source && (
              <div
                className={`mt-2 text-xs px-3 py-1 rounded-full inline-block ${
                  currentCoursesData.source === 'memory_cache'
                    ? 'bg-blue-100 text-blue-800'
                    : currentCoursesData.source === 'database'
                    ? 'bg-green-100 text-green-800'
                    : currentCoursesData.source === 'database_stale'
                    ? 'bg-orange-100 text-orange-800'
                    : currentCoursesData.source.includes('canvas')
                    ? 'bg-red-100 text-red-800'
                    : 'bg-[var(--muted)] text-[var(--text-primary)]'
                }`}
                data-testid="courses-source"
              >
                ⚡ {currentCoursesData.source === 'memory_cache' ? '🚀 Memory Cache' :
                   currentCoursesData.source === 'database' ? '💾 Database (Fresh)' :
                   currentCoursesData.source === 'database_stale' ? '🔄 Database (Stale+Refreshing)' :
                   currentCoursesData.source === 'canvas_api' ? '🌐 Canvas API' :
                   currentCoursesData.source === 'canvas_api_shared' ? '🌐 Canvas API (Shared)' :
                   currentCoursesData.source === 'cache_fallback' ? '⚠️ Cache Fallback' :
                   currentCoursesData.source}
                {currentCoursesData.data?.timing && ` in ${currentCoursesData.data.timing.totalTimeMs}ms`}
              </div>
            )}

            {/* Upcoming Assignments and Announcements Section - Desktop Layout with Equal Heights */}
            <div className="mt-6 md:mt-8 space-y-6 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
              <div className="flex flex-col space-y-4 animate-spring-in lg:h-full" style={{ animationDelay: '0.2s' }}>
                <div className="flex-1">
                  <UpcomingAssignments
                    assignments={upcomingAssignmentsData.data?.assignments || []}
                    loading={upcomingAssignmentsData.loading}
                    disableSkeleton={false}
                    courses={currentCoursesData.data?.courses || []}
                    favoriteCourses={favoriteCoursesData || []}
                  />
                </div>

                {/* Phase 2 Debug Info for Assignments - only show in development */}
                {isDevelopment() && upcomingAssignmentsData.source && (
                  <div className={`text-xs px-3 py-1 rounded-full inline-flex items-center ${
                    upcomingAssignmentsData.source === 'memory_cache'
                      ? 'bg-blue-50 text-blue-700 border border-blue-100'
                      : upcomingAssignmentsData.source === 'database'
                      ? 'bg-green-50 text-green-700 border border-green-100'
                      : upcomingAssignmentsData.source === 'database_stale'
                      ? 'bg-orange-50 text-orange-700 border border-orange-100'
                      : upcomingAssignmentsData.source.includes('canvas')
                      ? 'bg-red-50 text-red-700 border border-red-100'
                      : 'bg-[var(--muted)] text-[var(--text-primary)] border border-gray-100'
                  }`}>
                    <div className="w-2 h-2 rounded-full bg-current mr-2 opacity-60"></div>
                    {upcomingAssignmentsData.source === 'memory_cache' ? '🚀 Cache' :
                     upcomingAssignmentsData.source === 'database' ? '💾 DB (Fresh)' :
                     upcomingAssignmentsData.source === 'database_stale' ? '🔄 DB (Stale)' :
                     upcomingAssignmentsData.source === 'canvas_api' ? '🌐 Canvas API' :
                     upcomingAssignmentsData.source === 'canvas_api_shared' ? '🌐 Canvas (Shared)' :
                     upcomingAssignmentsData.source === 'cache_fallback' ? '⚠️ Fallback' :
                     upcomingAssignmentsData.source}
                    {upcomingAssignmentsData.data?.timing && ` in ${upcomingAssignmentsData.data.timing.totalTimeMs}ms`}
                  </div>
                )}
              </div>

              <div className="flex flex-col space-y-4 animate-spring-in lg:h-full" style={{ animationDelay: '0.3s' }}>
                <div className="flex-1">
                  <Announcements
                    announcements={recentAnnouncementsData.data?.announcements || []}
                    loading={recentAnnouncementsData.loading}
                    disableSkeleton={false}
                    courses={currentCoursesData.data?.courses || []}
                    favoriteCourses={favoriteCoursesData || []}
                  />
                </div>

                {/* Phase 2 Debug Info for Announcements - only show in development */}
                {isDevelopment() && recentAnnouncementsData.source && (
                  <div
                    className={`text-xs px-3 py-1 rounded-full inline-flex items-center ${
                      recentAnnouncementsData.source === 'memory_cache'
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : recentAnnouncementsData.source === 'database'
                        ? 'bg-green-50 text-green-700 border border-green-100'
                        : recentAnnouncementsData.source === 'database_stale'
                        ? 'bg-orange-50 text-orange-700 border border-orange-100'
                        : recentAnnouncementsData.source.includes('canvas')
                        ? 'bg-red-50 text-red-700 border border-red-100'
                        : 'bg-[var(--muted)] text-[var(--text-primary)] border border-gray-100'
                    }`}
                    data-testid="announcements-source"
                  >
                    <div className="w-2 h-2 rounded-full bg-current mr-2 opacity-60"></div>
                    {recentAnnouncementsData.source === 'memory_cache' ? '🚀 Cache' :
                     recentAnnouncementsData.source === 'database' ? '💾 DB (Fresh)' :
                     recentAnnouncementsData.source === 'database_stale' ? '🔄 DB (Stale)' :
                     recentAnnouncementsData.source === 'canvas_api' ? '🌐 Canvas API' :
                     recentAnnouncementsData.source === 'canvas_api_shared' ? '🌐 Canvas (Shared)' :
                     recentAnnouncementsData.source === 'cache_fallback' ? '⚠️ Fallback' :
                     recentAnnouncementsData.source}
                    {recentAnnouncementsData.data?.timing && ` in ${recentAnnouncementsData.data.timing.totalTimeMs}ms`}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}
