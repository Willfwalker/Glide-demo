import { db } from '../config/firebase';
import { doc, setDoc, getDoc, Timestamp, collection, addDoc, updateDoc, increment } from 'firebase/firestore';
import { TEST_MODE_ENABLED } from '../config/testSchools';

/**
 * Custom Analytics Service for Firestore-based analytics tracking
 *
 * This service handles custom analytics that are stored in Firestore,
 * separate from Google Analytics. It provides more control over data
 * and allows for custom queries and reporting.
 *
 * Analytics Categories:
 * 1. Feature Usage Tracking - AI tools and feature usage
 * 2. User Engagement Metrics - Sessions, page views, return rates
 * 3. Study Tool Performance - Quiz completion, flashcard sessions, notes
 * 4. Error & Performance Tracking - API failures, load times
 * 5. Mobile vs Desktop Usage - Device type tracking
 * 6. Daily Signups - New user registrations
 */
class CustomAnalyticsService {
  constructor() {
    // Disable analytics in test mode since we don't have real Firebase auth
    this.isEnabled = !TEST_MODE_ENABLED;
    this.lastLoginCheckDate = null; // Cache to prevent multiple checks per day
    this.sessionId = null; // Current session ID
    this.sessionStartTime = null; // Session start timestamp
    this.currentPageStartTime = null; // Current page start time
    this.currentPage = null; // Current page path
  }

  /**
   * Check if an error is a "document already exists" error
   * This can happen due to race conditions or retries
   * @param {Error} error - The error to check
   * @returns {boolean}
   */
  isDocumentExistsError(error) {
    return error?.code === 'already-exists' ||
           error?.message?.includes('already exists') ||
           error?.message?.includes('Document already exists');
  }

  /**
   * Get the current date in YYYY-MM-DD format (local timezone)
   * This ensures we track by calendar day, not 24-hour periods
   */
  getCurrentDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Generate a unique session ID
   */
  generateSessionId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get device type (mobile, tablet, desktop)
   */
  getDeviceType() {
    if (typeof window === 'undefined') return 'unknown';

    const userAgent = window.navigator.userAgent.toLowerCase();
    const width = window.innerWidth;

    if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(userAgent)) {
      return 'tablet';
    }
    if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(userAgent)) {
      return 'mobile';
    }
    if (width <= 768) {
      return 'mobile';
    }
    if (width <= 1024) {
      return 'tablet';
    }
    return 'desktop';
  }

  // ============================================================================
  // 1. FEATURE USAGE TRACKING
  // ============================================================================

  /**
   * Track AI tool usage
   * @param {string} userId - User ID
   * @param {string} toolName - Name of the AI tool (e.g., 'flashcards', 'study-guide')
   * @param {boolean} success - Whether the tool usage was successful
   * @param {number} duration - Duration in milliseconds (optional)
   * @param {Object} metadata - Additional metadata
   */
  async trackAIToolUsage(userId, toolName, success = true, duration = null, metadata = {}) {
    if (!this.isEnabled || !userId) return;

    try {
      const currentDate = this.getCurrentDate();
      const docId = `${userId}_${currentDate}_${toolName}`;
      const docRef = doc(db, 'analytics', 'featureUsage', 'entries', docId);

      // Get existing data or create new
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        // Update existing document
        const data = docSnap.data();
        const newCount = (data.count || 0) + 1;
        const newSuccessCount = success ? (data.successCount || 0) + 1 : (data.successCount || 0);
        const newFailureCount = !success ? (data.failureCount || 0) + 1 : (data.failureCount || 0);

        // Calculate average duration if provided
        let newAvgDuration = data.avgDuration || 0;
        if (duration !== null) {
          const totalDuration = (data.avgDuration || 0) * (data.count || 0) + duration;
          newAvgDuration = totalDuration / newCount;
        }

        await updateDoc(docRef, {
          count: newCount,
          successCount: newSuccessCount,
          failureCount: newFailureCount,
          avgDuration: newAvgDuration,
          lastUsed: Timestamp.now(),
          updatedAt: Timestamp.now()
        });
      } else {
        // Create new document
        await setDoc(docRef, {
          userId,
          toolName,
          date: currentDate,
          count: 1,
          successCount: success ? 1 : 0,
          failureCount: success ? 0 : 1,
          avgDuration: duration || 0,
          deviceType: this.getDeviceType(),
          lastUsed: Timestamp.now(),
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
          ...metadata
        });
      }

    } catch (error) {
      console.error('[Custom Analytics] Error tracking AI tool usage:', error);
    }
  }

  /**
   * Track practice quiz completion
   * @param {string} userId - User ID
   * @param {string} quizId - Quiz ID
   * @param {boolean} completed - Whether quiz was completed
   * @param {number} score - Score percentage (0-100)
   * @param {number} duration - Duration in milliseconds
   */
  async trackPracticeQuizCompletion(userId, quizId, completed, score = null, duration = null) {
    if (!this.isEnabled || !userId) return;

    try {
      await addDoc(collection(db, 'analytics/studyToolPerformance/practiceQuizzes'), {
        userId,
        quizId,
        completed,
        score,
        duration,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking practice quiz:', error);
    }
  }

  /**
   * Track flashcard study session
   * @param {string} userId - User ID
   * @param {number} cardCount - Number of cards studied
   * @param {number} duration - Duration in milliseconds
   */
  async trackFlashcardSession(userId, cardCount, duration) {
    if (!this.isEnabled || !userId) return;

    try {
      await addDoc(collection(db, 'analytics/studyToolPerformance/flashcardSessions'), {
        userId,
        cardCount,
        duration,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking flashcard session:', error);
    }
  }

  /**
   * Track notes generation
   * @param {string} userId - User ID
   * @param {string} noteType - Type of notes ('lecture', 'guided', 'doc')
   * @param {boolean} success - Whether generation was successful
   */
  async trackNotesGeneration(userId, noteType, success = true) {
    if (!this.isEnabled || !userId) return;

    try {
      const currentDate = this.getCurrentDate();
      const docId = `${userId}_${currentDate}_${noteType}`;
      const docRef = doc(db, 'analytics', 'studyToolPerformance', 'notesGenerated', docId);

      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        await updateDoc(docRef, {
          count: increment(1),
          successCount: success ? increment(1) : increment(0),
          failureCount: success ? increment(0) : increment(1),
          lastGenerated: Timestamp.now()
        });
      } else {
        await setDoc(docRef, {
          userId,
          noteType,
          date: currentDate,
          count: 1,
          successCount: success ? 1 : 0,
          failureCount: success ? 0 : 1,
          deviceType: this.getDeviceType(),
          lastGenerated: Timestamp.now(),
          createdAt: Timestamp.now()
        });
      }

    } catch (error) {
      console.error('[Custom Analytics] Error tracking notes generation:', error);
    }
  }

  // ============================================================================
  // 2. USER ENGAGEMENT METRICS
  // ============================================================================

  /**
   * Start a new session
   * @param {string} userId - User ID
   */
  startSession(userId) {
    if (!this.isEnabled || !userId) return;

    this.sessionId = this.generateSessionId();
    this.sessionStartTime = Date.now();

  }

  /**
   * Track page view and duration
   * @param {string} userId - User ID
   * @param {string} pagePath - Page path
   */
  async trackPageView(userId, pagePath) {
    if (!this.isEnabled || !userId) return;

    try {
      // Track previous page duration if exists
      if (this.currentPage && this.currentPageStartTime) {
        const duration = Date.now() - this.currentPageStartTime;
        await this.trackPageDuration(userId, this.currentPage, duration);
      }

      // Set new page
      this.currentPage = pagePath;
      this.currentPageStartTime = Date.now();

      // Track page view
      await addDoc(collection(db, 'analytics/pageViews/entries'), {
        userId,
        pagePath,
        sessionId: this.sessionId,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking page view:', error);
    }
  }

  /**
   * Track page duration
   * @param {string} userId - User ID
   * @param {string} pagePath - Page path
   * @param {number} duration - Duration in milliseconds
   */
  async trackPageDuration(userId, pagePath, duration) {
    if (!this.isEnabled || !userId) return;

    try {
      await addDoc(collection(db, 'analytics/pageDurations/entries'), {
        userId,
        pagePath,
        duration,
        durationSeconds: Math.round(duration / 1000),
        sessionId: this.sessionId,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      // Ignore "document already exists" errors - data was already saved
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking page duration:', error);
    }
  }

  /**
   * End current session
   * @param {string} userId - User ID
   */
  async endSession(userId) {
    if (!this.isEnabled || !userId || !this.sessionId) return;

    try {
      // Track final page duration
      if (this.currentPage && this.currentPageStartTime) {
        const duration = Date.now() - this.currentPageStartTime;
        await this.trackPageDuration(userId, this.currentPage, duration);
      }

      // Track session duration
      const sessionDuration = Date.now() - this.sessionStartTime;

      await addDoc(collection(db, 'analytics/sessions/entries'), {
        userId,
        sessionId: this.sessionId,
        duration: sessionDuration,
        durationMinutes: Math.round(sessionDuration / 60000),
        deviceType: this.getDeviceType(),
        startTime: new Date(this.sessionStartTime).toISOString(),
        endTime: new Date().toISOString(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });


      // Reset session data
      this.sessionId = null;
      this.sessionStartTime = null;
      this.currentPage = null;
      this.currentPageStartTime = null;
    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error ending session:', error);
    }
  }

  /**
   * Track daily login for a user
   * Only logs once per calendar day per user
   *
   * Document structure: /analytics/dailyLogins/{userId}_{date}
   * This structure allows for:
   * - Easy querying by user (prefix query)
   * - Easy querying by date (suffix query)
   * - Automatic deduplication (same document ID for same user+date)
   * - Efficient writes (no need to check if document exists first)
   *
   * @param {string} userId - The Firebase Auth user ID
   * @param {Object} metadata - Optional metadata to store with the login event
   * @returns {Promise<boolean>} - Returns true if login was logged, false if already logged today
   */
  async trackDailyLogin(userId, metadata = {}) {
    if (!this.isEnabled || !userId) {
      return false;
    }

    try {
      const currentDate = this.getCurrentDate();

      // Check cache to avoid unnecessary Firestore reads
      if (this.lastLoginCheckDate === currentDate) {
        return false;
      }

      // Document ID format: userId_YYYY-MM-DD
      const docId = `${userId}_${currentDate}`;
      const loginDocRef = doc(db, 'analytics', 'dailyLogins', 'users', docId);

      // Check if we've already logged this user today
      const loginDoc = await getDoc(loginDocRef);

      if (loginDoc.exists()) {
        this.lastLoginCheckDate = currentDate;
        return false;
      }

      // Create the login record
      const loginData = {
        userId,
        date: currentDate,
        timestamp: Timestamp.now(),
        loginTime: new Date().toISOString(),
        userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'unknown',
        deviceType: this.getDeviceType(),
        ...metadata
      };

      // Use setDoc to create or update the document
      // This is idempotent - if called multiple times, it won't create duplicates
      await setDoc(loginDocRef, loginData);

      // Update cache
      this.lastLoginCheckDate = currentDate;

      // Start a new session when user logs in
      this.startSession(userId);

      return true;
    } catch (error) {
      console.error('[Custom Analytics] Error tracking daily login:', error);
      // Don't throw - analytics failures shouldn't break the app
      return false;
    }
  }
  // ============================================================================
  // 3. ERROR & PERFORMANCE TRACKING
  // ============================================================================

  /**
   * Track API errors
   * @param {string} userId - User ID
   * @param {string} errorType - Type of error (e.g., 'api_failure', 'google_drive_error')
   * @param {string} endpoint - API endpoint that failed
   * @param {string} errorMessage - Error message
   * @param {Object} context - Additional context
   */
  async trackError(userId, errorType, endpoint, errorMessage, context = {}) {
    if (!this.isEnabled) return;

    try {
      await addDoc(collection(db, 'analytics/errors/entries'), {
        userId: userId || 'anonymous',
        errorType,
        endpoint,
        errorMessage,
        context,
        deviceType: this.getDeviceType(),
        userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'unknown',
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking error:', error);
    }
  }

  /**
   * Track page load time
   * @param {string} userId - User ID
   * @param {string} pagePath - Page path
   * @param {number} loadTime - Load time in milliseconds
   */
  async trackPageLoadTime(userId, pagePath, loadTime) {
    if (!this.isEnabled || !userId) return;

    try {
      await addDoc(collection(db, 'analytics/performance/pageLoadTimes'), {
        userId,
        pagePath,
        loadTime,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking page load time:', error);
    }
  }

  // ============================================================================
  // 4. DAILY SIGNUPS
  // ============================================================================

  /**
   * Track daily signup
   * @param {string} userId - User ID
   * @param {string} signupMethod - Method used ('email', 'google')
   * @param {Object} metadata - Additional metadata
   */
  async trackDailySignup(userId, signupMethod = 'email', metadata = {}) {
    if (!this.isEnabled || !userId) return;

    try {
      const currentDate = this.getCurrentDate();

      // Store individual signup
      try {
        await addDoc(collection(db, 'analytics/dailySignups/users'), {
          userId,
          signupMethod,
          date: currentDate,
          timestamp: Timestamp.now(),
          deviceType: this.getDeviceType(),
          userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'unknown',
          ...metadata
        });
      } catch (addError) {
        if (!this.isDocumentExistsError(addError)) {
          throw addError;
        }
      }

      // Update daily count
      const countDocRef = doc(db, 'analytics', 'dailySignups', 'counts', currentDate);
      const countDoc = await getDoc(countDocRef);

      if (countDoc.exists()) {
        await updateDoc(countDocRef, {
          total: increment(1),
          [signupMethod]: increment(1),
          updatedAt: Timestamp.now()
        });
      } else {
        await setDoc(countDocRef, {
          date: currentDate,
          total: 1,
          email: signupMethod === 'email' ? 1 : 0,
          google: signupMethod === 'google' ? 1 : 0,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now()
        });
      }

    } catch (error) {
      console.error('[Custom Analytics] Error tracking daily signup:', error);
    }
  }

  // ============================================================================
  // 5. WEEKLY PLAN USAGE
  // ============================================================================

  /**
   * Track weekly plan creation
   * @param {string} userId - User ID
   * @param {number} taskCount - Number of tasks in plan
   */
  async trackWeeklyPlanCreation(userId, taskCount) {
    if (!this.isEnabled || !userId) return;

    try {
      await addDoc(collection(db, 'analytics/studyToolPerformance/weeklyPlans'), {
        userId,
        action: 'created',
        taskCount,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking weekly plan creation:', error);
    }
  }

  /**
   * Track weekly plan task completion
   * @param {string} userId - User ID
   * @param {number} completedCount - Number of completed tasks
   * @param {number} totalCount - Total number of tasks
   */
  async trackWeeklyPlanCompletion(userId, completedCount, totalCount) {
    if (!this.isEnabled || !userId) return;

    try {
      const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

      await addDoc(collection(db, 'analytics/studyToolPerformance/weeklyPlans'), {
        userId,
        action: 'completed',
        completedCount,
        totalCount,
        completionRate,
        deviceType: this.getDeviceType(),
        timestamp: Timestamp.now(),
        date: this.getCurrentDate()
      });

    } catch (error) {
      if (this.isDocumentExistsError(error)) {
        return;
      }
      console.error('[Custom Analytics] Error tracking weekly plan completion:', error);
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Get daily login stats for a user
   * Useful for displaying user engagement history
   *
   * @param {string} userId - The Firebase Auth user ID
   * @param {string} date - Date in YYYY-MM-DD format (defaults to today)
   * @returns {Promise<Object|null>}
   */
  async getDailyLoginStats(userId, date = null) {
    if (!userId) return null;

    try {
      const targetDate = date || this.getCurrentDate();
      const docId = `${userId}_${targetDate}`;
      const loginDocRef = doc(db, 'analytics', 'dailyLogins', 'users', docId);

      const loginDoc = await getDoc(loginDocRef);

      if (loginDoc.exists()) {
        return loginDoc.data();
      }

      return null;
    } catch (error) {
      console.error('[Custom Analytics] Error getting daily login stats:', error);
      return null;
    }
  }

  /**
   * Reset the daily login cache
   * Useful for testing or when you want to force a re-check
   */
  resetCache() {
    this.lastLoginCheckDate = null;
  }

  /**
   * Enable or disable analytics tracking
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
  }
}

// Create singleton instance
const customAnalyticsService = new CustomAnalyticsService();

export default customAnalyticsService;

