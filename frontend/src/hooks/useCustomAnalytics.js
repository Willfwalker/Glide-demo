import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import customAnalyticsService from '../services/customAnalyticsService';

/**
 * Custom hook for tracking analytics events
 * Provides convenient methods for tracking various user actions
 */
export function useCustomAnalytics() {
  const { user } = useAuth();

  // Track AI tool usage
  const trackAITool = useCallback((toolName, success = true, duration = null, metadata = {}) => {
    if (!user?.uid) return;
    customAnalyticsService.trackAIToolUsage(user.uid, toolName, success, duration, metadata);
  }, [user?.uid]);

  // Track practice quiz
  const trackPracticeQuiz = useCallback((quizId, completed, score = null, duration = null) => {
    if (!user?.uid) return;
    customAnalyticsService.trackPracticeQuizCompletion(user.uid, quizId, completed, score, duration);
  }, [user?.uid]);

  // Track flashcard session
  const trackFlashcards = useCallback((cardCount, duration) => {
    if (!user?.uid) return;
    customAnalyticsService.trackFlashcardSession(user.uid, cardCount, duration);
  }, [user?.uid]);

  // Track notes generation
  const trackNotes = useCallback((noteType, success = true) => {
    if (!user?.uid) return;
    customAnalyticsService.trackNotesGeneration(user.uid, noteType, success);
  }, [user?.uid]);

  // Track page view
  const trackPageView = useCallback((pagePath) => {
    if (!user?.uid) return;
    customAnalyticsService.trackPageView(user.uid, pagePath);
  }, [user?.uid]);

  // Track error
  const trackError = useCallback((errorType, endpoint, errorMessage, context = {}) => {
    customAnalyticsService.trackError(user?.uid, errorType, endpoint, errorMessage, context);
  }, [user?.uid]);

  // Track page load time
  const trackPageLoadTime = useCallback((pagePath, loadTime) => {
    if (!user?.uid) return;
    customAnalyticsService.trackPageLoadTime(user.uid, pagePath, loadTime);
  }, [user?.uid]);

  // Track weekly plan creation
  const trackWeeklyPlanCreation = useCallback((taskCount) => {
    if (!user?.uid) return;
    customAnalyticsService.trackWeeklyPlanCreation(user.uid, taskCount);
  }, [user?.uid]);

  // Track weekly plan completion
  const trackWeeklyPlanCompletion = useCallback((completedCount, totalCount) => {
    if (!user?.uid) return;
    customAnalyticsService.trackWeeklyPlanCompletion(user.uid, completedCount, totalCount);
  }, [user?.uid]);

  // End session
  const endSession = useCallback(() => {
    if (!user?.uid) return;
    customAnalyticsService.endSession(user.uid);
  }, [user?.uid]);

  return {
    trackAITool,
    trackPracticeQuiz,
    trackFlashcards,
    trackNotes,
    trackPageView,
    trackError,
    trackPageLoadTime,
    trackWeeklyPlanCreation,
    trackWeeklyPlanCompletion,
    endSession
  };
}

