'use client';

import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import analyticsService from '@/services/analyticsService';
import customAnalyticsService from '@/services/customAnalyticsService';

/**
 * Global page tracker component that handles app-wide analytics
 * Should be placed in the root layout to track session-level metrics
 */
export function PageTracker() {
  const { user } = useAuth() as { user: any };

  useEffect(() => {
    // Track app initialization
    if (user?.uid) {
      analyticsService.trackCustomEvent('app_initialized', {
        user_id: user.uid,
        timestamp: new Date().toISOString(),
        user_agent: navigator.userAgent,
        screen_resolution: `${screen.width}x${screen.height}`,
        viewport_size: `${window.innerWidth}x${window.innerHeight}`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        language: navigator.language
      });
    }

    // Handle app visibility changes
    const handleVisibilityChange = () => {
      if (user?.uid) {
        analyticsService.trackCustomEvent('app_visibility_change', {
          user_id: user.uid,
          visible: !document.hidden,
          timestamp: new Date().toISOString()
        });
      }
    };

    // Handle beforeunload (user leaving the app)
    const handleBeforeUnload = () => {
      if (user?.uid) {
        // Track session end
        analyticsService.trackSessionDuration(user.uid, {
          end_reason: 'page_unload'
        });

        // End custom analytics session
        customAnalyticsService.endSession(user.uid);

        // Cleanup any remaining page tracking
        analyticsService.cleanup(user.uid);
      }
    };

    // Handle page focus/blur for engagement tracking
    const handleFocus = () => {
      if (user?.uid) {
        analyticsService.trackCustomEvent('app_focus', {
          user_id: user.uid,
          timestamp: new Date().toISOString()
        });
      }
    };

    const handleBlur = () => {
      if (user?.uid) {
        analyticsService.trackCustomEvent('app_blur', {
          user_id: user.uid,
          timestamp: new Date().toISOString()
        });
      }
    };

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);

    // Periodic session heartbeat (every 5 minutes)
    const heartbeatInterval = setInterval(() => {
      if (user?.uid && !document.hidden) {
        analyticsService.trackCustomEvent('session_heartbeat', {
          user_id: user.uid,
          timestamp: new Date().toISOString(),
          session_duration: Date.now() - analyticsService.sessionStartTime
        });
      }
    }, 5 * 60 * 1000); // 5 minutes

    // Cleanup function
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
      clearInterval(heartbeatInterval);
    };
  }, [user?.uid]);

  // This component doesn't render anything
  return null;
}

/**
 * Hook for tracking specific user actions across the app
 */
export function useGlobalTracking() {
  const { user } = useAuth() as { user: any };

  const trackUserAction = (action: string, metadata: Record<string, any> = {}) => {
    if (!user?.uid) return;

    analyticsService.trackCustomEvent('global_user_action', {
      user_id: user.uid,
      action,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  };

  const trackFeatureUsage = (feature: string, metadata: Record<string, any> = {}) => {
    if (!user?.uid) return;

    analyticsService.trackCustomEvent('feature_usage', {
      user_id: user.uid,
      feature,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  };

  const trackError = (error: Error, context: Record<string, any> = {}) => {
    if (!user?.uid) return;

    analyticsService.trackError('frontend_error', error.message, {
      user_id: user.uid,
      stack: error.stack,
      ...context
    });
  };

  const trackPerformance = (metric: string, value: number, metadata: Record<string, any> = {}) => {
    if (!user?.uid) return;

    analyticsService.trackPerformance(metric, value, {
      user_id: user.uid,
      ...metadata
    });
  };

  return {
    trackUserAction,
    trackFeatureUsage,
    trackError,
    trackPerformance,
    userId: user?.uid
  };
}
