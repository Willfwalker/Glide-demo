/**
 * Text normalization utilities for handling Arabic and other non-Latin text
 * in Canvas LMS data
 */

/**
 * Check if text contains Arabic characters
 * @param {string} text - Text to check
 * @returns {boolean} - True if text contains Arabic characters
 */
const containsArabic = (text) => {
  if (!text || typeof text !== 'string') return false;
  const arabicRegex = /[\u0600-\u06FF]/;
  return arabicRegex.test(text);
};

/**
 * Check if text contains other non-Latin scripts (Hebrew, Chinese, etc.)
 * @param {string} text - Text to check
 * @returns {boolean} - True if text contains non-Latin characters
 */
const containsNonLatin = (text) => {
  if (!text || typeof text !== 'string') return false;
  
  // Unicode ranges for various non-Latin scripts
  const nonLatinRegex = /[\u0600-\u06FF\u0590-\u05FF\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF\u0400-\u04FF]/;
  return nonLatinRegex.test(text);
};

/**
 * Normalize question names that might be in Arabic or other languages
 * @param {string} questionName - Original question name
 * @param {number} position - Question position/number
 * @returns {string} - Normalized question name
 */
const normalizeQuestionName = (questionName, position) => {
  if (!questionName) return `Question ${position}`;
  
  if (containsArabic(questionName)) {
    // If it's Arabic, provide an English fallback
    return `Question ${position}`;
  }
  
  if (containsNonLatin(questionName)) {
    // For other non-Latin scripts, also provide English fallback
    return `Question ${position}`;
  }
  
  // If it's already in English or another Latin script, use it as is
  return questionName;
};

/**
 * Normalize assignment names that might be in Arabic or other languages
 * @param {string} assignmentName - Original assignment name
 * @param {number} assignmentId - Assignment ID for fallback
 * @returns {string} - Normalized assignment name
 */
const normalizeAssignmentName = (assignmentName, assignmentId) => {
  if (!assignmentName) return `Assignment ${assignmentId}`;

  if (containsArabic(assignmentName)) {
    // If it's Arabic, provide an English fallback
    return `Assignment ${assignmentId}`;
  }

  if (containsNonLatin(assignmentName)) {
    // For other non-Latin scripts, also provide English fallback
    return `Assignment ${assignmentId}`;
  }

  // If it's already in English or another Latin script, use it as is
  return assignmentName;
};

/**
 * Normalize course names that might be in Arabic or other languages
 * @param {string} courseName - Original course name
 * @param {number} courseId - Course ID for fallback
 * @returns {string} - Normalized course name
 */
const normalizeCourseName = (courseName, courseId) => {
  if (!courseName) return `Course ${courseId}`;

  if (containsArabic(courseName)) {
    // If it's Arabic, provide an English fallback
    return `Course ${courseId}`;
  }

  if (containsNonLatin(courseName)) {
    // For other non-Latin scripts, also provide English fallback
    return `Course ${courseId}`;
  }

  // If it's already in English or another Latin script, use it as is
  return courseName;
};

/**
 * Normalize term/semester names that might be in Arabic or other languages
 * @param {string} termName - Original term name
 * @returns {string} - Normalized term name
 */
const normalizeTermName = (termName) => {
  if (!termName) return 'Unknown Term';

  if (containsArabic(termName)) {
    // Generic fallback for any non-Latin text
    return 'Academic Term';
  }

  if (containsNonLatin(termName)) {
    // For other non-Latin scripts, provide generic fallback
    return 'Academic Term';
  }

  // If it's already in English or another Latin script, use it as is
  return termName;
};

/**
 * Process quiz questions and normalize names
 * @param {Array} questions - Array of quiz questions
 * @returns {Array} - Processed questions with normalized names
 */
const processQuizQuestions = (questions) => {
  if (!Array.isArray(questions)) return questions;
  
  return questions.map((question, index) => ({
    ...question,
    question_name: normalizeQuestionName(question.question_name, question.position || index + 1),
    // Keep the original name for reference if needed
    original_question_name: question.question_name
  }));
};

/**
 * Process assignments and normalize names
 * @param {Array} assignments - Array of assignments
 * @returns {Array} - Processed assignments with normalized names
 */
const processAssignments = (assignments) => {
  if (!Array.isArray(assignments)) return assignments;

  return assignments.map((assignment) => ({
    ...assignment,
    name: normalizeAssignmentName(assignment.name, assignment.id),
    // Keep the original name for reference if needed
    original_name: assignment.name
  }));
};

/**
 * Process courses and normalize names and terms
 * @param {Array} courses - Array of courses
 * @returns {Array} - Processed courses with normalized names and terms
 */
const processCourses = (courses) => {
  if (!Array.isArray(courses)) return courses;

  return courses.map((course) => ({
    ...course,
    name: normalizeCourseName(course.name, course.id),
    term: normalizeTermName(course.term),
    // Keep the original values for reference if needed
    original_name: course.name,
    original_term: course.term
  }));
};

/**
 * Process a single assignment and normalize its name
 * @param {Object} assignment - Assignment object
 * @returns {Object} - Processed assignment with normalized name
 */
const processAssignment = (assignment) => {
  if (!assignment || typeof assignment !== 'object') return assignment;
  
  return {
    ...assignment,
    name: normalizeAssignmentName(assignment.name, assignment.id),
    // Keep the original name for reference if needed
    original_name: assignment.name
  };
};

/**
 * Clean HTML content that might contain Arabic or non-Latin text
 * This function preserves HTML structure but can normalize text content
 * @param {string} htmlContent - HTML content to process
 * @returns {string} - Processed HTML content
 */
const processHtmlContent = (htmlContent) => {
  if (!htmlContent || typeof htmlContent !== 'string') return htmlContent;
  
  // For now, just return as-is since HTML content (like descriptions) 
  // might legitimately contain Arabic text that should be displayed
  // This function is here for future enhancement if needed
  return htmlContent;
};

module.exports = {
  containsArabic,
  containsNonLatin,
  normalizeQuestionName,
  normalizeAssignmentName,
  normalizeCourseName,
  normalizeTermName,
  processQuizQuestions,
  processAssignments,
  processAssignment,
  processCourses,
  processHtmlContent
};
