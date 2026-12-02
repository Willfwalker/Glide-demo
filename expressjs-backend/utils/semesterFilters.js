/**
 * Semester filtering utilities for backend
 * Replicates the frontend courseFilters.ts logic
 */

/**
 * Normalize term name to a consistent format
 */
const normalizeTermName = (term) => {
  if (!term) return 'Unknown Term';

  // Handle different term formats
  let normalized = term.toString().trim();

  // Convert common abbreviations
  normalized = normalized.replace(/\bSP\b/gi, 'Spring');
  normalized = normalized.replace(/\bSU\b/gi, 'Summer');
  normalized = normalized.replace(/\bFA\b/gi, 'Fall');
  normalized = normalized.replace(/\bWI\b/gi, 'Winter');

  // Handle formats like "2025FA" -> "2025 Fall"
  normalized = normalized.replace(/(\d{4})(SP|SU|FA|WI)/gi, (match, year, term) => {
    const termMap = {
      'SP': 'Spring',
      'SU': 'Summer',
      'FA': 'Fall',
      'WI': 'Winter'
    };
    return `${year} ${termMap[term.toUpperCase()]}`;
  });

  // Handle Canvas formats like "2025-2026 Fall Traditional" -> "2025 Fall"
  normalized = normalized.replace(/(\d{4})-(\d{4})\s+(Fall|Spring|Summer|Winter)/gi, (match, year1, year2, term) => {
    return `${year1} ${term}`;
  });

  return normalized;
};

/**
 * Determine the priority of a term for sorting (higher number = more recent)
 */
const getTermPriority = (term) => {
  const currentYear = new Date().getFullYear();

  // Extract year from term
  const yearMatch = term.match(/(\d{4})/);
  if (!yearMatch) return 0;

  const termYear = parseInt(yearMatch[1]);
  const yearDiff = currentYear - termYear;

  // Base priority decreases with older years
  let basePriority = Math.max(0, 100 - (yearDiff * 10));

  // Add semester-specific priority within each year
  if (term.includes('Fall')) basePriority += 4;
  else if (term.includes('Summer')) basePriority += 3;
  else if (term.includes('Spring')) basePriority += 2;
  else if (term.includes('Winter')) basePriority += 1;

  return basePriority;
};

/**
 * Filter courses to only include current semester courses
 */
const getCurrentSemesterCourses = (courses) => {
  if (!courses || courses.length === 0) return [];

  // Group courses by term and get priorities
  const coursesByTerm = {};
  courses.forEach(course => {
    const term = normalizeTermName(course.term?.name || course.term || 'Unknown Term');
    if (!coursesByTerm[term]) {
      coursesByTerm[term] = [];
    }
    coursesByTerm[term].push(course);
  });

  // Sort terms by priority
  const sortedTerms = Object.keys(coursesByTerm).sort((a, b) => {
    return getTermPriority(b) - getTermPriority(a);
  });

  if (sortedTerms.length === 0) return [];

  // Return courses from the current semester (highest priority term)
  return coursesByTerm[sortedTerms[0]] || [];
};

/**
 * Filter courses to only include last semester courses
 */
const getLastSemesterCourses = (courses) => {
  if (!courses || courses.length === 0) return [];

  // Group courses by term and get priorities
  const coursesByTerm = {};
  courses.forEach(course => {
    const term = normalizeTermName(course.term?.name || course.term || 'Unknown Term');
    if (!coursesByTerm[term]) {
      coursesByTerm[term] = [];
    }
    coursesByTerm[term].push(course);
  });

  // Sort terms by priority
  const sortedTerms = Object.keys(coursesByTerm).sort((a, b) => {
    return getTermPriority(b) - getTermPriority(a);
  });

  if (sortedTerms.length < 2) return [];

  // Return courses from the last semester (second highest priority term)
  return coursesByTerm[sortedTerms[1]] || [];
};

/**
 * Check if a course is from the current semester
 */
const isCurrentSemesterCourse = (course, allCourses) => {
  const currentSemesterCourses = getCurrentSemesterCourses(allCourses);
  return currentSemesterCourses.some(c => c.id === course.id);
};

/**
 * Get courses organized by semester
 */
const getCoursesBySemester = (courses) => {
  return {
    current: getCurrentSemesterCourses(courses),
    last: getLastSemesterCourses(courses),
    all: courses
  };
};

module.exports = {
  normalizeTermName,
  getTermPriority,
  getCurrentSemesterCourses,
  getLastSemesterCourses,
  isCurrentSemesterCourse,
  getCoursesBySemester
};
