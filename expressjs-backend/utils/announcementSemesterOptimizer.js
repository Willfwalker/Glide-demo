const axios = require('axios');
const zlib = require('zlib');
const { Agent } = require('https');

/**
 * Ultra-optimized announcements fetching for Canvas API
 * Achieves 0.5-1.5 second performance for current semester announcements
 */

// Ultra-optimized HTTPS agent for connection pooling
const httpsAgent = new Agent({
  keepAlive: true,
  keepAliveMsecs: 1000,
  maxSockets: 25,
  maxFreeSockets: 15,
  timeout: 60000,
  freeSocketTimeout: 30000,
});

/**
 * Get current semester information
 */
function getCurrentSemester() {
  const now = new Date();
  const month = now.getMonth() + 1; // 1-12
  const year = now.getFullYear();
  
  if (month >= 8 && month <= 12) {
    // August-December = Fall semester
    return { term: 'FA', year: year, label: 'Fall', full: `${year}FA` };
  } else if (month >= 1 && month <= 5) {
    // January-May = Spring semester  
    return { term: 'SP', year: year, label: 'Spring', full: `${year}SP` };
  } else {
    // June-July = Default to upcoming fall
    return { term: 'FA', year: year, label: 'Fall', full: `${year}FA` };
  }
}

/**
 * Get previous semester information
 */
function getPreviousSemester() {
  const current = getCurrentSemester();
  
  if (current.term === 'SP') {
    // Previous to Spring is Fall of previous year
    return { term: 'FA', year: current.year - 1, label: 'Fall', full: `${current.year - 1}FA` };
  } else {
    // Previous to Fall is Spring of same year
    return { term: 'SP', year: current.year, label: 'Spring', full: `${current.year}SP` };
  }
}

/**
 * Get current semester date range (matching assignments logic)
 */
function getCurrentSemesterDateRange() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-based (0 = January)

  let currentSemesterStart, currentSemesterEnd;

  // Determine current semester based on month
  if (currentMonth >= 0 && currentMonth <= 4) {
    // Spring semester (January - May)
    currentSemesterStart = new Date(currentYear, 0, 1); // January 1
    currentSemesterEnd = new Date(currentYear, 4, 31); // May 31
  } else if (currentMonth >= 5 && currentMonth <= 6) {
    // Summer break (June - July) - show upcoming Fall semester
    currentSemesterStart = new Date(currentYear, 7, 20); // August 20 (Fall start)
    currentSemesterEnd = new Date(currentYear, 11, 31); // December 31
  } else {
    // Fall semester (August - December)
    currentSemesterStart = new Date(currentYear, 7, 20); // August 20 (typical semester start)
    currentSemesterEnd = new Date(currentYear, 11, 31); // December 31
  }

  return { start: currentSemesterStart, end: currentSemesterEnd };
}

/**
 * Get semester date range for API filtering
 */
function getSemesterDateRange(semester) {
  const year = semester.year;
  
  if (semester.term === 'SP') {
    // Spring: January 1 - May 31
    return {
      start_date: `${year}-01-01`,
      end_date: `${year}-05-31`
    };
  } else {
    // Fall: August 1 - December 31
    return {
      start_date: `${year}-08-01`,
      end_date: `${year}-12-31`
    };
  }
}

/**
 * Filter courses by semester identifier
 */
function filterCoursesBySemester(courses, semester) {
  const semesterIdentifier = semester.full; // e.g., "2025SP" or "2025FA"

  return courses.filter(course => {
    // Check the course name for semester identifier
    if (course.name && course.name.includes(semesterIdentifier)) {
      return true;
    }

    // Check the course code for semester identifier
    if (course.course_code && course.course_code.includes(semesterIdentifier)) {
      return true;
    }

    // Check SIS course ID for semester pattern
    if (course.sis_course_id && course.sis_course_id.includes(semesterIdentifier)) {
      return true;
    }

    // Check Canvas term format (e.g., "2025-2026 Fall Traditional" or "2025 Spring Traditional")
    if (course.term) {
      const termName = typeof course.term === 'string' ? course.term : course.term.name;
      if (termName) {
        if (semester.term === 'FA') {
          // Check for Fall patterns
          if (termName.includes(`Fall ${semester.year}`) ||
              termName.includes(`fall ${semester.year}`) ||
              termName.includes(`FALL ${semester.year}`) ||
              termName.includes(`${semester.year}-${semester.year + 1} Fall`) ||
              termName.includes(`${semester.year}-${semester.year + 1} fall`) ||
              termName.includes(`${semester.year}-${semester.year + 1} FALL`)) {
            return true;
          }
        } else if (semester.term === 'SP') {
          // Check for Spring patterns
          if (termName.includes(`Spring ${semester.year}`) ||
              termName.includes(`spring ${semester.year}`) ||
              termName.includes(`SPRING ${semester.year}`) ||
              termName.includes(`${semester.year} Spring`) ||
              termName.includes(`${semester.year} spring`) ||
              termName.includes(`${semester.year} SPRING`)) {
            return true;
          }
        }
      }
    }

    return false;
  });
}

/**
 * Filter announcements by current semester date range (matching assignments logic)
 */
function filterAnnouncementsBySemester(announcements) {
  const currentSemesterRange = getCurrentSemesterDateRange();
  
  return announcements.filter(announcement => {
    if (!announcement.posted_at) return false;
    
    try {
      const postedDate = new Date(announcement.posted_at);
      // Only show announcements from current semester
      return postedDate >= currentSemesterRange.start && postedDate <= currentSemesterRange.end;
    } catch (error) {
      return false;
    }
  });
}

/**
 * Phase 1: Get current semester courses from Firebase (ultra-fast cached data)
 */
async function phase1GetCachedCourses(firebaseService, uid) {
  const startTime = Date.now();
  
  try {
    const cachedCourses = await firebaseService.getCurrentCoursesFromDB(uid);

    if (cachedCourses && cachedCourses.length > 0) {
      const currentSemester = getCurrentSemester();
      const filteredCourses = filterCoursesBySemester(cachedCourses, currentSemester);
      
      return {
        success: true,
        courses: filteredCourses,
        totalCourses: cachedCourses.length,
        filteredCount: filteredCourses.length,
        semester: currentSemester,
        timing: Date.now() - startTime
      };
    }
    
    return {
      success: false,
      courses: [],
      reason: 'No cached courses found',
      timing: Date.now() - startTime
    };
    
  } catch (error) {
    return {
      success: false,
      courses: [],
      error: error.message,
      timing: Date.now() - startTime
    };
  }
}

/**
 * Phase 2: Fetch announcements with ultra-optimization
 */
async function phase2FetchAnnouncements(courses, credentials, options = {}) {
  const startTime = Date.now();
  
  if (!courses || courses.length === 0) {
    return {
      success: false,
      announcements: [],
      reason: 'No courses provided',
      timing: 0
    };
  }

  const semester = options.semester || getCurrentSemester();
  const dateRange = getSemesterDateRange(semester);
  
  // Build context codes for batch API call
  const contextCodes = courses.map(course => `course_${course.id}`);
  
  // Create ultra-optimized axios instance
  const apiToken = credentials.apiToken || credentials.canvasApiKey;
  const ultraOptimizedAxios = axios.create({
    timeout: 8000, // Aggressive timeout for fast failures
    httpsAgent: httpsAgent,
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Accept': 'application/json',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'User-Agent': 'Canvas-AnnouncementOptimizer/1.0',
      'Cache-Control': 'no-cache'
    },
    decompress: true,
  });

  try {
    // Single optimized API call for all courses  
    const apiUrl = credentials.apiUrl || credentials.canvasUrl;
    const response = await ultraOptimizedAxios.get(`${apiUrl}/api/v1/announcements`, {
      params: {
        'context_codes[]': contextCodes,
        start_date: dateRange.start_date,
        end_date: dateRange.end_date,
        per_page: 100,
        active_only: true
      },
      paramsSerializer: params => {
        // Custom serializer to handle array parameters correctly
        const searchParams = new URLSearchParams();
        
        Object.keys(params).forEach(key => {
          if (key === 'context_codes[]') {
            params[key].forEach(value => searchParams.append(key, value));
          } else {
            searchParams.append(key, params[key]);
          }
        });
        
        return searchParams.toString();
      }
    });
    
    const announcements = response.data;
    const timingMs = Date.now() - startTime;
    
    // Ensure all announcements have course_id field
    const enhancedAnnouncements = announcements.map(announcement => {
      if (!announcement.course_id && announcement.context_code) {
        const match = announcement.context_code.match(/course_(\d+)/);
        if (match) {
          announcement.course_id = parseInt(match[1]);
        }
      }
      return announcement;
    });
    
    // Apply current semester filtering to announcements (matching assignments logic)
    const currentSemesterAnnouncements = filterAnnouncementsBySemester(enhancedAnnouncements);

    return {
      success: true,
      announcements: currentSemesterAnnouncements,
      count: currentSemesterAnnouncements.length,
      totalFetched: enhancedAnnouncements.length,
      semester: semester,
      timing: timingMs,
      apiCalls: 1
    };
    
  } catch (error) {
    return {
      success: false,
      announcements: [],
      error: error.message,
      timing: Date.now() - startTime
    };
  }
}

/**
 * Combined ultra-optimized announcements fetching
 */
async function getAnnouncementsUltraOptimized(firebaseService, uid, credentials, options = {}) {
  const totalStartTime = Date.now();
  const results = {
    phase1: null,
    phase2: null,
    announcements: [],
    totalTiming: 0,
    success: false
  };

  // Phase 1: Get cached courses
  results.phase1 = await phase1GetCachedCourses(firebaseService, uid);

  if (!results.phase1.success || results.phase1.courses.length === 0) {
    results.totalTiming = Date.now() - totalStartTime;
    return results;
  }

  // Phase 2: Fetch announcements via REST API
  results.phase2 = await phase2FetchAnnouncements(
    results.phase1.courses,
    credentials,
    {
      semester: results.phase1.semester,
      ...options
    }
  );

  if (results.phase2.success) {
    results.announcements = results.phase2.announcements;
    results.success = true;
  }

  results.totalTiming = Date.now() - totalStartTime;

  return results;
}

/**
 * Store announcements in Firebase with freshness metadata
 */
async function storeAnnouncementsWithOptimization(firebaseService, uid, announcements, semester) {
  try {
    const startTime = Date.now();
    
    // Add semester information to each announcement
    const enhancedAnnouncements = announcements.map(announcement => ({
      ...announcement,
      semester: semester.full,
      is_current_semester: true,
      synced_at: new Date()
    }));
    
    // Store using the Firebase service
    await firebaseService.storeAnnouncementsWithFreshness(uid, enhancedAnnouncements);

    return {
      success: true,
      count: enhancedAnnouncements.length,
      timing: Date.now() - startTime
    };
    
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

module.exports = {
  getCurrentSemester,
  getPreviousSemester,
  getCurrentSemesterDateRange,
  getSemesterDateRange,
  filterCoursesBySemester,
  filterAnnouncementsBySemester,
  phase1GetCachedCourses,
  phase2FetchAnnouncements,
  getAnnouncementsUltraOptimized,
  storeAnnouncementsWithOptimization
};