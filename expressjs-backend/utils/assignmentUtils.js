/**
 * Assignment utility functions for processing Canvas assignment data
 * Handles grade-based submission detection and status determination
 */

/**
 * Check if an assignment has grade data with score > 0 indicating it should be treated as submitted
 * This handles cases where teachers grade assignments without properly marking them as submitted in Canvas
 * @param {Object} assignment - Assignment object with submission data
 * @returns {boolean} True if assignment has grade data with score > 0 and should be treated as submitted
 */
const hasPositiveGradeData = (assignment) => {
  if (!assignment) return false;

  // Check submission structure (from Canvas API)
  if (assignment.submission) {
    const { score, workflow_state } = assignment.submission;

    // If workflow state is graded with positive score, treat as submitted
    if (workflow_state === 'graded' && score !== null && score !== undefined && score > 0) return true;

    // Check for positive score
    if (score !== null && score !== undefined && score > 0) return true;
  }

  return false;
};

/**
 * Check if an assignment has grade data with score = 0 indicating it should be treated as missing
 * This handles cases where teachers grade assignments as zero for non-submission
 * @param {Object} assignment - Assignment object with submission data
 * @returns {boolean} True if assignment has grade data with score = 0 and should be treated as missing
 */
const hasZeroGradeData = (assignment) => {
  if (!assignment) return false;

  // Check submission structure (from Canvas API)
  if (assignment.submission) {
    const { score, workflow_state } = assignment.submission;

    // If workflow state is graded with zero score, treat as missing
    if (workflow_state === 'graded' && score !== null && score !== undefined && score === 0) return true;

    // Check for zero score
    if (score !== null && score !== undefined && score === 0) return true;
  }

  return false;
};

/**
 * Check if an assignment should be treated as submitted based on refined Canvas data and grade logic
 * @param {Object} assignment - Assignment object
 * @returns {boolean} True if assignment is submitted
 */
const isAssignmentSubmitted = (assignment) => {
  if (!assignment) return false;

  // Rule 1: If has traditional Canvas submission, mark as submitted regardless of grade
  if (assignment.submission?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
  if (hasPositiveGradeData(assignment)) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing (not submitted)
  // Rule 4: If NO traditional submission and NO grade data, use existing logic (not submitted here)
  return false;
};

/**
 * Enhanced missing status calculation with refined grade-based logic
 * @param {Object} assignment - Assignment object
 * @returns {boolean} True if assignment should be marked as missing
 */
const calculateMissingStatus = (assignment) => {
  if (!assignment) return false;

  // Rule 1: If has traditional Canvas submission, not missing
  if (assignment.submission?.submitted_at) return false;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, not missing
  if (hasPositiveGradeData(assignment)) return false;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing
  if (hasZeroGradeData(assignment)) return true;

  // Use Canvas missing flag if available
  if (assignment.submission?.missing !== undefined) {
    return assignment.submission.missing;
  }

  // Rule 4: If NO traditional submission and NO grade data, check if past due
  if (assignment.due_at) {
    const now = new Date();
    const dueDate = new Date(assignment.due_at);
    return dueDate < now;
  }

  return false;
};

/**
 * Enhanced graded status calculation with refined logic
 * @param {Object} assignment - Assignment object
 * @returns {boolean} True if assignment is graded
 */
const calculateGradedStatus = (assignment) => {
  if (!assignment) return false;

  // Check workflow state
  if (assignment.submission?.workflow_state === 'graded') return true;

  // Check if has any grade data (positive or zero)
  return hasPositiveGradeData(assignment) || hasZeroGradeData(assignment);
};

/**
 * Process assignment grade info with enhanced submission detection
 * @param {Object} assignment - Assignment object from Canvas
 * @returns {Object} Processed grade_info object
 */
const processGradeInfo = (assignment) => {
  if (assignment.submission) {
    const isSubmittedTraditionally = !!assignment.submission.submitted_at;
    const hasPositiveGrades = hasPositiveGradeData(assignment);
    const hasZeroGrades = hasZeroGradeData(assignment);
    const hasAnyGrades = hasPositiveGrades || hasZeroGrades;
    const isEffectivelySubmitted = isSubmittedTraditionally || hasPositiveGrades;

    return {
      score: assignment.submission.score,
      grade: assignment.submission.grade,
      submitted_at: assignment.submission.submitted_at,
      late: assignment.submission.late,
      missing: calculateMissingStatus(assignment),
      graded: calculateGradedStatus(assignment),
      points_possible: assignment.points_possible,
      percentage: assignment.submission.score !== null && assignment.points_possible ?
        (assignment.submission.score / assignment.points_possible * 100).toFixed(1) : null,
      // Add flags to indicate submission method
      has_traditional_submission: isSubmittedTraditionally,
      has_grade_data: hasAnyGrades,
      has_positive_grade_data: hasPositiveGrades,
      has_zero_grade_data: hasZeroGrades,
      effectively_submitted: isEffectivelySubmitted
    };
  } else {
    return {
      score: null,
      grade: null,
      submitted_at: null,
      late: false,
      missing: assignment.due_at ? new Date(assignment.due_at) < new Date() : false,
      graded: false,
      points_possible: assignment.points_possible,
      percentage: null,
      has_traditional_submission: false,
      has_grade_data: false,
      effectively_submitted: false
    };
  }
};

/**
 * Check if an assignment should be counted as submitted for analytics purposes with refined logic
 * @param {Object} assignment - Assignment object
 * @param {Object} submission - Optional separate submission object
 * @returns {boolean} True if should be counted as submitted
 */
const shouldCountAsSubmitted = (assignment, submission = null) => {
  if (!assignment) return false;

  // Use separate submission object if provided (for analytics service)
  const submissionData = submission || assignment.submission;

  // Rule 1: If has traditional Canvas submission, count as submitted
  if (submissionData?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, count as submitted
  if (submissionData?.score !== null && submissionData?.score !== undefined && submissionData.score > 0) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, do NOT count as submitted
  // Rule 4: If NO traditional submission and NO grade data, do NOT count as submitted
  return false;
};

module.exports = {
  hasPositiveGradeData,
  hasZeroGradeData,
  isAssignmentSubmitted,
  calculateMissingStatus,
  calculateGradedStatus,
  processGradeInfo,
  shouldCountAsSubmitted
};
