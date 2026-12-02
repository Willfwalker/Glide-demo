'use client';

import { useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import analyticsService from '@/services/analyticsService';
import customAnalyticsService from '@/services/customAnalyticsService';

interface PageTrackingOptions {
  trackEngagement?: boolean;
  engagementThreshold?: number; // milliseconds
  trackScrollDepth?: boolean;
  customMetadata?: Record<string, any>;
}

interface EngagementData {
  scrollDepth: number;
  timeActive: number;
  interactions: number;
  lastActivity: number;
}

export function usePageTracking(options: PageTrackingOptions = {}) {
  const pathname = usePathname();
  const { user } = useAuth() as { user: any };
  const {
    trackEngagement = true,
    engagementThreshold = 5000, // 5 seconds
    trackScrollDepth = true,
    customMetadata = {}
  } = options;

  const engagementData = useRef<EngagementData>({
    scrollDepth: 0,
    timeActive: 0,
    interactions: 0,
    lastActivity: Date.now()
  });

  const engagementTimer = useRef<NodeJS.Timeout | null>(null);
  const isActive = useRef(true);
  const maxScrollDepth = useRef(0);

  // Track page view on mount or path change
  useEffect(() => {
    if (!user?.uid) return;

    // Track page view in both analytics services
    analyticsService.trackPageView(pathname, user.uid, {
      ...customMetadata,
      referrer: document.referrer,
      user_agent: navigator.userAgent,
      screen_resolution: `${screen.width}x${screen.height}`,
      viewport_size: `${window.innerWidth}x${window.innerHeight}`
    });

    // Track in custom analytics
    customAnalyticsService.trackPageView(user.uid, pathname);

    // Reset engagement data for new page
    engagementData.current = {
      scrollDepth: 0,
      timeActive: 0,
      interactions: 0,
      lastActivity: Date.now()
    };
    maxScrollDepth.current = 0;
    isActive.current = true;

    // Start engagement tracking
    if (trackEngagement) {
      startEngagementTracking();
    }

    // Cleanup function for when component unmounts or path changes
    return () => {
      if (user?.uid) {
        // Track page duration
        analyticsService.trackPageDuration(pathname, user.uid, {
          ...customMetadata,
          max_scroll_depth: maxScrollDepth.current,
          total_interactions: engagementData.current.interactions,
          time_active: engagementData.current.timeActive
        });

        // Track engagement if threshold met
        if (trackEngagement && engagementData.current.timeActive >= engagementThreshold) {
          analyticsService.trackPageEngagement(pathname, user.uid, {
            ...customMetadata,
            scroll_depth: maxScrollDepth.current,
            time_active: engagementData.current.timeActive,
            interactions: engagementData.current.interactions,
            engagement_score: calculateEngagementScore()
          });
        }
      }

      // Clear timers
      if (engagementTimer.current) {
        clearInterval(engagementTimer.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, user?.uid, trackEngagement, engagementThreshold, customMetadata]);

  // Start engagement tracking
  const startEngagementTracking = useCallback(() => {
    // Track user activity
    const handleActivity = () => {
      engagementData.current.lastActivity = Date.now();
      engagementData.current.interactions++;
      isActive.current = true;
    };

    // Track scroll depth
    const handleScroll = () => {
      if (!trackScrollDepth) return;

      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;
      
      const scrollDepth = Math.round((scrollTop + windowHeight) / documentHeight * 100);
      
      if (scrollDepth > maxScrollDepth.current) {
        maxScrollDepth.current = scrollDepth;
        engagementData.current.scrollDepth = scrollDepth;
      }

      handleActivity();
    };

    // Track visibility changes
    const handleVisibilityChange = () => {
      isActive.current = !document.hidden;
      if (isActive.current) {
        engagementData.current.lastActivity = Date.now();
      }
    };

    // Add event listeners
    const events = ['click', 'keydown', 'mousemove', 'touchstart'];
    events.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    document.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Start engagement timer
    engagementTimer.current = setInterval(() => {
      const now = Date.now();
      const timeSinceLastActivity = now - engagementData.current.lastActivity;
      
      // Consider user active if they interacted within last 30 seconds
      if (isActive.current && timeSinceLastActivity < 30000) {
        engagementData.current.timeActive += 1000; // Add 1 second
      }
    }, 1000);

    // Cleanup function
    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity);
      });
      document.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      
      if (engagementTimer.current) {
        clearInterval(engagementTimer.current);
      }
    };
  }, [trackScrollDepth]);

  // Calculate engagement score (0-100)
  const calculateEngagementScore = useCallback(() => {
    const timeScore = Math.min(engagementData.current.timeActive / 60000 * 20, 40); // Max 40 points for time (3 minutes = max)
    const scrollScore = Math.min(engagementData.current.scrollDepth * 0.3, 30); // Max 30 points for scroll
    const interactionScore = Math.min(engagementData.current.interactions * 2, 30); // Max 30 points for interactions
    
    return Math.round(timeScore + scrollScore + interactionScore);
  }, []);

  // Manual tracking functions
  const trackCustomEvent = useCallback((eventName: string, parameters: Record<string, any> = {}) => {
    if (!user?.uid) return;
    
    analyticsService.trackCustomEvent(eventName, {
      page_path: pathname,
      user_id: user.uid,
      ...customMetadata,
      ...parameters
    });
    
    // Count as interaction
    engagementData.current.interactions++;
    engagementData.current.lastActivity = Date.now();
  }, [pathname, user?.uid, customMetadata]);

  const trackUserAction = useCallback((action: string, metadata: Record<string, any> = {}) => {
    trackCustomEvent('user_action', {
      action,
      ...metadata
    });
  }, [trackCustomEvent]);

  // Get current engagement data
  const getCurrentEngagement = useCallback(() => {
    return {
      timeOnPage: analyticsService.getCurrentPageDuration(pathname),
      scrollDepth: maxScrollDepth.current,
      interactions: engagementData.current.interactions,
      timeActive: engagementData.current.timeActive,
      engagementScore: calculateEngagementScore()
    };
  }, [pathname, calculateEngagementScore]);

  return {
    trackCustomEvent,
    trackUserAction,
    getCurrentEngagement,
    pathname,
    userId: user?.uid
  };
}

// Hook for tracking specific page types
export function useDashboardTracking() {
  return usePageTracking({
    trackEngagement: true,
    engagementThreshold: 3000, // 3 seconds for dashboard
    trackScrollDepth: true,
    customMetadata: {
      page_type: 'dashboard'
    }
  });
}

export function useStudyCenterTracking(toolName?: string) {
  return usePageTracking({
    trackEngagement: true,
    engagementThreshold: 5000, // 5 seconds for study tools
    trackScrollDepth: true,
    customMetadata: {
      page_type: 'study_center',
      tool_name: toolName
    }
  });
}

export function useCourseTracking(courseId?: string) {
  return usePageTracking({
    trackEngagement: true,
    engagementThreshold: 4000, // 4 seconds for course pages
    trackScrollDepth: true,
    customMetadata: {
      page_type: 'course',
      course_id: courseId
    }
  });
}

export function useAssignmentTracking(assignmentId?: string, courseId?: string) {
  return usePageTracking({
    trackEngagement: true,
    engagementThreshold: 10000, // 10 seconds for assignments (longer engagement)
    trackScrollDepth: true,
    customMetadata: {
      page_type: 'assignment',
      assignment_id: assignmentId,
      course_id: courseId
    }
  });
}
