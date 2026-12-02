/**
 * Utility functions for filtering/organizing courses by semester
 */

// Define the course interface
interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
  teachers?: any[];
  grade?: number | null;
  displayName?: string;
  customColor?: string;
  defaultColorIndex?: number;
}

/**
 * Normalize term names, especially for Arabic terms
 */
export const normalizeTermName = (termName: string): string => {
  if (!termName) return 'Unknown Term';

  // Check if the term name contains Arabic characters
  const arabicRegex = /[\u0600-\u06FF]/;
  const isArabic = arabicRegex.test(termName);

  if (isArabic) {
    // Generic fallback for any non-Latin text
    return 'Academic Term';
  }

  // If it's already in English or another Latin script, use it as is
  return termName;
};

/**
 * Get the current semester based on current date
 */
export const getCurrentSemesterInfo = () => {
  const now = new Date();
  const month = now.getMonth() + 1; // 0-indexed
  const year = now.getFullYear();

  // Fall: August - December (8-12)
  // Spring: January - July (1-7)
  if (month >= 8 && month <= 12) {
    return { year, term: 'Fall', code: `${year}FA` };
  } else {
    return { year, term: 'Spring', code: `${year}SP` };
  }
};

/**
 * Determine the priority of a term for sorting (higher number = more recent)
 */
export const getTermPriority = (term: string | null | undefined): number => {
  // Handle non-string inputs
  if (!term || typeof term !== 'string') {
    return 0; // Lowest priority for invalid terms
  }

  const currentSemester = getCurrentSemesterInfo();

  // Check if this is the current semester
  if (term.includes(currentSemester.term) && term.includes(String(currentSemester.year))) {
    return 100; // Highest priority for current semester
  }
  
  if (term.includes('2025')) {
    if (term.includes('Fall')) return 21; // Current semester (Fall 2025)
    if (term.includes('Spring')) return 20; // Last semester (Spring 2025)
    if (term.includes('Winter')) return 19;
    return 18; // Other 2025 terms
  }
  if (term.includes('2024')) {
    if (term.includes('Fall')) return 17;
    if (term.includes('Summer')) return 16;
    if (term.includes('Spring')) return 15;
    if (term.includes('Winter')) return 14;
    return 13; // Other 2024 terms
  }
  if (term.includes('2023')) {
    if (term.includes('Fall')) return 12;
    if (term.includes('Summer')) return 11;
    if (term.includes('Spring')) return 10;
    if (term.includes('Winter')) return 9;
    return 8; // Other 2023 terms
  }
  return 0; // Unknown or older terms
};

/**
 * Filter courses to only include current semester courses
 */
export const getCurrentSemesterCourses = (courses: Course[]): Course[] => {
  if (!courses || courses.length === 0) return [];

  const currentSemester = getCurrentSemesterInfo();
  
  // Filter courses that match the current semester
  const currentSemesterCourses = courses.filter(course => {
    // Safely get course properties as strings
    const courseName = String(course.name || '');
    const courseCode = String(course.course_code || '');

    // Check if course contains the semester code (e.g., "2025FA" for Fall 2025)
    const hasCurrentSemesterCode =
      courseName.includes(currentSemester.code) ||
      courseCode.includes(currentSemester.code);

    // Also check for readable format (e.g., "Fall 2025")
    const hasCurrentSemesterReadable =
      (courseName.includes(currentSemester.term) && courseName.includes(String(currentSemester.year))) ||
      (courseCode.includes(currentSemester.term) && courseCode.includes(String(currentSemester.year)));

    // Check Canvas term format (e.g., "2025-2026 Fall Traditional", "Spring Semester 2026")
    let hasCanvasTermFormat = false;
    if (course.term) {
      const termName = typeof course.term === 'string' ? course.term : (course.term as any)?.name || '';
      if (termName) {
        if (currentSemester.term === 'Fall') {
          hasCanvasTermFormat = termName.includes(`${currentSemester.year}-${currentSemester.year + 1} Fall`) ||
                               termName.includes(`${currentSemester.year}-${currentSemester.year + 1} fall`) ||
                               termName.includes(`${currentSemester.year}-${currentSemester.year + 1} FALL`) ||
                               termName.includes(`Fall ${currentSemester.year}`) ||
                               termName.includes(`fall ${currentSemester.year}`) ||
                               termName.includes(`FALL ${currentSemester.year}`) ||
                               termName.includes(`Fall Semester ${currentSemester.year}`) ||
                               termName.includes(`fall semester ${currentSemester.year}`) ||
                               termName.includes(`FALL SEMESTER ${currentSemester.year}`);
        } else if (currentSemester.term === 'Spring') {
          hasCanvasTermFormat = termName.includes(`${currentSemester.year} Spring`) ||
                               termName.includes(`${currentSemester.year} spring`) ||
                               termName.includes(`${currentSemester.year} SPRING`) ||
                               termName.includes(`Spring ${currentSemester.year}`) ||
                               termName.includes(`spring ${currentSemester.year}`) ||
                               termName.includes(`SPRING ${currentSemester.year}`) ||
                               termName.includes(`Spring Semester ${currentSemester.year}`) ||
                               termName.includes(`spring semester ${currentSemester.year}`) ||
                               termName.includes(`SPRING SEMESTER ${currentSemester.year}`);
        }
      }
    }

    return hasCurrentSemesterCode || hasCurrentSemesterReadable || hasCanvasTermFormat;
  });
  
  return currentSemesterCourses;
};

/**
 * Filter courses to only include last semester courses
 */
export const getLastSemesterCourses = (courses: Course[]): Course[] => {
  if (courses.length === 0) return [];

  const currentSemester = getCurrentSemesterInfo();

  // Calculate what last semester should be
  let lastSemester: { year: number; term: string; code: string };
  if (currentSemester.term === 'Fall') {
    // If current is Fall YYYY, last is Spring YYYY
    lastSemester = { year: currentSemester.year, term: 'Spring', code: `${currentSemester.year}SP` };
  } else {
    // If current is Spring YYYY, last is Fall YYYY-1
    lastSemester = { year: currentSemester.year - 1, term: 'Fall', code: `${currentSemester.year - 1}FA` };
  }

  // Filter courses that match the last semester
  const lastSemesterCourses = courses.filter(course => {
    const courseName = String(course.name || '');
    const courseCode = String(course.course_code || '');

    // Check if course contains the semester code
    const hasSemesterCode =
      courseName.includes(lastSemester.code) ||
      courseCode.includes(lastSemester.code);

    // Check for readable format
    const hasSemesterReadable =
      (courseName.includes(lastSemester.term) && courseName.includes(String(lastSemester.year))) ||
      (courseCode.includes(lastSemester.term) && courseCode.includes(String(lastSemester.year)));

    // Check Canvas term format
    let hasCanvasTermFormat = false;
    if (course.term) {
      const termName = typeof course.term === 'string' ? course.term : (course.term as any)?.name || '';
      if (termName) {
        if (lastSemester.term === 'Fall') {
          hasCanvasTermFormat = termName.includes(`${lastSemester.year}-${lastSemester.year + 1} Fall`) ||
                               termName.includes(`${lastSemester.year}-${lastSemester.year + 1} fall`) ||
                               termName.includes(`${lastSemester.year}-${lastSemester.year + 1} FALL`) ||
                               termName.includes(`Fall ${lastSemester.year}`) ||
                               termName.includes(`fall ${lastSemester.year}`) ||
                               termName.includes(`FALL ${lastSemester.year}`) ||
                               termName.includes(`Fall Semester ${lastSemester.year}`) ||
                               termName.includes(`fall semester ${lastSemester.year}`) ||
                               termName.includes(`FALL SEMESTER ${lastSemester.year}`);
        } else if (lastSemester.term === 'Spring') {
          hasCanvasTermFormat = termName.includes(`${lastSemester.year} Spring`) ||
                               termName.includes(`${lastSemester.year} spring`) ||
                               termName.includes(`${lastSemester.year} SPRING`) ||
                               termName.includes(`Spring ${lastSemester.year}`) ||
                               termName.includes(`spring ${lastSemester.year}`) ||
                               termName.includes(`SPRING ${lastSemester.year}`) ||
                               termName.includes(`Spring Semester ${lastSemester.year}`) ||
                               termName.includes(`spring semester ${lastSemester.year}`) ||
                               termName.includes(`SPRING SEMESTER ${lastSemester.year}`);
        }
      }
    }

    return hasSemesterCode || hasSemesterReadable || hasCanvasTermFormat;
  });

  return lastSemesterCourses;
};

/**
 * Get courses organized by semester
 */
export const getCoursesBySemester = (courses: Course[]) => {
  return {
    current: getCurrentSemesterCourses(courses),
    last: getLastSemesterCourses(courses),
    all: courses
  };
};
