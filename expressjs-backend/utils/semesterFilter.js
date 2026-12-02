/**
 * COMPATIBILITY LAYER - Semester Filter
 *
 * This module now uses the new Universal Academic Course Classification Algorithm
 * from courseClassifier.js. All existing imports continue to work.
 *
 * The new algorithm provides:
 * - Multi-language term support
 * - Better handling of various term formats (YYYYTT, FA25, Fall 2025, etc.)
 * - Confidence scoring for classifications
 * - Cross-course validation for term consistency
 * - Detection of meaningless terms (Default Term, TBD, etc.)
 */

const {
  classifyCourse,
  filterToCurrentCourses,
  extractTermInfo,
  prepareCoursesWithGrades,
  crossValidateTermClassifications,
  bucketCourses,
  explainClassification,
  SEASON_ORDER
} = require('./courseClassifier');

/**
 * Get the current semester based on the current date
 * @returns {Object} Current semester info with year and term
 */
function getCurrentSemester() {
  const now = new Date();
  const month = now.getMonth(); // 0-indexed
  const year = now.getFullYear();

  // Determine semester based on month (aligned with new classifier)
  let term;
  let season;
  if (month >= 0 && month <= 4) {
    term = 'SP';
    season = 'spring';
  } else if (month >= 5 && month <= 6) {
    term = 'SU';
    season = 'summer';
  } else if (month >= 7 && month <= 10) {
    term = 'FA';
    season = 'fall';
  } else {
    term = 'WI';
    season = 'winter';
  }

  return {
    year,
    term,
    season,
    code: `${year}${term}`
  };
}

/**
 * Get the previous semester based on the current semester
 * @param {Object} currentSemester - Current semester object
 * @returns {Object} Previous semester info with year and term
 */
function getPreviousSemester(currentSemester) {
  const { year, term, season } = currentSemester;

  const seasonOrder = ['spring', 'summer', 'fall', 'winter'];
  const termCodes = { spring: 'SP', summer: 'SU', fall: 'FA', winter: 'WI' };

  const currentIndex = seasonOrder.indexOf(season);
  const prevIndex = currentIndex === 0 ? 3 : currentIndex - 1;
  const prevSeason = seasonOrder[prevIndex];
  const prevYear = prevIndex >= currentIndex ? year - 1 : year;
  const prevTerm = termCodes[prevSeason];

  return {
    year: prevYear,
    term: prevTerm,
    season: prevSeason,
    code: `${prevYear}${prevTerm}`
  };
}

/**
 * Check if a course belongs to current or last semester using new classifier
 * @param {Object} course - Course object from Canvas
 * @returns {boolean} True if course is from current or last semester
 */
function isCurrentOrLastSemester(course) {
  const classification = classifyCourse(course);
  const status = classification.status;

  // Include CURRENT, UPCOMING, and RECENTLY_ENDED courses
  return ['CURRENT', 'UPCOMING', 'RECENTLY_ENDED'].includes(status);
}

/**
 * Filter courses array to only include current and last semester
 * NOW USES THE NEW UNIVERSAL CLASSIFICATION ALGORITHM
 *
 * @param {Array} courses - Array of courses from Canvas
 * @returns {Array} Filtered array with only current and last semester courses
 */
function filterCoursesToCurrentAndLastSemester(courses) {
  if (!courses || !Array.isArray(courses)) {
    return [];
  }

  const currentSemester = getCurrentSemester();
  const previousSemester = getPreviousSemester(currentSemester);

  console.log(`[NEW CLASSIFIER] Filtering courses using Universal Academic Course Classification Algorithm`);
  console.log(`[NEW CLASSIFIER] Current: ${currentSemester.season} ${currentSemester.year}, Previous: ${previousSemester.season} ${previousSemester.year}`);

  // Use the new classifier to filter courses
  const filteredCourses = filterToCurrentCourses(courses, {
    includeUpcoming: true,
    includeRecentlyEnded: true
  });

  // Log results with classification details
  for (const course of filteredCourses) {
    const classification = course._classification;
    const termName = course.term?.name || course._inferredTerm?.name || 'No term';
    const explanation = explainClassification(classification);
    console.log(`✅ [${classification.status}] ${course.name} - ${explanation.primary} (${termName})`);
  }

  // Log excluded courses
  const excludedCourses = courses.filter(c => !filteredCourses.includes(c));
  for (const course of excludedCourses) {
    if (!course._classification) {
      course._classification = classifyCourse(course);
    }
    const classification = course._classification;
    const termName = course.term?.name || course._inferredTerm?.name || 'No term';
    console.log(`❌ [${classification.status}] ${course.name} (${termName})`);
  }

  console.log(`📊 [NEW CLASSIFIER] Filtered ${courses.length} courses down to ${filteredCourses.length} courses`);

  return filteredCourses;
}

/**
 * Get semester information from a course using new classifier
 * @param {Object} course - Course object from Canvas
 * @returns {Object|null} Semester info or null if not found
 */
function getSemesterFromCourse(course) {
  // Try to extract from term name first
  const termInfo = extractTermInfo(course.term?.name) ||
                   extractTermInfo(course.course_code) ||
                   extractTermInfo(course.name);

  if (!termInfo) {
    return null;
  }

  const termCodes = { spring: 'SP', summer: 'SU', fall: 'FA', winter: 'WI' };
  const term = termCodes[termInfo.season] || 'SP';

  return {
    year: termInfo.year,
    term: term,
    season: termInfo.season,
    code: termInfo.year ? `${termInfo.year}${term}` : null
  };
}

/**
 * Check if we should include a course based on semester filtering
 * This is the main function to use when deciding whether to process a course
 * @param {Object} course - Course object from Canvas
 * @returns {boolean} True if course should be included
 */
function shouldIncludeCourse(course) {
  const classification = classifyCourse(course);
  const status = classification.status;

  // Include current, upcoming, recently ended courses
  if (['CURRENT', 'UPCOMING', 'RECENTLY_ENDED'].includes(status)) {
    return true;
  }

  // For UNKNOWN status, use fallback logic
  if (status === 'UNKNOWN') {
    const now = new Date();

    // If course has an active enrollment, include it
    if (course.enrollments && course.enrollments.length > 0) {
      const hasActiveEnrollment = course.enrollments.some(enrollment =>
        enrollment.enrollment_state === 'active' && enrollment.type === 'student'
      );
      if (hasActiveEnrollment) {
        console.log(`[NEW CLASSIFIER] Including unknown course with active enrollment: ${course.name}`);
        return true;
      }
    }

    // If course has future end date, include it
    if (course.end_at) {
      const endDate = new Date(course.end_at);
      if (endDate > now) {
        console.log(`[NEW CLASSIFIER] Including unknown course with future end date: ${course.name}`);
        return true;
      }
    }

    console.log(`[NEW CLASSIFIER] Excluding unknown course: ${course.name}`);
    return false;
  }

  // PAST and FUTURE courses are excluded
  return false;
}

/**
 * Filter courses to ONLY current semester (excludes past semesters)
 * Use this for assignments to avoid fetching from old courses
 *
 * @param {Array} courses - Array of courses from Canvas
 * @returns {Array} Filtered array with only current semester courses
 */
function filterCoursesToCurrentSemesterOnly(courses) {
  if (!courses || !Array.isArray(courses)) {
    return [];
  }

  const currentSemester = getCurrentSemester();

  console.log(`[CURRENT SEMESTER ONLY] Filtering to ${currentSemester.season} ${currentSemester.year} only`);

  // Use the classifier with strict settings - no recently ended courses
  const filteredCourses = filterToCurrentCourses(courses, {
    includeUpcoming: true,
    includeRecentlyEnded: false  // KEY: Don't include past semester courses
  });

  console.log(`[CURRENT SEMESTER ONLY] Filtered ${courses.length} courses down to ${filteredCourses.length} current semester courses`);

  return filteredCourses;
}

// Export all functions for backward compatibility
module.exports = {
  // Legacy functions (now using new classifier)
  getCurrentSemester,
  getPreviousSemester,
  isCurrentOrLastSemester,
  filterCoursesToCurrentAndLastSemester,
  filterCoursesToCurrentSemesterOnly,
  getSemesterFromCourse,
  shouldIncludeCourse,

  // New classifier functions (re-exported for direct access)
  classifyCourse,
  filterToCurrentCourses,
  extractTermInfo,
  prepareCoursesWithGrades,
  crossValidateTermClassifications,
  bucketCourses,
  explainClassification
};
