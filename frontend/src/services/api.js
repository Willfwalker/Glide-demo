'use client';

import { auth } from '../config/firebase';
import { TEST_MODE_ENABLED, TEST_SCHOOLS } from '../config/testSchools';

// ============================================================================
// URL CONFIGURATION
// ============================================================================

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');
const AUTH_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '') + '/auth';
const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');
const AI_BACKEND_URL = process.env.NEXT_PUBLIC_AI_BACKEND_URL || 'http://localhost:8000';
const GENOA_API_URL = process.env.NEXT_PUBLIC_GENOA_API_URL || 'http://localhost:8000/api';

// ============================================================================
// TEST MODE HELPERS
// ============================================================================

const SELECTED_SCHOOL_KEY = 'glide_test_selected_school';

const getSelectedSchool = () => {
  if (!TEST_MODE_ENABLED || typeof window === 'undefined') return null;
  const savedSchoolId = localStorage.getItem(SELECTED_SCHOOL_KEY);
  if (savedSchoolId) {
    return TEST_SCHOOLS.find(s => s.id === savedSchoolId) || TEST_SCHOOLS[0];
  }
  return TEST_SCHOOLS[0];
};

export const getTestModeHeaders = () => {
  if (!TEST_MODE_ENABLED) return {};
  const school = getSelectedSchool();
  if (!school) return {};
  return {
    'x-test-mode': 'true',
    'x-test-canvas-url': school.canvasUrl || '',
    'x-test-api-key': school.apiKey || '',
  };
};

export const isInTestMode = () => TEST_MODE_ENABLED;

// ============================================================================
// AUTHENTICATION HELPERS
// ============================================================================

const getCurrentUser = () => {
  if (TEST_MODE_ENABLED) {
    return {
      uid: 'test-user-uid-12345',
      email: 'test@glide.dev',
      getIdToken: async () => 'test-mode-token',
      providerData: [{ providerId: 'test' }],
    };
  }
  return auth.currentUser;
};

export const getIdToken = async (forceRefresh = false) => {
  if (TEST_MODE_ENABLED) {
    return 'test-mode-token';
  }
  const user = getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  try {
    return await user.getIdToken(forceRefresh);
  } catch (error) {
    if (!forceRefresh) return await user.getIdToken(true);
    throw error;
  }
};

export const getCurrentUserId = () => {
  const user = getCurrentUser();
  return user ? user.uid : null;
};


// ============================================================================
// CORE API REQUEST HELPERS (DRY)
// ============================================================================

const joinUrl = (base, path) => {
  if (!path) return base;
  return `${base}/${path.replace(/^\//, '')}`;
};

const readErrorData = async (response) => {
  try {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { text };
    }
  } catch {
    return null;
  }
};

const toApiError = (message, response, data = null) => {
  const error = new Error(message);
  error.status = response.status;
  error.statusText = response.statusText;
  error.url = response.url;
  error.data = data;
  error.response = { status: response.status, data };

  if (data && typeof data === 'object') {
    if (data.code && !error.code) error.code = data.code;
    if (data.requiresUserName) error.requiresUserName = true;
    if (data.requiresAuth) error.requiresAuth = true;
    if (data.authUrl) error.authUrl = data.authUrl;
  }

  return error;
};

const toNetworkError = (error, url) => {
  const message = error instanceof Error ? error.message : 'Network request failed';
  const networkError = new Error(`Network error while requesting ${url}: ${message}`);
  networkError.code = 'NETWORK_ERROR';
  networkError.url = url;
  networkError.cause = error;
  return networkError;
};

const handleApiError = async (response, context) => {
  const errorData = await readErrorData(response);

  // Canvas API key expiration
  if (response.status === 401 && errorData?.code === 'CANVAS_API_KEY_EXPIRED') {
    const error = toApiError(errorData.message || 'Canvas API key expired', response, errorData);
    error.code = 'CANVAS_API_KEY_EXPIRED';
    error.canvasUrl = errorData.canvasUrl;
    error.institutionName = errorData.institutionName;

    if (typeof window !== 'undefined' && errorData.canvasUrl) {
      window.dispatchEvent(new CustomEvent('canvas-api-key-expired', {
        detail: { canvasUrl: errorData.canvasUrl, institutionName: errorData.institutionName || '' }
      }));
    }

    throw error;
  }

  let errorMessage = `${context} (${response.status})`;
  if (errorData && typeof errorData === 'object') {
    errorMessage = errorData.error || errorData.message || errorData.detail || errorData.text || errorMessage;
  } else {
    errorMessage = `${errorMessage} - ${response.statusText}`;
  }

  throw toApiError(errorMessage, response, errorData);
};

/**
 * Core authenticated API request - handles auth, headers, and error handling
 */
const apiRequest = async (endpoint, options = {}, baseUrl = API_URL) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  const requestUrl = joinUrl(baseUrl, endpoint);

  let response;
  try {
    response = await fetch(requestUrl, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...testHeaders,
        ...options.headers,
      },
      cache: options.cache || 'no-store',
    });
  } catch (error) {
    throw toNetworkError(error, requestUrl);
  }

  if (!response.ok) {
    await handleApiError(response, `API request failed: ${endpoint}`);
  }
  if (response.status === 204) return null;
  return response.json();
};

/**
 * File upload request - handles multipart/form-data
 */
const uploadRequest = async (endpoint, formData, baseUrl = API_URL) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  const requestUrl = joinUrl(baseUrl, endpoint);

  let response;
  try {
    response = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        ...testHeaders,
      },
      body: formData,
    });
  } catch (error) {
    throw toNetworkError(error, requestUrl);
  }

  if (!response.ok) {
    await handleApiError(response, `Upload request failed: ${endpoint}`);
  }
  return response.json();
};

/**
 * Request that returns blob (for file downloads)
 */
const blobRequest = async (endpoint, options = {}, baseUrl = API_URL) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  const requestUrl = joinUrl(baseUrl, endpoint);

  let response;
  try {
    response = await fetch(requestUrl, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        ...testHeaders,
        ...options.headers,
      },
    });
  } catch (error) {
    throw toNetworkError(error, requestUrl);
  }

  if (!response.ok) {
    await handleApiError(response, `Blob request failed: ${endpoint}`);
  }
  return response.blob();
};

// Shorthand helpers for different base URLs
const authApiRequest = (endpoint, options) => apiRequest(endpoint, options, AUTH_URL);
const aiToolsRequest = (endpoint, options) => apiRequest(endpoint, options, AI_TOOLS_API_URL);

// ============================================================================
// DEBUG & CONNECTIVITY
// ============================================================================

export const testBackendConnectivity = async () => {
  const results = { timestamp: new Date().toISOString(), tests: {} };

  try {
    const expressResponse = await fetch(API_URL.replace('/api', '/health'));
    results.tests.expressBackend = {
      url: API_URL.replace('/api', '/health'),
      status: expressResponse.status,
      ok: expressResponse.ok,
      data: expressResponse.ok ? await expressResponse.json() : null,
    };
  } catch (error) {
    results.tests.expressBackend = { ok: false, error: error.message };
  }

  try {
    const aiToolsResponse = await fetch(AI_TOOLS_API_URL.replace('/api', '/health'), {
      signal: AbortSignal.timeout(3000)
    }).catch(() => ({ ok: false, status: 0 }));
    results.tests.aiToolsBackend = {
      status: aiToolsResponse.status,
      ok: aiToolsResponse.ok,
    };
  } catch {
    results.tests.aiToolsBackend = { ok: false };
  }

  return results;
};

export const testAuthentication = async () => {
  try {
    const result = await aiToolsRequest('study-guide/auth-test');
    const user = getCurrentUser();
    return { success: true, data: result, user: user ? { uid: user.uid, email: user.email } : null };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ============================================================================
// AUTHENTICATION & REGISTRATION
// ============================================================================

export const registerUser = async (userData) => {
  const response = await fetch(joinUrl(AUTH_URL, 'register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Registration failed: ${response.status}`);
  }
  return response.json();
};

export const registerUserWithGoogleOAuth = async (userData) => {
  const response = await fetch(`${AI_BACKEND_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Registration failed: ${response.status}`);
  }
  return response.json();
};

export const completeRegistrationWithGoogleOAuth = async (userId, googleAuthCode) => {
  const response = await fetch(`${AI_BACKEND_URL}/api/v1/auth/register`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, googleAuthCode }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Registration failed: ${response.status}`);
  }
  return response.json();
};

export const getGoogleOAuthUrl = (userId) =>
  apiRequest('google/auth', { method: 'POST', body: JSON.stringify({ userId }) }, AI_BACKEND_URL + '/api/v1');

// ============================================================================
// CANVAS CREDENTIALS
// ============================================================================

export const validateCanvasCredentials = async (credentials) => {
  const response = await fetch(joinUrl(AUTH_URL, 'validate-canvas-credentials'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Validation failed: ${response.status}`);
  }
  return response.json();
};

export const storeCanvasCredentialsForSetup = async (credentials) => {
  const result = await authApiRequest('store-canvas-credentials', { method: 'POST', body: JSON.stringify(credentials) });
  try {
    await authApiRequest('user/setup-complete', {
      method: 'POST',
      body: JSON.stringify({ completed: true, completedAt: new Date().toISOString() })
    });
  } catch { /* Don't fail if setup marking fails */ }
  return result;
};

export const storeCanvasCredentials = (credentials) =>
  authApiRequest('canvas-credentials', { method: 'POST', body: JSON.stringify(credentials) });

export const getCanvasCredentials = () => authApiRequest('canvas-credentials');

// ============================================================================
// USER COURSES
// ============================================================================

export const getUserCourses = () => authApiRequest('courses');
export const refreshUserCourses = () => authApiRequest('courses/refresh', { method: 'POST' });
export const updateCourseStatus = () => authApiRequest('courses/update-status', { method: 'POST' });
export const ensureUserHasCourses = () => authApiRequest('courses/ensure', { method: 'POST' });

export const storeUserConsent = (consentData) =>
  authApiRequest('consent', { method: 'POST', body: JSON.stringify(consentData) });

// ============================================================================
// COURSES DATA (Phase 2)
// ============================================================================

export const getTwoStageData = () => apiRequest('two-stage-data');
export const getDetailedCourseData = () => apiRequest('courses/detailed');
export const getCurrentCoursesData = (forceRefresh = false) =>
  apiRequest(`courses/current${forceRefresh ? '?forceRefresh=true' : ''}`);

// Get course detail section (lazy loading for course details page)
// Section options: home, people, modules, pages, files, syllabus, settings
export const getCourseDetailSection = (courseId, section) =>
  apiRequest(`courses/${courseId}/details?section=${section}`);

// Mark a module item as done (must_mark_done completion requirement)
export const markModuleItemDone = (courseId, moduleId, itemId) =>
  apiRequest(`courses/${courseId}/modules/${moduleId}/items/${itemId}/done`, { method: 'PUT' });

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================

export const getRecentAnnouncementsData = (limit = 10, forceRefresh = false, daysBack = 14) =>
  apiRequest(`announcements/recent?limit=${limit}&daysBack=${daysBack}${forceRefresh ? '&forceRefresh=true' : ''}`);

export const getAllAnnouncementsData = (limit = 500, forceRefresh = false) =>
  apiRequest(`announcements/all?limit=${limit}${forceRefresh ? '&forceRefresh=true' : ''}`);

export const getCourseAnnouncements = (courseId, forceRefresh = false) =>
  apiRequest(`courses/${courseId}/announcements${forceRefresh ? '?forceRefresh=true' : ''}`);

// ============================================================================
// ASSIGNMENTS
// ============================================================================

export const getUpcomingAssignmentsData = (limit = 20, forceRefresh = false) =>
  apiRequest(`assignments/upcoming?limit=${limit}${forceRefresh ? '&forceRefresh=true' : ''}`);

export const getAllAssignmentsData = (limit = 500, forceRefresh = false) =>
  apiRequest(`assignments/all?limit=${limit}${forceRefresh ? '&forceRefresh=true' : ''}`);

export const getCourseAssignments = (courseId, forceRefresh = false, includeDetails = true) => {
  const params = new URLSearchParams();
  if (forceRefresh) params.append('forceRefresh', 'true');
  if (includeDetails !== undefined) params.append('includeDetails', includeDetails.toString());
  return apiRequest(`courses/${courseId}/assignments${params.toString() ? '?' + params.toString() : ''}`);
};

export const getAssignmentDetails = async (courseId, assignmentId) => {
  try {
    return await apiRequest(`courses/${courseId}/assignments/${assignmentId}/details`);
  } catch (error) {
    if (error.message?.includes('404')) return null;
    throw error;
  }
};

export const getAssignmentRubric = (courseId, assignmentId) =>
  apiRequest(`courses/${courseId}/assignments/${assignmentId}/rubric`);

export const getAssignmentsForCalendar = async () => {
  const courseData = await getDetailedCourseData();
  const assignments = [];
  if (courseData?.courses) {
    courseData.courses.forEach(course => {
      if (course.assignments?.length) {
        course.assignments.forEach(assignment => {
          if (assignment.due_at) {
            assignments.push({
              ...assignment,
              course_name: course.name || assignment.course_name,
              course_code: course.course_code || assignment.course_code,
              course_id: course.id || assignment.course_id
            });
          }
        });
      }
    });
  }
  return assignments.sort((a, b) => new Date(a.due_at) - new Date(b.due_at));
};

// ============================================================================
// SUBMISSIONS
// ============================================================================

export const submitAssignment = (courseId, assignmentId, submissionData) =>
  apiRequest(`courses/${courseId}/assignments/${assignmentId}/submissions`, {
    method: 'POST',
    body: JSON.stringify(submissionData)
  });

export const uploadSubmissionFile = (courseId, assignmentId, userId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  return uploadRequest(`courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/files`, formData);
};

export const getSubmissionDetails = (courseId, assignmentId, userId = 'self') =>
  apiRequest(`courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/details`);

export const downloadSubmissionFile = (courseId, assignmentId, userId = 'self', fileId) =>
  blobRequest(`courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/files/${fileId}/download`);

export const addSubmissionComment = (courseId, assignmentId, userId = 'self', comment, attempt = null) => {
  const body = { comment: comment.trim() };
  if (attempt) body.attempt = attempt;
  return apiRequest(`courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/comments`, {
    method: 'POST',
    body: JSON.stringify(body)
  });
};

// ============================================================================
// FAVORITE COURSES
// ============================================================================

export const getFavoriteCourses = () => apiRequest('favorite-courses');

export const addFavoriteCourse = (courseId, color = null) => {
  const data = { courseId };
  if (color) data.color = color;
  return apiRequest('favorite-courses', { method: 'POST', body: JSON.stringify(data) });
};

export const removeFavoriteCourse = (courseId) =>
  apiRequest(`favorite-courses/${courseId}`, { method: 'DELETE' });

export const updateFavoriteCourseColor = (courseId, color) =>
  apiRequest(`favorite-courses/${courseId}/color`, { method: 'PATCH', body: JSON.stringify({ color }) });

export const updateFavoriteCourseDisplayName = (courseId, displayName) =>
  apiRequest(`favorite-courses/${courseId}/display-name`, { method: 'PATCH', body: JSON.stringify({ displayName }) });

export const getRemovedCourses = () => apiRequest('removed-courses');

// ============================================================================
// SIDEBAR & PREFERENCES
// ============================================================================

export const getSidebarPreferences = () => apiRequest('sidebar-preferences');
export const updateSidebarPreferences = (preferences) =>
  apiRequest('sidebar-preferences', { method: 'PUT', body: JSON.stringify(preferences) });

export const getStudyCenterFavorites = () => apiRequest('study-center-favorites');
export const updateStudyCenterFavorites = (favoriteToolIds) =>
  apiRequest('study-center-favorites', { method: 'PUT', body: JSON.stringify({ favoriteToolIds }) });
export const addToStudyCenterFavorites = (toolId) =>
  apiRequest('study-center-favorites/add', { method: 'POST', body: JSON.stringify({ toolId }) });
export const removeFromStudyCenterFavorites = (toolId) =>
  apiRequest('study-center-favorites/remove', { method: 'POST', body: JSON.stringify({ toolId }) });

// ============================================================================
// SYNC
// ============================================================================

export const syncFirestoreData = () => apiRequest('sync-firestore', { method: 'POST' });

// ============================================================================
// GOOGLE DRIVE & DOCS
// ============================================================================

export const createClassFolders = async (userId, classNames, parentFolderId = null) => {
  const apiUrl = GENOA_API_URL.endsWith('/v1') ? GENOA_API_URL : `${GENOA_API_URL}/v1`;
  const user = getCurrentUser();
  let googleToken = null;
  let isGoogleUser = false;

  try {
    if (user?.providerData?.some(p => p.providerId === 'google.com')) {
      isGoogleUser = true;
      googleToken = await user.getIdToken(true);
    }
  } catch { /* Continue without Google token */ }

  const token = await getIdToken();
  const response = await fetch(`${apiUrl}/folders/create-class-folders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...getTestModeHeaders()
    },
    body: JSON.stringify({
      user_id: userId,
      class_names: classNames,
      parent_folder_id: parentFolderId,
      google_token: googleToken,
      is_google_user: isGoogleUser
    })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    if (response.status === 401 && errorData.detail?.error_type === 'google_auth_required') {
      if (errorData.detail.auth_url) {
        const authWindow = window.open(errorData.detail.auth_url, '_blank', 'width=800,height=600');
        throw { isGoogleAuthError: true, message: errorData.detail.message, authUrl: errorData.detail.auth_url, authWindow };
      }
      throw { isGoogleAuthError: true, message: errorData.detail.message, requiresGoogleSignIn: true };
    }
    throw new Error(errorData.detail || `Failed to create class folders: ${response.status}`);
  }
  return response.json();
};

export const uploadFileToCourse = (file, courseId, courseName = '') => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('courseId', courseId);
  if (courseName) formData.append('courseName', courseName);
  return uploadRequest('google/upload-file', formData);
};

export const uploadFilesToCourse = (files, courseId, courseName = '') => {
  const formData = new FormData();
  files.forEach(file => formData.append('files', file));
  formData.append('courseId', courseId);
  if (courseName) formData.append('courseName', courseName);
  return uploadRequest('google/upload-files', formData);
};

export const uploadMathNotesFile = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return uploadRequest('google/math-notes/upload-file', formData);
};

// Helper for Google auth flow in document creation
const handleGoogleAuthRequired = async (token) => {
  const authUrlResponse = await fetch(joinUrl(API_URL, 'google/auth-url'), {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}`, ...getTestModeHeaders() }
  });
  if (authUrlResponse.ok) {
    const authData = await authUrlResponse.json();
    if (authData.authUrl) {
      window.open(authData.authUrl, '_blank', 'width=800,height=600');
      throw {
        isGoogleAuthError: true,
        message: 'Google authentication required. Please complete the authentication in the popup window and try again.',
        authUrl: authData.authUrl,
        requiresRetry: true
      };
    }
  }
  throw new Error('Failed to get auth URL');
};

export const createGuidedNotesDocument = async (notesData, courseId) => {
  try {
    return await apiRequest('google/docs/guided-notes', {
      method: 'POST',
      body: JSON.stringify({ notesData, courseId })
    });
  } catch (error) {
    if (error.message?.includes('401') || error.message?.includes('requiresAuth')) {
      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }
    throw error;
  }
};

export const createMathNotesDocument = async (notesData, courseId) => {
  try {
    return await apiRequest('google/docs/math-notes', {
      method: 'POST',
      body: JSON.stringify({ notesData, courseId })
    });
  } catch (error) {
    if (error.message?.includes('401') || error.message?.includes('requiresAuth')) {
      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }
    throw error;
  }
};

export const createNotesDocument = async (courseId, _courseName) => {
  void _courseName;
  try {
    return await apiRequest('google/docs/notes', {
      method: 'POST',
      body: JSON.stringify({ classId: courseId })
    });
  } catch (error) {
    const data = error?.data || error?.response?.data;

    if (data?.requiresUserName) {
      const err = new Error(data.error || 'Please provide your name to create documents');
      err.requiresUserName = true;
      throw err;
    }

    if (data?.requiresAuth || error?.status === 401) {
      if (typeof window !== 'undefined' && data?.authUrl) {
        window.open(data.authUrl, '_blank', 'width=800,height=600');
        throw {
          isGoogleAuthError: true,
          message: data.error || 'Google authentication required. Please complete the authentication in the popup window and try again.',
          authUrl: data.authUrl,
          requiresRetry: true,
        };
      }

      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }

    throw error;
  }
};

// ============================================================================
// UNIFIED DOCUMENT SELECTION (AI Tools)
// ============================================================================

export const getAvailableDocuments = () => aiToolsRequest('document-selection/available-documents');

export const getAvailableCourses = async (forceRefresh = false) => {
  try {
    return await apiRequest('document-selection/available-courses', {}, AI_TOOLS_API_URL);
  } catch (error) {
    if ((error.message?.includes('401') || error.message?.includes('Invalid token')) && !forceRefresh) {
      return getAvailableCourses(true);
    }
    throw error;
  }
};

export const getCourseDocuments = async (courseId) => {
  const data = await aiToolsRequest(`document-selection/course-documents/${courseId}`);
  if (data.success && data.course) {
    return {
      success: true,
      documents: data.course.documents,
      totalDocuments: data.course.totalDocuments,
      course: data.course
    };
  }
  return data;
};

export const getAvailableCoursesForGradeImprovement = () => getAvailableCourses();

// ============================================================================
// GRADE IMPROVEMENT (AI Tools)
// ============================================================================

export const getCoursePerformanceData = (courseId) =>
  aiToolsRequest(`grade-improvement/course/${courseId}/performance`);

export const generateGradeImprovementPlan = (planData) =>
  aiToolsRequest('grade-improvement/generate-plan', { method: 'POST', body: JSON.stringify(planData) });

export const generateSpecificGradeRoadmap = (roadmapData) =>
  aiToolsRequest('grade-improvement/generate-grade-roadmap', { method: 'POST', body: JSON.stringify(roadmapData) });

export const calculateGradeTargets = (courseId) =>
  aiToolsRequest(`grade-improvement/course/${courseId}/grade-targets`);

export const debugCourseData = (courseId) =>
  aiToolsRequest(`grade-improvement/debug-course/${courseId}`);

// ============================================================================
// LEARNING (AI Tools)
// ============================================================================

export const generateLesson = (lessonData) =>
  aiToolsRequest('learning/generate-lesson', { method: 'POST', body: JSON.stringify(lessonData) });

export const generateLearningPath = (pathData) =>
  aiToolsRequest('learning/generate-path', { method: 'POST', body: JSON.stringify(pathData) });

export const saveLearningPath = (pathData) =>
  aiToolsRequest('learning/save-path', { method: 'POST', body: JSON.stringify(pathData) });

export const answerQuestion = (questionData) =>
  aiToolsRequest('learning/answer-question', { method: 'POST', body: JSON.stringify(questionData) });

// ============================================================================
// NOTES (AI Tools)
// ============================================================================

export const getCourseNotes = (courseId) => aiToolsRequest(`notes/course/${courseId}`);

// ============================================================================
// OCR (AI Tools)
// ============================================================================

export const getOCRCourses = () => aiToolsRequest('ocr/courses');

export const processImageOCR = (imageData) => {
  const formData = new FormData();
  formData.append('image', imageData.file);
  formData.append('courseId', imageData.courseId);
  formData.append('courseName', imageData.courseName);
  return uploadRequest('ocr/process-image', formData, AI_TOOLS_API_URL);
};

export const saveOCRToGoogleDrive = (ocrData) =>
  aiToolsRequest('ocr/save-to-drive', { method: 'POST', body: JSON.stringify(ocrData) });

// ============================================================================
// TIMELINE (AI Tools)
// ============================================================================

export const saveTimelineToDatabase = (timelineData) =>
  aiToolsRequest('timeline/save', { method: 'POST', body: JSON.stringify(timelineData) });

export const createTimelineDocument = (timelineData) =>
  aiToolsRequest('timeline/create-document', { method: 'POST', body: JSON.stringify(timelineData) });

// ============================================================================
// VIDEO RECOMMENDER (AI Tools)
// ============================================================================

export const getPopularTopics = () => aiToolsRequest('video-recommender/topics');

export const getVideoSearchSuggestions = (query) =>
  aiToolsRequest(`video-recommender/suggestions?partial=${encodeURIComponent(query)}`);

export const getVideoRecommendations = (criteria) =>
  aiToolsRequest('video-recommender/search', { method: 'POST', body: JSON.stringify(criteria) });

// ============================================================================
// STUDY GUIDE (AI Tools)
// ============================================================================

export const generateStudyGuide = (documentIdsOrData, studyGuideOptions = {}) => {
  const guideData = Array.isArray(documentIdsOrData)
    ? { documentIds: documentIdsOrData, ...(studyGuideOptions || {}) }
    : documentIdsOrData;

  return aiToolsRequest('study-guide/generate', {
    method: 'POST',
    body: JSON.stringify(guideData)
  });
};

export const getStudyGuideHistory = () => aiToolsRequest('study-guide/history');

export const deleteStudyGuide = (guideId) =>
  aiToolsRequest(`study-guide/${guideId}`, { method: 'DELETE' });

export const saveStudyGuide = (studyGuideOrData) => {
  const guideData =
    studyGuideOrData && typeof studyGuideOrData === 'object' && 'studyGuide' in studyGuideOrData
      ? studyGuideOrData
      : { studyGuide: studyGuideOrData };

  return aiToolsRequest('study-guide/save', { method: 'POST', body: JSON.stringify(guideData) });
};

export const getStudyGuideById = (guideId) => aiToolsRequest(`study-guide/${guideId}`);

export const exportStudyGuide = (guideId, format) =>
  aiToolsRequest(`study-guide/${guideId}/export?format=${format}`);

export const createStudyGuideDocument = async (guideData, courseId) => {
  try {
    return await apiRequest('google/docs/study-guide', {
      method: 'POST',
      body: JSON.stringify({ studyGuide: guideData, courseId })
    });
  } catch (error) {
    if (error.message?.includes('401') || error.message?.includes('requiresAuth')) {
      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }
    throw error;
  }
};

// ============================================================================
// FLASHCARDS (AI Tools)
// ============================================================================

export const generateFlashcards = (documentIdsOrData, flashcardType, count = 10) => {
  const flashcardData = Array.isArray(documentIdsOrData)
    ? { documentIds: documentIdsOrData, flashcardType, count }
    : documentIdsOrData;

  return aiToolsRequest('flashcards/generate', {
    method: 'POST',
    body: JSON.stringify(flashcardData)
  });
};

export const getFlashcardDecks = () => aiToolsRequest('flashcards/decks');

export const getFlashcardDeck = (deckId) => aiToolsRequest(`flashcards/decks/${deckId}`);

export const saveFlashcardDeck = (deckData) =>
  aiToolsRequest('flashcards/decks', { method: 'POST', body: JSON.stringify(deckData) });

export const updateFlashcardDeck = (deckId, deckData) =>
  aiToolsRequest(`flashcards/decks/${deckId}`, { method: 'PUT', body: JSON.stringify(deckData) });

export const deleteFlashcardDeck = (deckId) =>
  aiToolsRequest(`flashcards/decks/${deckId}`, { method: 'DELETE' });

export const updateFlashcardProgress = (deckId, cardId, progressData) =>
  aiToolsRequest(`flashcards/decks/${deckId}/cards/${cardId}/progress`, {
    method: 'POST',
    body: JSON.stringify(progressData)
  });

// ============================================================================
// PRACTICE TESTS (AI Tools)
// ============================================================================

export const generatePracticeTest = (testData) =>
  aiToolsRequest('practice-test/generate', { method: 'POST', body: JSON.stringify(testData) });

export const getPracticeTestHistory = () => aiToolsRequest('practice-test/history');

export const getPracticeTestById = (testId) => aiToolsRequest(`practice-test/${testId}`);

export const submitPracticeTestAnswers = (testId, answers) =>
  aiToolsRequest(`practice-test/${testId}/submit`, { method: 'POST', body: JSON.stringify({ answers }) });

export const deletePracticeTest = (testId) =>
  aiToolsRequest(`practice-test/${testId}`, { method: 'DELETE' });

// ============================================================================
// ESSAY HELPER (AI Tools)
// ============================================================================

export const generateEssayOutline = (essayData) =>
  aiToolsRequest('essay-helper/outline', { method: 'POST', body: JSON.stringify(essayData) });

export const expandEssaySection = (sectionData) =>
  aiToolsRequest('essay-helper/expand-section', { method: 'POST', body: JSON.stringify(sectionData) });

export const improveEssayWriting = (essayText) =>
  aiToolsRequest('essay-helper/improve', { method: 'POST', body: JSON.stringify({ essayText }) });

export const checkEssayGrammar = (essayText) =>
  aiToolsRequest('essay-helper/grammar-check', { method: 'POST', body: JSON.stringify({ essayText }) });

export const getEssayFeedback = (essayData) =>
  aiToolsRequest('essay-helper/feedback', { method: 'POST', body: JSON.stringify(essayData) });

// ============================================================================
// CITATION HELPER (AI Tools)
// ============================================================================

export const generateCitation = (metadataOrData, format, type = 'website') => {
  const citationData =
    metadataOrData && typeof metadataOrData === 'object' && ('metadata' in metadataOrData || 'input' in metadataOrData)
      ? metadataOrData
      : { metadata: metadataOrData, format, type };

  return aiToolsRequest('citation/generate', { method: 'POST', body: JSON.stringify(citationData) });
};

// ============================================================================
// MATH SOLVER (AI Tools)
// ============================================================================

export const solveMathProblem = (problemData) =>
  aiToolsRequest('math-solver/solve', { method: 'POST', body: JSON.stringify(problemData) });

export const getMathHistory = () => aiToolsRequest('math-solver/history');

export const getMathProblemById = (problemId) => aiToolsRequest(`math-solver/${problemId}`);

// ============================================================================
// CONCEPT EXPLAINER (AI Tools)
// ============================================================================

export const explainConcept = (conceptData) =>
  aiToolsRequest('concept-explainer/explain', { method: 'POST', body: JSON.stringify(conceptData) });

export const getRelatedConcepts = (conceptId) =>
  aiToolsRequest(`concept-explainer/${conceptId}/related`);

export const getConceptHistory = () => aiToolsRequest('concept-explainer/history');

// ============================================================================
// OUTLINE (AI Tools)
// ============================================================================

export const generateOutline = (outlineData) =>
  aiToolsRequest('outline/generate', { method: 'POST', body: JSON.stringify(outlineData) });

export const createOutlineDocument = async (outlineData, courseId) => {
  try {
    return await apiRequest('google/docs/outline', {
      method: 'POST',
      body: JSON.stringify({ outline: outlineData.outline, courseId, assignmentId: outlineData.assignmentId || null })
    });
  } catch (error) {
    if (error.message?.includes('401') || error.message?.includes('requiresAuth')) {
      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }
    throw error;
  }
};

export const improveOutline = (outlineText) =>
  aiToolsRequest('outline/improve', { method: 'POST', body: JSON.stringify({ outlineText }) });

export const getSavedOutlines = () => aiToolsRequest('outline/saved');

// ============================================================================
// QUIZZES
// ============================================================================

export const getQuiz = (courseId, quizId) =>
  apiRequest(`courses/${courseId}/quizzes/${quizId}`);

export const getQuizzes = (courseId) =>
  apiRequest(`courses/${courseId}/quizzes`);

export const startQuiz = (courseId, quizId) =>
  apiRequest(`courses/${courseId}/quizzes/${quizId}/submissions`, { method: 'POST' });

export const getQuizQuestions = (courseId, quizId, submissionId = null, attempt = null) => {
  let endpoint = `courses/${courseId}/quizzes/${quizId}/questions`;
  if (submissionId && attempt) {
    endpoint += `?quiz_submission_id=${submissionId}&quiz_submission_attempt=${attempt}`;
  }
  return apiRequest(endpoint);
};

export const submitQuizAnswers = (submissionId, answers, attempt, validationToken) =>
  apiRequest(`quiz_submissions/${submissionId}/questions`, {
    method: 'POST',
    body: JSON.stringify({ attempt, validation_token: validationToken, quiz_questions: answers })
  });

export const completeQuiz = (courseId, quizId, submissionId, attempt, validationToken) =>
  apiRequest(`courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}/complete`, {
    method: 'POST',
    body: JSON.stringify({ attempt, validation_token: validationToken })
  });

export const getCurrentQuizSubmission = (courseId, quizId) =>
  apiRequest(`courses/${courseId}/quizzes/${quizId}/submission?include[]=quiz`);

// ============================================================================
// MODULES
// ============================================================================

export const getCourseModules = (courseId) =>
  apiRequest(`courses/${courseId}/modules`);

export const getModuleItems = (courseId, moduleId) =>
  apiRequest(`courses/${courseId}/modules/${moduleId}/items`);

// ============================================================================
// PAGES
// ============================================================================

export const getCoursePages = (classId) =>
  apiRequest(`classes/${classId}/pages`);

export const getPageContent = (classId, pageUrl) =>
  apiRequest(`classes/${classId}/pages/${pageUrl}`);

// ============================================================================
// FILES
// ============================================================================

export const getCourseFiles = (courseId) =>
  apiRequest(`courses/${courseId}/files`);

export const getFileContent = (courseId, fileId) =>
  apiRequest(`courses/${courseId}/files/${fileId}`);

export const downloadFile = (courseId, fileId) =>
  blobRequest(`courses/${courseId}/files/${fileId}/download`);

// ============================================================================
// DISCUSSIONS
// ============================================================================

export const getCourseDiscussions = (courseId) =>
  apiRequest(`courses/${courseId}/discussion_topics`);

export const getDiscussionTopic = (courseId, topicId) =>
  apiRequest(`courses/${courseId}/discussion_topics/${topicId}`);

export const getDiscussionEntries = (courseId, topicId) =>
  apiRequest(`courses/${courseId}/discussion_topics/${topicId}/entries`);

export const postDiscussionEntry = (courseId, topicId, message) =>
  apiRequest(`courses/${courseId}/discussion_topics/${topicId}/entries`, {
    method: 'POST',
    body: JSON.stringify({ message })
  });

export const replyToDiscussionEntry = (courseId, topicId, entryId, message) =>
  apiRequest(`courses/${courseId}/discussion_topics/${topicId}/entries/${entryId}/replies`, {
    method: 'POST',
    body: JSON.stringify({ message })
  });

// ============================================================================
// GRADES
// ============================================================================

export const getCourseGrades = (courseId) =>
  apiRequest(`courses/${courseId}/grades`);

export const getGradebook = (courseId) =>
  apiRequest(`courses/${courseId}/gradebook`);

// ============================================================================
// CALENDAR
// ============================================================================

export const getCalendarEvents = (startDate, endDate) =>
  apiRequest(`calendar_events?start_date=${startDate}&end_date=${endDate}`);

export const createCalendarEvent = (eventData) =>
  apiRequest('calendar_events', { method: 'POST', body: JSON.stringify(eventData) });

// ============================================================================
// USER PROFILE
// ============================================================================

export const getUserProfile = () => apiRequest('users/self');
export const updateUserProfile = (profileData) =>
  apiRequest('users/self', { method: 'PUT', body: JSON.stringify(profileData) });

export const getUserSettings = () => apiRequest('user-settings');
export const updateUserSettings = (settings) =>
  apiRequest('user-settings', { method: 'PUT', body: JSON.stringify(settings) });

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export const getNotifications = () => apiRequest('notifications');
export const markNotificationRead = (notificationId) =>
  apiRequest(`notifications/${notificationId}/read`, { method: 'POST' });
export const markAllNotificationsRead = () =>
  apiRequest('notifications/mark-all-read', { method: 'POST' });

// ============================================================================
// MATERIALS & FOLDERS
// ============================================================================

export const getClassMaterials = (classId) =>
  apiRequest(`classes/${classId}/materials`);

export const getMaterialById = (classId, materialId) =>
  apiRequest(`classes/${classId}/materials/${materialId}`);

export const getFolderContents = (classId, folderId) =>
  apiRequest(`classes/${classId}/materials/folders/${folderId}/contents`);

export const downloadMaterialFile = (classId, materialId) =>
  blobRequest(`classes/${classId}/materials/${materialId}/download`);

export const getSyllabusViewUrl = async (classId) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  let url = `${API_URL}/classes/${classId}/syllabus/view?token=${encodeURIComponent(token)}`;
  if (testHeaders['x-test-mode']) {
    url += `&testMode=true&canvasUrl=${encodeURIComponent(testHeaders['x-test-canvas-url'])}&apiKey=${encodeURIComponent(testHeaders['x-test-api-key'])}`;
  }
  return url;
};

export const getMaterialViewUrl = async (classId, materialId) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  let url = `${API_URL}/classes/${classId}/materials/${materialId}/view?token=${encodeURIComponent(token)}`;
  if (testHeaders['x-test-mode']) {
    url += `&testMode=true&canvasUrl=${encodeURIComponent(testHeaders['x-test-canvas-url'])}&apiKey=${encodeURIComponent(testHeaders['x-test-api-key'])}`;
  }
  return url;
};

export const getMaterialPreviewUrl = async (classId, materialId) => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();
  let url = `${API_URL}/classes/${classId}/materials/${materialId}/preview-url?token=${encodeURIComponent(token)}`;
  if (testHeaders['x-test-mode']) {
    url += `&testMode=true&canvasUrl=${encodeURIComponent(testHeaders['x-test-canvas-url'])}&apiKey=${encodeURIComponent(testHeaders['x-test-api-key'])}`;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to get preview URL: ${response.status}`);
  }
  return await response.json();
};

// ============================================================================
// ASSIGNMENT DOCUMENT
// ============================================================================

export const createAssignmentDocument = async (assignmentIdOrData, format = 'MLA') => {
  const requestBody =
    assignmentIdOrData && typeof assignmentIdOrData === 'object'
      ? assignmentIdOrData
      : { assignmentId: assignmentIdOrData, format };

  try {
    return await apiRequest('google/docs/assignment', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });
  } catch (error) {
    const data = error?.data || error?.response?.data;

    if (data?.requiresUserName) {
      const err = new Error(data.error || 'Please provide your name to create documents');
      err.requiresUserName = true;
      throw err;
    }

    if (data?.requiresAuth || error?.status === 401) {
      if (typeof window !== 'undefined' && data?.authUrl) {
        window.open(data.authUrl, '_blank', 'width=800,height=600');
        throw {
          isGoogleAuthError: true,
          message: data.error || 'Google authentication required. Please complete the authentication in the popup window and try again.',
          authUrl: data.authUrl,
          requiresRetry: true,
        };
      }

      const token = await getIdToken();
      await handleGoogleAuthRequired(token);
    }

    throw error;
  }
};

// ============================================================================
// RESET FUNCTIONS
// ============================================================================

export const resetSidebarPreferences = () =>
  apiRequest('sidebar-preferences/reset', { method: 'POST' });

export const resetUserSettings = () =>
  apiRequest('user-settings', { method: 'DELETE' });

// ============================================================================
// COURSE/DOCUMENT SELECTION ALIASES (for different tools)
// ============================================================================

export const getAvailableCoursesForStudyGuides = () => getAvailableCourses();
export const getCourseDocumentsForStudyGuides = (courseId) => getCourseDocuments(courseId);
export const getAvailableCoursesForDocumentAnalysis = () => getAvailableDocuments();
export const getCourseDocumentsForDocumentAnalysis = (courseId) => getCourseDocuments(courseId);
export const getAvailableCoursesForNotesChat = () => getAvailableCourses();
export const getCourseDocumentsForNotesChat = (courseId) => getCourseDocuments(courseId);
export const getAvailableCoursesForFlashcards = () => getAvailableCourses();
export const getCourseDocumentsForFlashcards = (courseId) => getCourseDocuments(courseId);
export const getAvailableCoursesForPracticeQuizzes = () => getAvailableCourses();
export const getCourseDocumentsForPracticeQuizzes = (courseId) => getCourseDocuments(courseId);

// ============================================================================
// DOCUMENT CONTENT & ANALYSIS (AI Tools)
// ============================================================================

export const getDocumentContent = (documentId) =>
  aiToolsRequest(`document-analysis/document-content/${documentId}`);

export const analyzeDocumentContent = (documentIdOrData, analysisOptions = {}) => {
  const analysisData =
    typeof documentIdOrData === 'string' || typeof documentIdOrData === 'number'
      ? { documentId: documentIdOrData, ...(analysisOptions || {}) }
      : documentIdOrData;

  return aiToolsRequest('document-analysis/analyze', { method: 'POST', body: JSON.stringify(analysisData) });
};

// ============================================================================
// PROOF READER (AI Tools)
// ============================================================================

export const extractProofReaderText = (file) => {
  const formData = new FormData();
  formData.append('document', file);
  return uploadRequest('proof-reader/extract-text', formData, AI_TOOLS_API_URL);
};

export const proofreadEssay = (text, context = '') => {
  return aiToolsRequest('proof-reader/proofread', {
    method: 'POST',
    body: JSON.stringify({ text, context })
  });
};

// ============================================================================
// CITATION GENERATOR (AI Tools)
// ============================================================================

export const extractMetadata = (urlOrData) => {
  const sourceData = typeof urlOrData === 'string' ? { url: urlOrData } : urlOrData;
  return aiToolsRequest('citation/extract-metadata', { method: 'POST', body: JSON.stringify(sourceData) });
};

// ===========================
// Subscription & Token APIs
// ===========================

/**
 * Create Stripe Checkout Session for subscription
 * @param {string} plan - Plan to subscribe to ('glide', 'pro', or 'ultimate')
 * @param {string} billingInterval - Billing interval ('month' or 'year')
 * @param {string} promotionCode - Optional Stripe promotion code
 * @returns {Promise<Object>} Checkout session with URL
 */
export const createSubscriptionCheckout = async (plan, billingInterval = 'month', promotionCode = null) => {
  try {
    const token = await getIdToken();

    const body = { plan, billingInterval };
    if (promotionCode) {
      body.promotionCode = promotionCode;
    }

    const response = await fetch(joinUrl(API_URL, 'stripe/create-checkout-session'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      await handleApiError(response, 'Create subscription checkout', { plan });
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to create subscription checkout:', error);
    throw error;
  }
};

/**
 * Get current subscription status
 * @returns {Promise<Object>} Subscription data
 */
export const getSubscription = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'stripe/subscription'), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      await handleApiError(response, 'Get subscription');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to get subscription:', error);
    throw error;
  }
};

/**
 * Create Stripe Customer Portal Session
 * @returns {Promise<Object>} Portal session with URL
 */
export const createCustomerPortal = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'stripe/create-portal-session'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      await handleApiError(response, 'Create customer portal');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to create customer portal:', error);
    throw error;
  }
};

/**
 * Cancel subscription
 * @returns {Promise<Object>} Cancellation result
 */
export const cancelSubscription = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'stripe/cancel'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      await handleApiError(response, 'Cancel subscription');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to cancel subscription:', error);
    throw error;
  }
};

/**
 * Reactivate a canceled subscription
 * @returns {Promise<Object>} Reactivation result
 */
export const reactivateSubscription = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'stripe/reactivate'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      await handleApiError(response, 'Reactivate subscription');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to reactivate subscription:', error);
    throw error;
  }
};

/**
 * Update subscription plan
 * @param {string} newPlan - New plan to switch to
 * @returns {Promise<Object>} Update result
 */
export const updateSubscriptionPlan = async (newPlan, billingInterval = null) => {
  try {
    const token = await getIdToken();

    const body = { newPlan };
    if (billingInterval) {
      body.billingInterval = billingInterval;
    }

    const response = await fetch(joinUrl(API_URL, 'stripe/update-plan'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      await handleApiError(response, 'Update subscription plan', { newPlan, billingInterval });
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to update subscription plan:', error);
    throw error;
  }
};

/**
 * Cancel scheduled plan change
 * @returns {Promise<Object>} Response data
 */
export const cancelScheduledChange = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'stripe/cancel-scheduled-change'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      await handleApiError(response, 'Cancel scheduled change');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to cancel scheduled change:', error);
    throw error;
  }
};

/**
 * Get token balance
 * @returns {Promise<Object>} Token balance data
 */
export const getTokenBalance = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'tokens/balance'), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      await handleApiError(response, 'Get token balance');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to get token balance:', error);
    throw error;
  }
};

/**
 * Get token transaction history
 * @param {number} limit - Number of transactions to fetch
 * @returns {Promise<Object>} Transaction history
 */
export const getTokenHistory = async (limit = 50) => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, `tokens/history?limit=${limit}`), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      await handleApiError(response, 'Get token history');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to get token history:', error);
    throw error;
  }
};

/**
 * Purchase token add-on pack
 * @param {string} pack - Pack to purchase ('starter', 'standard', 'power', or 'mega')
 * @returns {Promise<Object>} Checkout session with URL
 */
export const purchaseTokens = async (pack) => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, 'tokens/purchase'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ pack })
    });

    if (!response.ok) {
      await handleApiError(response, 'Purchase tokens', { pack });
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to purchase tokens:', error);
    throw error;
  }
};

/**
 * Check if user has sufficient tokens
 * @param {number} cost - Required token cost
 * @returns {Promise<Object>} Sufficiency check result
 */
export const checkTokenSufficiency = async (cost) => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, `tokens/check?cost=${cost}`), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      await handleApiError(response, 'Check token sufficiency');
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to check token sufficiency:', error);
    throw error;
  }
};




/**
 * Initialize free trial for authenticated user
 * Automatically includes referral code and sessionId from localStorage if available
 * @returns {Promise<Object>} Trial initialization result
 */
export const initializeFreeTrial = async () => {
  try {
    const token = await getIdToken();

    // Check for referral session in localStorage
    let referralCode = null;
    let sessionId = null;

    if (typeof window !== 'undefined') {
      const referralSession = localStorage.getItem('referral_session');
      if (referralSession) {
        try {
          const parsed = JSON.parse(referralSession);
          referralCode = parsed.code;
          sessionId = parsed.sessionId;
        } catch (err) {
          console.error('Failed to parse referral session:', err);
        }
      }
    }

    const response = await fetch(joinUrl(API_URL, "free-trial/initialize"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        referralCode,
        sessionId
      })
    });

    if (!response.ok) {
      await handleApiError(response, "Initialize free trial");
    }

    const result = await response.json();

    // Clear referral session from localStorage after successful trial initialization
    if (typeof window !== 'undefined' && localStorage.getItem('referral_session')) {
      localStorage.removeItem('referral_session');
    }

    return result;
  } catch (error) {
    console.error("Failed to initialize free trial:", error);
    throw error;
  }
};

/**
 * Check free trial status
 * @returns {Promise<Object>} Trial status
 */
export const checkTrialStatus = async () => {
  try {
    const token = await getIdToken();

    const response = await fetch(joinUrl(API_URL, "free-trial/status"), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      cache: "no-store"
    });

    if (!response.ok) {
      await handleApiError(response, "Check trial status");
    }

    return await response.json();
  } catch (error) {
    console.error("Failed to check trial status:", error);
    throw error;
  }
};

// ============================================================================
// CITATION - Additional (AI Tools)
// ============================================================================

export const saveBibliography = (bibliographyOrData) => {
  const bibliographyData =
    bibliographyOrData && typeof bibliographyOrData === 'object' && 'bibliography' in bibliographyOrData
      ? bibliographyOrData
      : { bibliography: bibliographyOrData };

  return aiToolsRequest('citation/save-bibliography', { method: 'POST', body: JSON.stringify(bibliographyData) });
};

export const getSavedBibliographies = () => aiToolsRequest('citation/saved-bibliographies');

// ============================================================================
// FLASHCARDS - Additional (AI Tools)
// ============================================================================

export const createManualFlashcards = (flashcardsOrData, courseId, courseName, _forceRefresh = false) => {
  void _forceRefresh;
  const flashcardData = Array.isArray(flashcardsOrData)
    ? { flashcards: flashcardsOrData, courseId, courseName }
    : flashcardsOrData;

  return aiToolsRequest('flashcards/create-manual', { method: 'POST', body: JSON.stringify(flashcardData) });
};

export const getSavedFlashcards = (_forceRefresh = false) => {
  void _forceRefresh;
  return aiToolsRequest('flashcards/saved');
};

export const saveFlashcards = (flashcardsOrData) => {
  const flashcardData = Array.isArray(flashcardsOrData) ? { flashcards: flashcardsOrData } : flashcardsOrData;
  return aiToolsRequest('flashcards/save', { method: 'POST', body: JSON.stringify(flashcardData) });
};

// ============================================================================
// PRACTICE QUIZZES (AI Tools)
// ============================================================================

export const generatePracticeQuiz = (documentIdsOrData, quizOptions = {}) => {
  const quizData = Array.isArray(documentIdsOrData)
    ? { documentIds: documentIdsOrData, ...(quizOptions || {}) }
    : documentIdsOrData;

  return aiToolsRequest('practice-quiz/generate', { method: 'POST', body: JSON.stringify(quizData) });
};

export const generateQuizFeedback = (feedbackData) =>
  aiToolsRequest('practice-quiz/feedback', { method: 'POST', body: JSON.stringify(feedbackData) });

export const gradeQuestion = (gradeData) =>
  aiToolsRequest('practice-quiz/grade-question', { method: 'POST', body: JSON.stringify(gradeData) });

export const savePracticeQuiz = (practiceQuizOrData) => {
  const quizData =
    practiceQuizOrData && typeof practiceQuizOrData === 'object' && 'practiceQuiz' in practiceQuizOrData
      ? practiceQuizOrData
      : { practiceQuiz: practiceQuizOrData };

  return aiToolsRequest('practice-quiz/save', { method: 'POST', body: JSON.stringify(quizData) });
};

export const getSavedPracticeQuizzes = () => aiToolsRequest('practice-quiz/saved');

// ============================================================================
// STUDY GUIDES - Additional (AI Tools)
// ============================================================================

export const getSavedStudyGuides = () => aiToolsRequest('study-guide/saved');

export const saveStudyGuideToGoogleDrive = (studyGuideOrData, courseId) => {
  const guideData =
    courseId !== undefined ? { studyGuide: studyGuideOrData, courseId } : studyGuideOrData;

  return apiRequest('google/docs/study-guide', {
    method: 'POST',
    body: JSON.stringify(guideData)
  });
};

// ============================================================================
// LEARNING - Additional (AI Tools)
// ============================================================================

export const getSavedLearningPaths = () => aiToolsRequest('learning/saved-paths');
export const getSavedLessons = () => aiToolsRequest('learning/saved-lessons');

// ============================================================================
// LATEX - LaTeX Compilation
// ============================================================================

/**
 * Compile LaTeX source code to PDF using backend LaTeX compiler
 * @param {string} latexContent - LaTeX source code
 * @param {string} filename - Filename for the PDF (without extension)
 * @returns {Promise<Blob>} PDF blob
 */
export const compileLatexToPDF = async (latexContent, filename = 'document') => {
  const token = await getIdToken();
  const testHeaders = getTestModeHeaders();

  const response = await fetch(joinUrl(API_URL, 'latex/compile'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...testHeaders,
    },
    body: JSON.stringify({ latexContent, filename }),
  });

  if (!response.ok) {
    // Try to read error message
    try {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to compile LaTeX to PDF');
    } catch (parseError) {
      throw new Error('Failed to compile LaTeX to PDF');
    }
  }

  return response.blob();
};

/**
 * Check if LaTeX compiler is available on the server
 * @returns {Promise<boolean>}
 */
export const checkLatexAvailability = async () => {
  try {
    const data = await apiRequest('latex/availability');
    return data.available || false;
  } catch (error) {
    console.error('Error checking LaTeX availability:', error);
    return false;
  }
};

// ============================================================================
// COURSE INVITATIONS
// ============================================================================

export const getPendingInvitations = () => apiRequest('invitations');

export const acceptCourseInvitation = (courseId, enrollmentId) =>
  apiRequest(`invitations/${courseId}/${enrollmentId}/accept`, { method: 'POST' });

export const declineCourseInvitation = (courseId, enrollmentId) =>
  apiRequest(`invitations/${courseId}/${enrollmentId}/decline`, { method: 'POST' });

// ============================================================================
// DEPRECATED - kept for backwards compatibility
// ============================================================================

export const getGoogleOAuthToken = async () => {
  throw new Error('getGoogleOAuthToken should be called from within a React component context');
};
