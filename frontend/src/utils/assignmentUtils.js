/**
 * Assignment utility functions for processing Canvas assignment data
 * Handles grade-based submission detection and status determination
 */

/**
 * Check if an assignment has grade data with score > 0 indicating it should be treated as submitted
 * This handles cases where teachers grade assignments without properly marking them as submitted in Canvas
 * @param {Object} assignment - Assignment object with submission/grade_info data
 * @returns {boolean} True if assignment has grade data with score > 0 and should be treated as submitted
 */
export const hasPositiveGradeData = (assignment) => {
  if (!assignment) return false;

  // Check grade_info structure (from backend processing)
  if (assignment.grade_info) {
    const { score, graded } = assignment.grade_info;

    // If explicitly graded with positive score, treat as submitted
    if (graded && score !== null && score !== undefined && score > 0) return true;

    // Check for positive score
    if (score !== null && score !== undefined && score > 0) return true;
  }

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
 * @param {Object} assignment - Assignment object with submission/grade_info data
 * @returns {boolean} True if assignment has grade data with score = 0 and should be treated as missing
 */
export const hasZeroGradeData = (assignment) => {
  if (!assignment) return false;

  // Check grade_info structure (from backend processing)
  if (assignment.grade_info) {
    const { score, graded } = assignment.grade_info;

    // If explicitly graded with zero score, treat as missing
    if (graded && score !== null && score !== undefined && score === 0) return true;

    // Check for zero score
    if (score !== null && score !== undefined && score === 0) return true;
  }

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
export const isAssignmentSubmitted = (assignment) => {
  if (!assignment) return false;

  // Rule 1: If has traditional Canvas submission, mark as submitted regardless of grade
  if (assignment.submission?.submitted_at) return true;
  if (assignment.grade_info?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
  if (hasPositiveGradeData(assignment)) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing (not submitted)
  // Rule 4: If NO traditional submission and NO grade data, use existing logic (not submitted here)
  return false;
};

/**
 * Get comprehensive assignment status with refined grade-based submission detection
 * @param {Object} assignment - Assignment object
 * @returns {Object} Status object with status, color, bg, and label properties
 */
export const getAssignmentStatus = (assignment) => {
  if (!assignment) {
    return { status: 'unknown', color: 'text-gray-600', bg: 'bg-gray-50', label: 'Unknown' };
  }

  // Rule 1: If has traditional Canvas submission, mark as submitted regardless of grade
  if (assignment.submission?.submitted_at || assignment.grade_info?.submitted_at) {
    // Check if it was late based on Canvas data
    if (assignment.submission?.late || assignment.grade_info?.late) {
      return { status: 'late', color: 'text-orange-600', bg: 'bg-orange-50', label: 'Submitted Late' };
    }

    // If graded, show as graded
    if (assignment.grade_info?.graded || assignment.submission?.workflow_state === 'graded') {
      return { status: 'graded', color: 'text-blue-600', bg: 'bg-blue-50', label: 'Graded' };
    }

    return { status: 'submitted', color: 'text-green-600', bg: 'bg-green-50', label: 'Submitted' };
  }

  // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
  if (hasPositiveGradeData(assignment)) {
    // Check if it was late based on Canvas data
    if (assignment.submission?.late || assignment.grade_info?.late) {
      return { status: 'late', color: 'text-orange-600', bg: 'bg-orange-50', label: 'Submitted Late' };
    }

    // If graded, show as submitted (not graded, since there was no traditional submission)
    // This indicates the teacher graded it based on work done outside Canvas submission system
    return { status: 'submitted', color: 'text-green-600', bg: 'bg-green-50', label: 'Submitted' };
  }

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing
  if (hasZeroGradeData(assignment)) {
    return { status: 'missing', color: 'text-red-600', bg: 'bg-red-50', label: 'Missing' };
  }

  // Check for explicit missing status from Canvas
  if (assignment.submission?.missing || assignment.grade_info?.missing) {
    return { status: 'missing', color: 'text-red-600', bg: 'bg-red-50', label: 'Missing' };
  }

  // Rule 4: If NO traditional submission and NO grade data, use existing logic
  const now = new Date();
  const dueDate = assignment.due_at ? new Date(assignment.due_at) : null;

  if (dueDate && dueDate < now) {
    return { status: 'overdue', color: 'text-red-600', bg: 'bg-red-50', label: 'Overdue' };
  }

  // Default to pending (for future assignments)
  return { status: 'pending', color: 'text-gray-600', bg: 'bg-gray-50', label: 'Pending' };
};

/**
 * Check if an assignment should be counted as submitted for analytics purposes with refined logic
 * @param {Object} assignment - Assignment object
 * @param {Object} submission - Optional separate submission object
 * @returns {boolean} True if should be counted as submitted
 */
export const shouldCountAsSubmitted = (assignment, submission = null) => {
  if (!assignment) return false;

  // Use separate submission object if provided (for analytics service)
  const submissionData = submission || assignment.submission;

  // Rule 1: If has traditional Canvas submission, count as submitted
  if (submissionData?.submitted_at) return true;
  if (assignment.grade_info?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, count as submitted
  if (submissionData?.score !== null && submissionData?.score !== undefined && submissionData.score > 0) return true;
  if (assignment.grade_info?.score !== null && assignment.grade_info?.score !== undefined && assignment.grade_info.score > 0) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, do NOT count as submitted
  // Rule 4: If NO traditional submission and NO grade data, do NOT count as submitted
  return false;
};
