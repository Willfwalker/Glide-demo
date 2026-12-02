import { analytics } from '../config/firebase';
import { logEvent } from 'firebase/analytics';

class AnalyticsService {
  constructor() {
    this.isEnabled = analytics !== null;
    this.pageStartTimes = new Map(); // Track when users enter pages
    this.sessionStartTime = Date.now(); // Track session start
    this.dailyUserTracked = false; // Track if we've logged daily user for this session
  }

  // Track AI tool usage
  trackAIToolUsage(toolName, userId, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'ai_tool_used', {
      tool_name: toolName,
      user_id: userId,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track Canvas interactions
  trackCanvasInteraction(action, courseId, assignmentId = null, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'canvas_interaction', {
      action,
      course_id: courseId,
      assignment_id: assignmentId,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track study center engagement
  trackStudyCenterEngagement(toolName, action, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'study_center_engagement', {
      tool_name: toolName,
      action,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track user journey
  trackUserJourney(page, action, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'user_journey', {
      page,
      action,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track performance metrics
  trackPerformance(metric, value, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'performance_metric', {
      metric_name: metric,
      metric_value: value,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track errors
  trackError(errorType, errorMessage, context = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'error_occurred', {
      error_type: errorType,
      error_message: errorMessage,
      timestamp: new Date().toISOString(),
      ...context
    });
  }

  // Track conversions (e.g., assignment submissions, quiz completions)
  trackConversion(conversionType, value = 0, metadata = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'conversion', {
      conversion_type: conversionType,
      value,
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track custom events
  trackCustomEvent(eventName, parameters = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, eventName, {
      timestamp: new Date().toISOString(),
      ...parameters
    });
  }

  // Track page views
  trackPageView(pagePath, userId, metadata = {}) {
    if (!this.isEnabled) return;

    // Track daily active user (only once per session)
    if (!this.dailyUserTracked && userId) {
      this.trackDailyActiveUser(userId);
      this.dailyUserTracked = true;
    }

    // Record page start time for duration tracking
    this.pageStartTimes.set(pagePath, Date.now());

    logEvent(analytics, 'page_view', {
      page_path: pagePath,
      user_id: userId,
      timestamp: new Date().toISOString(),
      session_start_time: new Date(this.sessionStartTime).toISOString(),
      ...metadata
    });
  }

  // Track page duration when user leaves
  trackPageDuration(pagePath, userId, metadata = {}) {
    if (!this.isEnabled) return;

    const startTime = this.pageStartTimes.get(pagePath);
    if (!startTime) return;

    const duration = Date.now() - startTime;
    this.pageStartTimes.delete(pagePath);

    logEvent(analytics, 'page_duration', {
      page_path: pagePath,
      user_id: userId,
      duration_ms: duration,
      duration_seconds: Math.round(duration / 1000),
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track daily active users
  trackDailyActiveUser(userId, metadata = {}) {
    if (!this.isEnabled) return;

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

    logEvent(analytics, 'daily_active_user', {
      user_id: userId,
      date: today,
      timestamp: new Date().toISOString(),
      session_start_time: new Date(this.sessionStartTime).toISOString(),
      ...metadata
    });
  }

  // Track session duration
  trackSessionDuration(userId, metadata = {}) {
    if (!this.isEnabled) return;

    const sessionDuration = Date.now() - this.sessionStartTime;

    logEvent(analytics, 'session_duration', {
      user_id: userId,
      session_duration_ms: sessionDuration,
      session_duration_minutes: Math.round(sessionDuration / 60000),
      session_start_time: new Date(this.sessionStartTime).toISOString(),
      timestamp: new Date().toISOString(),
      ...metadata
    });
  }

  // Track page engagement (time spent actively on page)
  trackPageEngagement(pagePath, userId, engagementData = {}) {
    if (!this.isEnabled) return;

    logEvent(analytics, 'page_engagement', {
      page_path: pagePath,
      user_id: userId,
      timestamp: new Date().toISOString(),
      ...engagementData
    });
  }

  // Get current page duration (without ending tracking)
  getCurrentPageDuration(pagePath) {
    const startTime = this.pageStartTimes.get(pagePath);
    if (!startTime) return 0;
    return Date.now() - startTime;
  }

  // Clean up page tracking (call on app unmount)
  cleanup(userId) {
    // Track session duration before cleanup
    if (userId) {
      this.trackSessionDuration(userId);
    }

    // Track duration for any remaining pages
    for (const [pagePath, startTime] of this.pageStartTimes.entries()) {
      if (userId) {
        const duration = Date.now() - startTime;
        logEvent(analytics, 'page_duration', {
          page_path: pagePath,
          user_id: userId,
          duration_ms: duration,
          duration_seconds: Math.round(duration / 1000),
          timestamp: new Date().toISOString(),
          cleanup: true
        });
      }
    }

    this.pageStartTimes.clear();
  }
}

// Create singleton instance
const analyticsService = new AnalyticsService();

export default analyticsService;