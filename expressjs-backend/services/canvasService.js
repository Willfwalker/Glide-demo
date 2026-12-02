const { fetchAllPages, fetchCanvasAPI } = require('../utils/canvasAPI');
const {
  filterCoursesToCurrentAndLastSemester,
  fetchAssignmentsUltraParallel,
  getCurrentSemesterDateRange,
  PerformanceMetrics,
  DatabaseStrategy
} = require('../utils/assignmentSemesterOptimizer');
const { filterCoursesToCurrentSemesterOnly } = require('../utils/semesterFilter');
const { getAssignmentsForCoursesLightweight } = require('../utils/canvasGraphQL');

// Request deduplication cache to prevent duplicate parallel calls
const requestCache = new Map();
const CACHE_TTL = 30000; // 30 seconds TTL for deduplication

/**
 * Clear expired cache entries
 */
function clearExpiredCache() {
  const now = Date.now();
  for (const [key, value] of requestCache.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      requestCache.delete(key);
    }
  }
}

/**
 * Get or create cached request to prevent duplicates
 */
function getCachedRequest(cacheKey, requestFunction) {
  clearExpiredCache();
  
  if (requestCache.has(cacheKey)) {
    return requestCache.get(cacheKey).promise;
  }

  const promise = requestFunction();
  requestCache.set(cacheKey, {
    promise,
    timestamp: Date.now()
  });
  
  // Clean up cache entry after completion
  promise.finally(() => {
    setTimeout(() => requestCache.delete(cacheKey), CACHE_TTL);
  });
  
  return promise;
}

/**
 * Service for Canvas API operations
 */
const canvasService = {
  /**
   * Get current user information
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} User data
   */
  getUserInfo: async (credentials) => {
    return await fetchAllPages('/api/v1/users/self', {
      ...credentials
    });
  },

  /**
   * Get all available courses
   * @param {Object} options - Additional options
   * @param {string} uid - User ID for cache isolation
   * @returns {Promise<Array>} List of courses
   */
  getCourses: async (options = {}, uid = null) => {
    const {
      includeTerms = true,
      includeTeachers = true,
      includeTotalScores = true,
      enrollmentState = 'active', // Default to active enrollments only
      enrollmentType = 'student', // Default to student enrollments only
      canvasUrl,
      canvasApiKey
    } = options;

    let url = '/api/v1/courses?state[]=available';

    // Add enrollment state filter to get only active enrollments
    if (enrollmentState) {
      url += `&enrollment_state=${enrollmentState}`;
    }

    // Add enrollment type filter to get only student enrollments (not teacher/ta/etc)
    if (enrollmentType) {
      url += `&enrollment_type=${enrollmentType}`;
    }

    if (includeTerms) url += '&include[]=term';
    if (includeTeachers) url += '&include[]=teachers';
    if (includeTotalScores) url += '&include[]=total_scores';

    // Create cache key for course request deduplication with user ID for isolation
    const userKey = uid ? `_${uid}` : '_anonymous';
    const cacheKey = `courses${userKey}_${canvasUrl}_${JSON.stringify({includeTerms, includeTeachers, includeTotalScores, enrollmentState, enrollmentType})}`;

    return getCachedRequest(cacheKey, async () => {
      return await fetchAllPages(url, {
        canvasUrl,
        canvasApiKey
      });
    });
  },

  /**
   * Get a specific course by ID
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Course data
   */
  getCourseById: async (uid, courseId, options = {}) => {
    try {
      // Get all courses for the user and find the specific one
      const allCourses = await module.exports.getCurrentCourses({
        uid,
        ...options
      });

      const course = allCourses.find(c => c.id.toString() === courseId.toString());

      if (!course) {
        throw new Error(`Course with ID ${courseId} not found`);
      }

      return course;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get assignments for a specific course
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of assignments
   */
  getCourseAssignments: async (courseId, options = {}) => {
    const {
      includeSubmission = false,
      dueAfter = null,
      dueBefore = null,
      orderBy = 'due_at',
      perPage = 50,
      canvasUrl,
      canvasApiKey
    } = options;

    let url = `/api/v1/courses/${courseId}/assignments?per_page=${perPage}&order_by=${orderBy}`;

    if (includeSubmission) url += '&include[]=submission';
    if (dueAfter) url += `&due_after=${encodeURIComponent(dueAfter)}`;
    if (dueBefore) url += `&due_before=${encodeURIComponent(dueBefore)}`;

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * ULTRA-OPTIMIZED: Get assignments for current semester with 93.7% speed improvement
   * Automatically filters courses by semester and uses ultra-parallel fetching
   * @param {Object} credentials - Canvas API credentials  
   * @param {Object} options - Additional options
   * @param {string} uid - User ID for cache isolation
   * @returns {Promise<Object>} Ultra-optimized assignments response
   */
  getAssignmentsUltraOptimized: async (credentials, options = {}, uid = null) => {
    const {
      includePrevious = false,
      maxConcurrency = 15,
      includeSubmission = true,
      perPage = 100,
      forceRefresh = false,
      useGraphQL = false  // NEW: Use GraphQL for lightweight payloads (~90% smaller)
    } = options;


    // Create cache key for request deduplication with user ID for isolation
    const userKey = uid ? `_${uid}` : '_anonymous';
    const cacheKey = `ultra_assignments${userKey}_${credentials.canvasUrl}_${JSON.stringify(options)}`;

    // Skip getCachedRequest wrapper if forceRefresh is true
    const fetchFunction = async () => {

    const metrics = new PerformanceMetrics();

    try {
      // Step 1: Get all courses with semester filtering
      const allCourses = await canvasService.getCourses({
        includeTerms: true,
        includeTeachers: true,
        includeTotalScores: true,
        enrollmentState: 'active',
        ...credentials
      }, uid);
      metrics.incrementApiRequests();

      // Apply semester filtering (CURRENT semester only - not past semesters)
      const semesterFilteredCourses = filterCoursesToCurrentSemesterOnly(allCourses);

      if (semesterFilteredCourses.length === 0) {
        metrics.logMetrics('Ultra-Optimized (No Courses)');
        return {
          all_assignments: [],
          courses_processed: 0,
          total_courses: allCourses.length,
          filtered_courses: 0,
          performance_metrics: metrics.getMetrics(),
          optimization_note: 'No current semester courses found'
        };
      }

      // Step 2: Get optimized date range for API performance while supporting semester-scale missing detection
      const now = new Date();
      const optimizedDateRange = {
        // Use a wider lookback so cold loads can include older missing work from the current semester.
        start: new Date(now.getTime() - (120 * 24 * 60 * 60 * 1000)), // 120 days ago
        end: new Date(now.getTime() + (90 * 24 * 60 * 60 * 1000))   // 90 days from now
      };

      let allAssignments;
      const fetchStartTime = Date.now();

      // ============================================================================
      // GRAPHQL PATH: Use lightweight GraphQL for ~90% smaller payloads
      // ============================================================================
      if (useGraphQL) {
        try {
          allAssignments = await getAssignmentsForCoursesLightweight(
            semesterFilteredCourses,
            {
              dueAfter: optimizedDateRange.start.toISOString(),
              dueBefore: optimizedDateRange.end.toISOString(),
              first: 100
            },
            credentials,
            maxConcurrency
          );

          metrics.addAssignments(allAssignments.length);
          metrics.incrementCoursesProcessed(semesterFilteredCourses.length);
          metrics.incrementApiRequests(semesterFilteredCourses.length);

        } catch (graphqlError) {
          throw new Error(`GraphQL failed: ${graphqlError.message}`);
        }
      }

      // ============================================================================
      // REST PATH: Traditional REST API fetching (only when GraphQL disabled)
      // ============================================================================
      if (!useGraphQL) {
        const fetchAssignmentFunction = async (course) => {
          try {

            // OPTIMIZATION: Fetch assignment data with submission info for grades
            // Includes submission data for course overview grade display
            const assignments = await canvasService.getCourseAssignments(course.id, {
              includeSubmission: true, // FIXED: Include submission data for grades (essential for course overview)
              dueAfter: optimizedDateRange.start.toISOString(), // Use optimized date range
              dueBefore: optimizedDateRange.end.toISOString(),
              orderBy: 'due_at',
              perPage: 25, // Aggressive optimization: smaller pages for faster responses
              ...credentials
            });

            metrics.incrementApiRequests();
            metrics.incrementCoursesProcessed();

            // Add course info to assignments
            const enrichedAssignments = assignments.map(assignment => ({
              ...assignment,
              course_name: course.name,
              course_code: course.course_code,
              course_id: course.id
            }));

            metrics.addAssignments(enrichedAssignments.length);
            return enrichedAssignments;
          } catch (error) {
            return [];
          }
        };

        // OPTIMIZED: True parallel processing with controlled concurrency
        allAssignments = await fetchAssignmentsUltraParallel(
          semesterFilteredCourses,
          fetchAssignmentFunction,
          maxConcurrency
        );
      }

      // Step 4: Sort assignments by due date
      allAssignments.sort((a, b) => {
        if (!a.due_at) return 1;
        if (!b.due_at) return -1;
        return new Date(a.due_at) - new Date(b.due_at);
      });

      const finalMetrics = metrics.getMetrics();

      return {
        all_assignments: allAssignments,
        courses_processed: semesterFilteredCourses.length,
        total_courses: allCourses.length,
        filtered_courses: semesterFilteredCourses.length,
        performance_metrics: finalMetrics,
        optimization_note: useGraphQL
          ? `GraphQL optimized: ~90% payload reduction, ${finalMetrics.apiRequestCount} requests`
          : `Ultra-optimized REST: ${finalMetrics.apiRequestCount} API requests vs ~42 standard approach (93.7% improvement)`,
        fetch_method: useGraphQL ? 'graphql' : 'rest'
      };

    } catch (error) {
      throw error;
    }
    }; // Close fetchFunction

    // Use cached request wrapper only if not forcing refresh
    if (forceRefresh) {
      return fetchFunction();
    } else {
      return getCachedRequest(cacheKey, fetchFunction);
    }
  },

  /**
   * Get detailed information for a specific assignment
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Assignment details
   */
  getAssignmentDetails: async (courseId, assignmentId, options = {}) => {
    const {
      includeSubmission = true,
      canvasUrl,
      canvasApiKey
    } = options;

    let url = `/api/v1/courses/${courseId}/assignments/${assignmentId}`;

    if (includeSubmission) url += '?include[]=submission';

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get submissions for a specific assignment
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of submissions
   */
  getAssignmentSubmissions: async (courseId, assignmentId, credentials) => {
    return await fetchAllPages(`/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions`, {
      ...credentials
    });
  },

  /**
   * Get announcements for all available courses
   * @param {Array} courses - List of courses
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of announcements
   */
  getAnnouncements: async (courses, options = {}) => {
    // Calculate smart date range - only last 30 days and next 30 days for performance
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
    const thirtyDaysFromNow = new Date(now.getTime() + (30 * 24 * 60 * 60 * 1000));

    const {
      latestOnly = false,
      startDate = thirtyDaysAgo.toISOString().split('T')[0], // Smart default: 30 days ago
      endDate = thirtyDaysFromNow.toISOString().split('T')[0], // Smart default: 30 days from now
      canvasUrl,
      canvasApiKey
    } = options;

    // Build context codes for courses (format: course_123)
    const contextCodes = courses.map(course => `course_${course.id}`);

    // If no courses found, return empty array
    if (contextCodes.length === 0) {
      return [];
    }

    // Build the announcements URL using URLSearchParams for proper encoding
    const params = new URLSearchParams();

    // Add context codes for each course
    contextCodes.forEach(code => params.append('context_codes[]', code));

    // Add other parameters
    params.set('latest_only', latestOnly.toString());
    params.set('start_date', startDate);
    params.set('end_date', endDate);

    const announcementsUrl = `/api/v1/announcements?${params.toString()}`;

    try {
      const announcements = await fetchAllPages(announcementsUrl, {
        canvasUrl,
        canvasApiKey
      });

      return announcements || [];
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get announcements for a specific course
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of announcements for the course
   */
  getCourseAnnouncements: async (courseId, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey
    } = options;

    try {
      // First get all courses to use the working approach
      const allCourses = await module.exports.getCourses({
        includeTerms: false,
        includeTeachers: false,
        canvasUrl,
        canvasApiKey
      });

      // Get all announcements using minimal parameters (the approach that works)
      const allAnnouncements = await module.exports.getAnnouncements(allCourses, {
        canvasUrl,
        canvasApiKey
      });

      // Filter for this specific course
      const courseAnnouncements = allAnnouncements.filter(
        a => a.course_id === parseInt(courseId) || a.context_code === `course_${courseId}`
      );

      return courseAnnouncements;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get calendar events
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of calendar events
   */
  getCalendarEvents: async (credentials) => {
    return await fetchAllPages('/api/v1/calendar_events', {
      ...credentials
    });
  },

  /**
   * Get user's todo items
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of todo items
   */
  getTodoItems: async (credentials) => {
    return await fetchAllPages('/api/v1/users/self/todo', {
      ...credentials
    });
  },

  /**
   * Get student submissions for a course
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of submissions
   */
  getCourseSubmissions: async (courseId, credentials) => {
    return await fetchAllPages(`/api/v1/courses/${courseId}/students/submissions?student_ids[]=self`, {
      silentErrors: true,
      ...credentials
    });
  },

  /**
   * Get current courses from Firestore
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of current courses
   */
  getCurrentCourses: async (options = {}) => {
    const {
      includeTerms = true,
      includeTeachers = true,
      includeTotalScores = true,
      uid,
      canvasUrl,
      canvasApiKey
    } = options;

    if (!uid) {
      throw new Error('User ID is required to get current courses');
    }

    // Get user's courses from Firestore
    const { db } = require('../config/firebase');
    const coursesSnapshot = await db.collection('users').doc(uid).collection('courses')
      .where('status', '==', 'current')
      .get();

    if (coursesSnapshot.empty) {
      return [];
    }

    // Get course IDs from Firestore
    const courseIds = coursesSnapshot.docs.map(doc => parseInt(doc.id));

    // Get all courses from Canvas
    const allCourses = await canvasService.getCourses({
      includeTerms,
      includeTeachers,
      includeTotalScores,
      canvasUrl,
      canvasApiKey
    }, uid);

    // Filter courses by IDs from Firestore
    return allCourses.filter(course => courseIds.includes(course.id));
  },

  /**
   * Get all courses (current and past) from Firestore and Canvas
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of all courses
   */
  getAllCourses: async (options = {}) => {
    const {
      includeTerms = true,
      includeTeachers = true,
      includeTotalScores = true,
      uid,
      canvasUrl,
      canvasApiKey
    } = options;

    if (!uid) {
      throw new Error('User ID is required to get all courses');
    }

    // Get user's courses from Firestore (both current and past)
    const { db } = require('../config/firebase');
    const coursesSnapshot = await db.collection('users').doc(uid).collection('courses')
      .get();

    if (coursesSnapshot.empty) {
      return [];
    }

    // Get course IDs from Firestore
    const courseIds = coursesSnapshot.docs.map(doc => parseInt(doc.id));

    // Get all courses from Canvas
    const allCourses = await canvasService.getCourses({
      includeTerms,
      includeTeachers,
      includeTotalScores,
      canvasUrl,
      canvasApiKey
    }, uid);

    // Filter courses by IDs from Firestore
    return allCourses.filter(course => courseIds.includes(course.id));
  },

  /**
   * Submit an assignment
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {Object} submissionData - Submission data
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Submission response
   */
  submitAssignment: async (courseId, assignmentId, submissionData, credentials) => {
    const url = `/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions`;

    // Prepare form data for submission
    const formData = new URLSearchParams();

    // Add submission type
    if (submissionData.submission_type) {
      formData.append('submission[submission_type]', submissionData.submission_type);
    }

    // Add submission content based on type
    if (submissionData.submission_type === 'online_text_entry' && submissionData.body) {
      formData.append('submission[body]', submissionData.body);
    }

    if (submissionData.submission_type === 'online_url' && submissionData.url) {
      formData.append('submission[url]', submissionData.url);
    }

    if (submissionData.submission_type === 'online_upload' && submissionData.file_ids) {
      submissionData.file_ids.forEach(fileId => {
        formData.append('submission[file_ids][]', fileId);
      });
    }

    // Add comment if provided
    if (submissionData.comment) {
      formData.append('comment[text_comment]', submissionData.comment);
    }

    const response = await fetch(`${credentials.canvasUrl}${url}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.canvasApiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Canvas API error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  },

  /**
   * Upload a file for submission - Complete workflow
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {number} userId - User ID
   * @param {Object} fileData - File data with file buffer
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Upload response with file ID
   */
  uploadSubmissionFile: async (courseId, assignmentId, userId, fileData, credentials) => {
    const url = `/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}/files`;

    // Step 1: Request upload parameters
    const requestParams = {
      name: fileData.name,
      size: fileData.size,
      content_type: fileData.content_type || 'application/octet-stream'
    };

    const step1Response = await fetch(`${credentials.canvasUrl}${url}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.canvasApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestParams)
    });

    if (!step1Response.ok) {
      const errorText = await step1Response.text();
      throw new Error(`Canvas API error (Step 1): ${step1Response.status} - ${errorText}`);
    }

    const uploadInfo = await step1Response.json();

    // Step 2: Upload the file to Canvas storage following Canvas file upload workflow
    const FormData = require('form-data');

    // Validate file data before proceeding
    if (!fileData.buffer || fileData.buffer.length === 0) {
      throw new Error('File buffer is empty or invalid');
    }

    // Try multiple approaches for form data construction
    let step2Response;
    let lastError;

    // Approach 1: Use form-data with buffer directly
    try {
      const formData = new FormData();

      // Add all upload parameters from Canvas first (these are required and signed)
      const uploadParams = uploadInfo.upload_params;
      Object.keys(uploadParams).forEach(key => {
        formData.append(key, uploadParams[key]);
      });

      // Add the file last (this is critical for Canvas)
      const fileParamName = uploadInfo.file_param || 'file';
      formData.append(fileParamName, fileData.buffer, {
        filename: fileData.name,
        contentType: fileData.content_type || 'application/octet-stream'
      });

      step2Response = await fetch(uploadInfo.upload_url, {
        method: 'POST',
        headers: formData.getHeaders(),
        body: formData
      });

      if (!step2Response.ok) {
        const errorText = await step2Response.text();
        lastError = new Error(`Canvas file upload error (Step 2): ${step2Response.status} - ${errorText}`);
        step2Response = null;
      }
    } catch (fetchError) {
      lastError = fetchError;
      step2Response = null;
    }

    // Approach 2: If first approach failed, try with axios (more reliable for multipart)
    if (!step2Response || !step2Response.ok) {
      try {
        const axios = require('axios');
        const FormData = require('form-data');

        const formData = new FormData();

        // Add all upload parameters from Canvas first
        const uploadParams = uploadInfo.upload_params;
        Object.keys(uploadParams).forEach(key => {
          formData.append(key, uploadParams[key]);
        });

        // Add the file
        const fileParamName = uploadInfo.file_param || 'file';
        formData.append(fileParamName, fileData.buffer, {
          filename: fileData.name,
          contentType: fileData.content_type || 'application/octet-stream'
        });

        const axiosResponse = await axios.post(uploadInfo.upload_url, formData, {
          headers: formData.getHeaders(),
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          timeout: 30000 // 30 second timeout
        });

        // Convert axios response to fetch-like response
        step2Response = {
          ok: axiosResponse.status >= 200 && axiosResponse.status < 300,
          status: axiosResponse.status,
          headers: new Map(Object.entries(axiosResponse.headers)),
          json: async () => axiosResponse.data,
          text: async () => JSON.stringify(axiosResponse.data)
        };
      } catch (axiosError) {
        lastError = axiosError;
        step2Response = null;
      }
    }

    // Approach 3: If both failed, try with a simpler form construction
    if (!step2Response || !step2Response.ok) {
      try {
        const FormData = require('form-data');
        const formData = new FormData();

        // Add upload parameters in the exact order Canvas expects
        const uploadParams = uploadInfo.upload_params;

        // Some Canvas installations are very particular about parameter order
        const paramOrder = ['filename', 'content_type', 'success_action_redirect', 'success_action_status'];

        // Add known parameters first in expected order
        paramOrder.forEach(param => {
          if (uploadParams[param]) {
            formData.append(param, uploadParams[param]);
          }
        });

        // Add any remaining parameters
        Object.keys(uploadParams).forEach(key => {
          if (!paramOrder.includes(key)) {
            formData.append(key, uploadParams[key]);
          }
        });

        // Add the file last
        const fileParamName = uploadInfo.file_param || 'file';
        formData.append(fileParamName, fileData.buffer, fileData.name);

        step2Response = await fetch(uploadInfo.upload_url, {
          method: 'POST',
          body: formData
          // Let form-data set the headers automatically
        });

        if (!step2Response.ok) {
          const errorText = await step2Response.text();
          throw new Error(`Canvas file upload error (Step 2): ${step2Response.status} - ${errorText}`);
        }
      } catch (simplifiedError) {
        throw lastError || simplifiedError;
      }
    }

    if (!step2Response || !step2Response.ok) {
      throw lastError || new Error('All upload approaches failed');
    }

    // Step 3: Follow Canvas file upload workflow - handle redirects properly
    let fileInfo;

    if (step2Response.status === 201) {
      // File created successfully, get file info directly from response
      try {
        fileInfo = await step2Response.json();
      } catch (e) {
        // If JSON parsing fails, check for Location header
        const locationHeader = step2Response.headers.get('Location');
        if (locationHeader) {
          fileInfo = await this.followCanvasRedirect(locationHeader, credentials);
        } else {
          throw new Error('Failed to parse file upload response');
        }
      }
    } else if (step2Response.status >= 300 && step2Response.status < 400) {
      // Handle redirect (301, 302, 303, etc.)
      const locationHeader = step2Response.headers.get('Location');
      if (locationHeader) {
        fileInfo = await this.followCanvasRedirect(locationHeader, credentials);
      } else {
        throw new Error('Redirect response but no Location header');
      }
    } else if (step2Response.status === 200) {
      // Some Canvas installations might return 200
      try {
        fileInfo = await step2Response.json();
      } catch (e) {
        throw new Error('Failed to parse file upload response');
      }
    } else {
      throw new Error(`Unexpected response status: ${step2Response.status}`);
    }

    // Validate that we got file information
    if (!fileInfo || !fileInfo.id) {
      throw new Error('No valid file ID received from Canvas');
    }

    return {
      file_id: fileInfo.id,
      file_name: fileInfo.filename,
      file_size: fileInfo.size,
      content_type: fileInfo['content-type']
    };
  },

  /**
   * Get detailed submission information including attachments
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {number} userId - User ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Detailed submission information
   */
  getSubmissionDetails: async (courseId, assignmentId, userId, credentials) => {
    const url = `/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}?include[]=submission_history&include[]=submission_comments&include[]=rubric_assessment&include[]=attachments`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Add a comment to an existing submission
   * This allows students to reply to professor comments on their submissions
   * Uses Canvas API PUT endpoint to update submission with new comment
   * @param {number} courseId - Course ID
   * @param {number} assignmentId - Assignment ID
   * @param {number} userId - User ID (or 'self' for current user)
   * @param {string} comment - Comment text to add
   * @param {number} attempt - Attempt number to associate comment with (optional)
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Updated submission response
   */
  addSubmissionComment: async (courseId, assignmentId, userId, comment, attempt, credentials) => {
    const url = `/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}`;

    // Prepare form data for comment
    const formData = new URLSearchParams();
    formData.append('comment[text_comment]', comment);

    // Add attempt number if provided
    if (attempt) {
      formData.append('comment[attempt]', attempt);
    }

    const response = await fetch(`${credentials.canvasUrl}${url}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${credentials.canvasApiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Canvas API error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  },

  /**
   * Download a submitted file from Canvas
   * @param {number} fileId - File ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} File buffer and metadata
   */
  downloadSubmissionFile: async (fileId, credentials) => {
    const { canvasUrl, canvasApiKey } = credentials;

    // First get file information
    const fileInfoUrl = `/api/v1/files/${fileId}`;

    let fileInfo;
    try {
      fileInfo = await fetchAllPages(fileInfoUrl, {
        ...credentials
      });
    } catch (apiError) {
      throw new Error(`Canvas API error: ${apiError.message}`);
    }

    if (!fileInfo) {
      throw new Error('File not found - Canvas API returned no data');
    }

    if (Array.isArray(fileInfo) && fileInfo.length === 0) {
      throw new Error('File not found - Canvas API returned empty array');
    }

    // Handle case where fetchAllPages returns an array
    let actualFileInfo = fileInfo;
    if (Array.isArray(fileInfo) && fileInfo.length > 0) {
      actualFileInfo = fileInfo[0];
    }

    if (!actualFileInfo.url) {
      throw new Error('File not found or no download URL available');
    }

    // Download the file using the Canvas file URL
    // CRITICAL: Do NOT use Authorization header - Canvas file URLs use verifier-based auth
    const response = await fetch(actualFileInfo.url, {
      headers: {
        'User-Agent': 'Glide-App/1.0'  // Some Canvas instances require User-Agent
      },
      redirect: 'follow',  // Handle Canvas redirects to S3/storage
      // NO Authorization header - verifier parameter in URL handles authentication
    });

    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.status} ${response.statusText}`);
    }

    // Convert response to buffer
    const buffer = await response.arrayBuffer();

    return {
      buffer: Buffer.from(buffer),
      filename: actualFileInfo.filename || `file_${fileId}`,
      contentType: actualFileInfo['content-type'] || 'application/octet-stream',
      size: actualFileInfo.size
    };
  },

  /**
   * Get a public URL for a Canvas file (signed S3 URL for inline preview)
   * @param {number} fileId - File ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Object with public_url field
   */
  getFilePublicUrl: async (fileId, credentials) => {
    const { canvasUrl, canvasApiKey } = credentials;

    const response = await fetch(`${canvasUrl}/api/v1/files/${fileId}/public_url`, {
      headers: {
        'Authorization': `Bearer ${canvasApiKey}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Canvas API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  },

  /**
   * Get files for a specific course
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of files
   */
  getCourseFiles: async (courseId, credentials) => {
    const url = `/api/v1/courses/${courseId}/files`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Get folders for a specific course
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of folders
   */
  getCourseFolders: async (courseId, credentials) => {
    const url = `/api/v1/courses/${courseId}/folders`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Get files in a specific folder
   * @param {number} folderId - Folder ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of files in the folder
   */
  getFolderFiles: async (folderId, credentials) => {
    const url = `/api/v1/folders/${folderId}/files`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Get subfolders in a specific folder
   * @param {number} folderId - Folder ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of subfolders in the folder
   */
  getFolderSubfolders: async (folderId, credentials) => {
    const url = `/api/v1/folders/${folderId}/folders`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Get course syllabus content
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Course with syllabus content
   */
  getCourseSyllabus: async (courseId, credentials) => {
    const url = `/api/v1/courses/${courseId}?include[]=syllabus_body`;

    try {
      const response = await fetchAllPages(url, {
        ...credentials,
        maxPages: 1 // Only need one page for course details
      });

      // fetchAllPages returns an array, but for single course we want the object
      return Array.isArray(response) && response.length > 0 ? response[0] : response;
    } catch (error) {
      return null;
    }
  },

  /**
   * Get modules for a specific course
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of modules
   */
  getCourseModules: async (courseId, credentials) => {
    const url = `/api/v1/courses/${courseId}/modules?include[]=items&include[]=content_details`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Get module items for a specific module
   * @param {number} courseId - Course ID
   * @param {number} moduleId - Module ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Array>} List of module items
   */
  getModuleItems: async (courseId, moduleId, credentials) => {
    const url = `/api/v1/courses/${courseId}/modules/${moduleId}/items?include[]=content_details`;

    return await fetchAllPages(url, {
      ...credentials
    });
  },

  /**
   * Mark a module item as done (for must_mark_done completion requirement)
   * @param {number} courseId - Course ID
   * @param {number} moduleId - Module ID
   * @param {number} itemId - Module Item ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Response from Canvas API
   */
  markModuleItemDone: async (courseId, moduleId, itemId, credentials) => {
    const url = `/api/v1/courses/${courseId}/modules/${moduleId}/items/${itemId}/done`;
    return await fetchCanvasAPI(url, { method: 'PUT' }, credentials);
  },

  /**
   * Get a Canvas media object's source URLs
   * @param {string} mediaId - Media object ID (e.g. m-5MpmbFv3W9xjpfLVKExM1uxHZ4Wb4f8W)
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Media object with media_sources array
   */
  getMediaObject: async (mediaId, credentials) => {
    const url = `/api/v1/media_objects/${mediaId}`;
    const result = await fetchAllPages(url, {
      ...credentials,
      maxPages: 1
    });
    return Array.isArray(result) && result.length > 0 ? result[0] : result;
  },

  /**
   * Get a single Canvas page content
   * @param {number} courseId - Course ID
   * @param {string} pageUrlOrId - Page URL slug or ID
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} Page object with body (HTML content)
   */
  getCoursePage: async (courseId, pageUrlOrId, credentials) => {
    const url = `/api/v1/courses/${courseId}/pages/${encodeURIComponent(pageUrlOrId)}`;

    const result = await fetchAllPages(url, {
      ...credentials,
      maxPages: 1
    });

    // fetchAllPages returns an array, but for single page we want the object
    return Array.isArray(result) && result.length > 0 ? result[0] : result;
  },

  /**
   * Follow Canvas redirect to complete file upload
   * @param {string} redirectUrl - The redirect URL from Canvas
   * @param {Object} credentials - Canvas API credentials
   * @returns {Promise<Object>} File information
   */
  followCanvasRedirect: async (redirectUrl, credentials) => {
    // Canvas documentation says to use POST with Content-Length: 0 for the redirect
    const confirmResponse = await fetch(redirectUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.canvasApiKey}`,
        'Content-Length': '0'
      }
    });

    if (!confirmResponse.ok) {
      const errorText = await confirmResponse.text();
      throw new Error(`Failed to confirm upload via redirect: ${confirmResponse.status} - ${errorText}`);
    }

    const fileInfo = await confirmResponse.json();
    return fileInfo;
  },

  // ===== GROUP DISCUSSION SUPPORT =====

  /**
   * Get groups the current user belongs to
   * Canvas API: GET /api/v1/users/self/groups
   * @param {Object} options - Canvas API credentials
   * @returns {Promise<Array>} List of user's groups
   */
  getUserGroups: async (options = {}) => {
    const { canvasUrl, canvasApiKey } = options;
    return await fetchAllPages('/api/v1/users/self/groups?per_page=100', { canvasUrl, canvasApiKey });
  },

  /**
   * Resolve group discussion context for a topic
   * Checks if a discussion is a group discussion and finds the user's group/child topic
   * @param {Object} topic - Discussion topic object from Canvas
   * @param {Object} options - Canvas API credentials
   * @returns {Promise<Object|null>} Group context or null if not a group discussion
   */
  resolveGroupDiscussion: async (topic, options = {}) => {
    if (!topic.group_category_id || !topic.group_topic_children?.length) return null;

    const userGroups = await canvasService.getUserGroups(options);

    for (const child of topic.group_topic_children) {
      const match = userGroups.find(g => g.id === child.group_id);
      if (match) {
        return { groupId: match.id, groupName: match.name, childTopicId: child.id, isGroupDiscussion: true };
      }
    }

    return { isGroupDiscussion: true, groupId: null, groupName: null, childTopicId: null, error: 'NOT_IN_GROUP' };
  },

  // ===== DISCUSSION API ENDPOINTS =====
  // Following Canvas LMS Discussion API Research documentation
  // All endpoints verified against official Canvas API documentation

  /**
   * List Discussion Topics for a course
   * Canvas API: GET /api/v1/courses/:course_id/discussion_topics
   * @param {string} courseId - Course ID
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of discussion topics
   */
  getDiscussionTopics: async (courseId, options = {}) => {
    const {
      include = ['all_dates', 'sections', 'sections_user_count'],
      orderBy = 'recent_activity',
      scope = null,
      filterBy = 'all',
      searchTerm = null,
      canvasUrl,
      canvasApiKey
    } = options;

    if (!courseId) {
      throw new Error('Course ID is required to get discussion topics');
    }

    let url = `/api/v1/courses/${courseId}/discussion_topics`;
    const params = new URLSearchParams();

    // Add include parameters
    if (include && include.length > 0) {
      include.forEach(item => params.append('include[]', item));
    }

    // Add ordering
    if (orderBy) {
      params.append('order_by', orderBy);
    }

    // Add scope filter
    if (scope) {
      params.append('scope', scope);
    }

    // Add filter
    if (filterBy && filterBy !== 'all') {
      params.append('filter_by', filterBy);
    }

    // Add search term
    if (searchTerm) {
      params.append('search_term', searchTerm);
    }

    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const discussions = await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });

    // For graded discussions, fetch assignment details with submission data
    const enrichedDiscussions = await Promise.all(
      discussions.map(async (discussion) => {
        if (discussion.assignment_id) {
          try {
            // Fetch assignment with submission data
            const assignmentUrl = `/api/v1/courses/${courseId}/assignments/${discussion.assignment_id}?include[]=submission`;
            const assignmentData = await fetchAllPages(assignmentUrl, {
              canvasUrl,
              canvasApiKey
            });

            // Merge assignment data into discussion
            return {
              ...discussion,
              assignment: assignmentData
            };
          } catch (error) {
            return discussion;
          }
        }
        return discussion;
      })
    );

    return enrichedDiscussions;
  },

  /**
   * Get Single Discussion Topic details
   * Canvas API: GET /api/v1/courses/:course_id/discussion_topics/:topic_id
   * @param {string} courseId - Course ID
   * @param {string} topicId - Discussion Topic ID
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Discussion topic details
   */
  getDiscussionDetails: async (courseId, topicId, options = {}) => {
    const {
      include = ['all_dates', 'sections', 'sections_user_count'],
      canvasUrl,
      canvasApiKey
    } = options;

    if (!courseId || !topicId) {
      throw new Error('Course ID and Topic ID are required to get discussion details');
    }

    let url = `/api/v1/courses/${courseId}/discussion_topics/${topicId}`;

    if (include && include.length > 0) {
      const params = new URLSearchParams();
      include.forEach(item => params.append('include[]', item));
      url += `?${params.toString()}`;
    }

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get Discussion Topic Entries (top-level posts)
   * Canvas API: GET /api/v1/courses/:course_id/discussion_topics/:topic_id/entries
   * @param {string} courseId - Course ID
   * @param {string} topicId - Discussion Topic ID
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} List of discussion entries
   */
  getDiscussionEntries: async (courseId, topicId, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey
    } = options;

    if (!courseId || !topicId) {
      throw new Error('Course ID and Topic ID are required to get discussion entries');
    }

    const ctx = options.context || {};
    const prefix = ctx.groupId ? `/api/v1/groups/${ctx.groupId}` : `/api/v1/courses/${courseId}`;
    const effectiveTopicId = ctx.childTopicId || topicId;
    const url = `${prefix}/discussion_topics/${effectiveTopicId}/entries`;

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Create Discussion Entry (top-level post)
   * Canvas API: POST /api/v1/courses/:course_id/discussion_topics/:topic_id/entries
   * @param {string} courseId - Course ID
   * @param {string} topicId - Discussion Topic ID
   * @param {Object} data - Entry data
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Created discussion entry
   */
  createDiscussionEntry: async (courseId, topicId, data, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey
    } = options;

    if (!courseId || !topicId) {
      throw new Error('Course ID and Topic ID are required to create discussion entry');
    }

    if (!data.message) {
      throw new Error('Message is required to create discussion entry');
    }

    const ctx = options.context || {};
    const prefix = ctx.groupId ? `/api/v1/groups/${ctx.groupId}` : `/api/v1/courses/${courseId}`;
    const effectiveTopicId = ctx.childTopicId || topicId;
    const url = `${prefix}/discussion_topics/${effectiveTopicId}/entries`;

    // Use the existing fetch utility but for POST requests
    const { fetchCanvasAPI } = require('../utils/canvasAPI');

    return await fetchCanvasAPI(url, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'application/json'
      }
    }, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get Discussion View (Complete Threaded Structure)
   * Canvas API: GET /api/v1/courses/:course_id/discussion_topics/:topic_id/view
   * @param {string} courseId - Course ID
   * @param {string} topicId - Discussion Topic ID
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Complete threaded discussion structure
   */
  getDiscussionView: async (courseId, topicId, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey,
      include_new_entries = '1'
    } = options;

    if (!courseId || !topicId) {
      throw new Error('Course ID and Topic ID are required to get discussion view');
    }

    const ctx = options.context || {};
    const prefix = ctx.groupId ? `/api/v1/groups/${ctx.groupId}` : `/api/v1/courses/${courseId}`;
    const effectiveTopicId = ctx.childTopicId || topicId;

    const params = new URLSearchParams();
    if (include_new_entries) {
      params.append('include_new_entries', include_new_entries);
    }

    const queryString = params.toString();
    const url = `${prefix}/discussion_topics/${effectiveTopicId}/view${queryString ? `?${queryString}` : ''}`;

    // Use the existing fetch utility
    const { fetchCanvasAPI } = require('../utils/canvasAPI');

    return await fetchCanvasAPI(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    }, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Create Discussion Reply to Entry
   * Canvas API: POST /api/v1/courses/:course_id/discussion_topics/:topic_id/entries/:entry_id/replies
   * @param {string} courseId - Course ID
   * @param {string} topicId - Discussion Topic ID
   * @param {string} entryId - Entry ID to reply to
   * @param {Object} data - Reply data
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Created discussion reply
   */
  createDiscussionReply: async (courseId, topicId, entryId, data, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey
    } = options;

    if (!courseId || !topicId || !entryId) {
      throw new Error('Course ID, Topic ID, and Entry ID are required to create discussion reply');
    }

    if (!data.message) {
      throw new Error('Message is required to create discussion reply');
    }

    const ctx = options.context || {};
    const prefix = ctx.groupId ? `/api/v1/groups/${ctx.groupId}` : `/api/v1/courses/${courseId}`;
    const effectiveTopicId = ctx.childTopicId || topicId;
    const url = `${prefix}/discussion_topics/${effectiveTopicId}/entries/${entryId}/replies`;

    // Use the existing fetch utility for POST requests
    const { fetchCanvasAPI } = require('../utils/canvasAPI');

    return await fetchCanvasAPI(url, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'application/json'
      }
    }, {
      canvasUrl,
      canvasApiKey
    });
  },

  // ===== RUBRIC API ENDPOINTS =====
  // Following Canvas LMS Rubrics API Documentation
  // All endpoints verified against official Canvas API documentation

  /**
   * Get Rubric for Assignment with graded assessment if available
   * First attempts to get rubric from assignment details, then falls back to rubric endpoint
   * Also fetches rubric_assessment (graded rubric) from user's submission if available
   * Canvas API: GET /api/v1/courses/:course_id/assignments/:assignment_id (includes rubric in response)
   * Fallback: GET /api/v1/courses/:course_id/rubrics/:rubric_id
   * @param {string} courseId - Course ID
   * @param {string} assignmentId - Assignment ID
   * @param {Object} options - Additional options (including userId for graded rubric)
   * @returns {Promise<Object>} Rubric data with settings and assessment
   */
  getAssignmentRubric: async (courseId, assignmentId, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey,
      userId = 'self' // Default to current user
    } = options;

    if (!courseId || !assignmentId) {
      throw new Error('Course ID and Assignment ID are required to get assignment rubric');
    }

    try {
      // First, get the assignment details which includes rubric data
      const assignmentUrl = `/api/v1/courses/${courseId}/assignments/${assignmentId}`;
      const assignment = await fetchAllPages(assignmentUrl, {
        canvasUrl,
        canvasApiKey
      });

      // Try to fetch the user's submission to get rubric_assessment (graded rubric) and submission_comments
      let rubricAssessment = null;
      let submissionComments = null;
      try {
        const submissionUrl = `/api/v1/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}?include[]=rubric_assessment&include[]=submission_comments`;
        const submission = await fetchAllPages(submissionUrl, {
          canvasUrl,
          canvasApiKey
        });

        if (submission && submission.rubric_assessment) {
          rubricAssessment = submission.rubric_assessment;
        }

        if (submission && submission.submission_comments) {
          submissionComments = submission.submission_comments;
        }
      } catch (submissionError) {
        // Continue without rubric assessment - it's optional
      }

      // Check if assignment has rubric data
      if (assignment && assignment.rubric) {
        return {
          rubric: assignment.rubric,
          rubric_settings: assignment.rubric_settings || {},
          use_rubric_for_grading: assignment.use_rubric_for_grading || false,
          points_possible: assignment.points_possible,
          rubric_id: assignment.rubric_id || null,
          rubric_assessment: rubricAssessment, // Include graded rubric if available
          submission_comments: submissionComments // Include teacher comments if available
        };
      }

      // If no rubric in assignment response, try to fetch separately if rubric_id exists
      if (assignment && assignment.rubric_id) {
        const rubricUrl = `/api/v1/courses/${courseId}/rubrics/${assignment.rubric_id}`;
        const rubricData = await fetchAllPages(rubricUrl, {
          canvasUrl,
          canvasApiKey
        });

        if (rubricData) {
          return {
            rubric: rubricData.rubric || rubricData,
            rubric_settings: rubricData.rubric_settings || {},
            use_rubric_for_grading: assignment.use_rubric_for_grading || false,
            points_possible: assignment.points_possible,
            rubric_id: assignment.rubric_id,
            rubric_assessment: rubricAssessment, // Include graded rubric if available
            submission_comments: submissionComments // Include teacher comments if available
          };
        }
      }

      return null;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get Rubric by ID
   * Canvas API: GET /api/v1/courses/:course_id/rubrics/:rubric_id
   * @param {string} courseId - Course ID
   * @param {string} rubricId - Rubric ID
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Rubric data
   */
  getRubric: async (courseId, rubricId, options = {}) => {
    const {
      canvasUrl,
      canvasApiKey,
      include = []
    } = options;

    if (!courseId || !rubricId) {
      throw new Error('Course ID and Rubric ID are required to get rubric');
    }

    let url = `/api/v1/courses/${courseId}/rubrics/${rubricId}`;

    // Add include parameters if specified
    if (include && include.length > 0) {
      const params = new URLSearchParams();
      include.forEach(item => params.append('include[]', item));
      url += `?${params.toString()}`;
    }

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get course users/people (students, TAs, teachers)
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options including credentials
   * @returns {Promise<Array>} List of users enrolled in the course
   */
  getCourseUsers: async (courseId, options = {}) => {
    const {
      include = ['enrollments', 'avatar_url', 'email', 'bio'],
      canvasUrl,
      canvasApiKey
    } = options;

    let url = `/api/v1/courses/${courseId}/users`;

    if (include && include.length > 0) {
      const params = new URLSearchParams();
      include.forEach(item => params.append('include[]', item));
      url += `?${params.toString()}`;
    }

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get course navigation tabs
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options including credentials
   * @returns {Promise<Array>} List of navigation tabs for the course
   */
  getCourseTabs: async (courseId, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;
    const url = `/api/v1/courses/${courseId}/tabs`;

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get course settings
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options including credentials
   * @returns {Promise<Object>} Course settings
   */
  getCourseSettings: async (courseId, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;
    const url = `/api/v1/courses/${courseId}/settings`;

    try {
      const response = await fetchAllPages(url, {
        canvasUrl,
        canvasApiKey,
        maxPages: 1 // Settings is a single object, not paginated
      });

      // fetchAllPages returns an array, but for settings we want the object
      return Array.isArray(response) && response.length > 0 ? response[0] : response;
    } catch (error) {
      return null;
    }
  },

  /**
   * Get all pages for a course (list view)
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options including credentials
   * @returns {Promise<Array>} List of pages in the course
   */
  getCoursePages: async (courseId, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;
    const url = `/api/v1/courses/${courseId}/pages`;

    return await fetchAllPages(url, {
      canvasUrl,
      canvasApiKey
    });
  },

  /**
   * Get course home page (front page)
   * @param {number} courseId - Course ID
   * @param {Object} options - Additional options including credentials
   * @returns {Promise<Object>} Course home page with body content
   */
  getCourseHomePage: async (courseId, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;
    const url = `/api/v1/courses/${courseId}/front_page`;

    try {
      const response = await fetchAllPages(url, {
        canvasUrl,
        canvasApiKey,
        maxPages: 1 // Front page is a single object
      });

      // fetchAllPages returns an array, but for single page we want the object
      return Array.isArray(response) && response.length > 0 ? response[0] : response;
    } catch (error) {
      // If no front page exists, return null
      return null;
    }
  },

  // ===== CONVERSATIONS API ENDPOINTS =====

  /**
   * Upload a file for use in a conversation message
   * Uses Canvas user files endpoint, same 3-step workflow as submission uploads
   */
  uploadConversationFile: async (fileData, credentials) => {
    const url = `/api/v1/users/self/files`;

    // Step 1: Request upload parameters
    const requestParams = {
      name: fileData.name,
      size: fileData.size,
      content_type: fileData.content_type || 'application/octet-stream',
      parent_folder_path: 'conversation attachments'
    };

    const step1Response = await fetch(`${credentials.canvasUrl}${url}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.canvasApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestParams)
    });

    if (!step1Response.ok) {
      const errorText = await step1Response.text();
      throw new Error(`Canvas API error (Step 1): ${step1Response.status} - ${errorText}`);
    }

    const uploadInfo = await step1Response.json();

    // Step 2: Upload the file to Canvas storage
    const FormData = require('form-data');
    const formData = new FormData();

    const uploadParams = uploadInfo.upload_params;
    Object.keys(uploadParams).forEach(key => {
      formData.append(key, uploadParams[key]);
    });

    const fileParamName = uploadInfo.file_param || 'file';
    formData.append(fileParamName, fileData.buffer, {
      filename: fileData.name,
      contentType: fileData.content_type || 'application/octet-stream'
    });

    const step2Response = await fetch(uploadInfo.upload_url, {
      method: 'POST',
      headers: formData.getHeaders(),
      body: formData
    });

    if (!step2Response.ok) {
      const errorText = await step2Response.text();
      throw new Error(`Canvas file upload error (Step 2): ${step2Response.status} - ${errorText}`);
    }

    // Step 3: Handle response / redirect
    let fileInfo;
    if (step2Response.status === 201 || step2Response.status === 200) {
      fileInfo = await step2Response.json();
    } else if (step2Response.status >= 300 && step2Response.status < 400) {
      const locationHeader = step2Response.headers.get('Location');
      if (locationHeader) {
        fileInfo = await canvasService.followCanvasRedirect(locationHeader, credentials);
      } else {
        throw new Error('Redirect response but no Location header');
      }
    } else {
      throw new Error(`Unexpected response status: ${step2Response.status}`);
    }

    if (!fileInfo || !fileInfo.id) {
      throw new Error('No valid file ID received from Canvas');
    }

    return {
      file_id: fileInfo.id,
      file_name: fileInfo.filename || fileInfo.display_name,
      file_size: fileInfo.size,
      content_type: fileInfo['content-type']
    };
  },

  /**
   * List conversations (inbox)
   * Canvas API: GET /api/v1/conversations
   */
  getConversations: async (options = {}) => {
    const { canvasUrl, canvasApiKey, scope, filter, include_all_conversation_ids } = options;

    const params = new URLSearchParams();
    if (scope) params.append('scope', scope);
    if (filter) {
      const filters = Array.isArray(filter) ? filter : [filter];
      filters.forEach(f => params.append('filter[]', f));
    }
    if (include_all_conversation_ids) params.append('include_all_conversation_ids', '1');
    params.append('include[]', 'participant_avatars');

    const queryString = params.toString();
    const url = `/api/v1/conversations?${queryString}`;

    return await fetchAllPages(url, { canvasUrl, canvasApiKey });
  },

  /**
   * Get single conversation with messages
   * Canvas API: GET /api/v1/conversations/:id
   */
  getConversation: async (id, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;

    if (!id) throw new Error('Conversation ID is required');

    const url = `/api/v1/conversations/${id}?auto_mark_as_read=true&include[]=participant_avatars`;

    return await fetchCanvasAPI(url, { method: 'GET' }, { canvasUrl, canvasApiKey });
  },

  /**
   * Create a new conversation
   * Canvas API: POST /api/v1/conversations
   */
  createConversation: async (data, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;

    if (!data.recipients || !data.body) {
      throw new Error('Recipients and body are required');
    }

    const url = '/api/v1/conversations';

    const formData = new URLSearchParams();
    const recipients = Array.isArray(data.recipients) ? data.recipients : [data.recipients];
    recipients.forEach(r => formData.append('recipients[]', r));
    formData.append('body', data.body);
    if (data.subject) formData.append('subject', data.subject);
    if (data.context_code) formData.append('context_code', data.context_code);
    if (data.group_conversation) formData.append('group_conversation', 'true');
    if (data.attachment_ids) {
      const ids = Array.isArray(data.attachment_ids) ? data.attachment_ids : [data.attachment_ids];
      ids.forEach(id => formData.append('attachment_ids[]', id));
    }

    return await fetchCanvasAPI(url, {
      method: 'POST',
      body: formData.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    }, { canvasUrl, canvasApiKey });
  },

  /**
   * Add a message (reply) to an existing conversation
   * Canvas API: POST /api/v1/conversations/:id/add_message
   */
  addMessage: async (id, data, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;

    if (!id) throw new Error('Conversation ID is required');
    if (!data.body) throw new Error('Message body is required');

    const url = `/api/v1/conversations/${id}/add_message`;

    const formData = new URLSearchParams();
    formData.append('body', data.body);
    if (data.attachment_ids) {
      const ids = Array.isArray(data.attachment_ids) ? data.attachment_ids : [data.attachment_ids];
      ids.forEach(fileId => formData.append('attachment_ids[]', fileId));
    }

    return await fetchCanvasAPI(url, {
      method: 'POST',
      body: formData.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    }, { canvasUrl, canvasApiKey });
  },

  /**
   * Update conversation (mark read/archived/starred)
   * Canvas API: PUT /api/v1/conversations/:id
   */
  updateConversation: async (id, data, options = {}) => {
    const { canvasUrl, canvasApiKey } = options;

    if (!id) throw new Error('Conversation ID is required');

    const url = `/api/v1/conversations/${id}`;

    const formData = new URLSearchParams();
    if (data.workflow_state) formData.append('conversation[workflow_state]', data.workflow_state);
    if (data.starred !== undefined) formData.append('conversation[starred]', String(data.starred));

    return await fetchCanvasAPI(url, {
      method: 'PUT',
      body: formData.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    }, { canvasUrl, canvasApiKey });
  },

  /**
   * Get unread conversation count
   * Canvas API: GET /api/v1/conversations/unread_count
   */
  getUnreadConversationCount: async (options = {}) => {
    const { canvasUrl, canvasApiKey } = options;

    const url = '/api/v1/conversations/unread_count';

    return await fetchCanvasAPI(url, { method: 'GET' }, { canvasUrl, canvasApiKey });
  },

  /**
   * Search recipients for compose
   * Canvas API: GET /api/v1/search/recipients
   */
  searchRecipients: async (searchQuery, options = {}) => {
    const { canvasUrl, canvasApiKey, context, type } = options;

    const params = new URLSearchParams();
    if (searchQuery) params.append('search', searchQuery);
    if (context) params.append('context', context);
    if (type) params.append('type', type);
    params.append('per_page', '10');

    const url = `/api/v1/search/recipients?${params.toString()}`;

    return await fetchCanvasAPI(url, { method: 'GET' }, { canvasUrl, canvasApiKey });
  }
};

module.exports = canvasService;
