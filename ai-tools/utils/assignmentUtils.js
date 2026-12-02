/**
 * Assignment utility functions for processing Canvas assignment data in AI tools
 * Handles grade-based submission detection and status determination
 */

/**
 * Check if an assignment has grade data with score > 0 indicating it should be treated as submitted
 * This handles cases where teachers grade assignments without properly marking them as submitted in Canvas
 * @param {Object} assignment - Assignment object with submission data
 * @param {Object} submission - Optional separate submission object
 * @returns {boolean} True if assignment has grade data with score > 0 and should be treated as submitted
 */
const hasPositiveGradeData = (assignment, submission = null) => {
  if (!assignment) return false;

  // Use separate submission object if provided (for analytics service)
  const submissionData = submission || assignment.submission;

  if (submissionData) {
    const { score, workflow_state } = submissionData;

    // If workflow state is graded with positive score, treat as submitted
    if (workflow_state === 'graded' && score !== null && score !== undefined && score > 0) return true;

    // Check for positive score
    if (score !== null && score !== undefined && score > 0) return true;
  }

  // Check grade_info structure if available
  if (assignment.grade_info) {
    const { score, graded } = assignment.grade_info;

    if (graded && score !== null && score !== undefined && score > 0) return true;
    if (score !== null && score !== undefined && score > 0) return true;
  }

  return false;
};

/**
 * Check if an assignment has grade data with score = 0 indicating it should be treated as missing
 * This handles cases where teachers grade assignments as zero for non-submission
 * @param {Object} assignment - Assignment object with submission data
 * @param {Object} submission - Optional separate submission object
 * @returns {boolean} True if assignment has grade data with score = 0 and should be treated as missing
 */
const hasZeroGradeData = (assignment, submission = null) => {
  if (!assignment) return false;

  // Use separate submission object if provided (for analytics service)
  const submissionData = submission || assignment.submission;

  if (submissionData) {
    const { score, workflow_state } = submissionData;

    // If workflow state is graded with zero score, treat as missing
    if (workflow_state === 'graded' && score !== null && score !== undefined && score === 0) return true;

    // Check for zero score
    if (score !== null && score !== undefined && score === 0) return true;
  }

  // Check grade_info structure if available
  if (assignment.grade_info) {
    const { score, graded } = assignment.grade_info;

    if (graded && score !== null && score !== undefined && score === 0) return true;
    if (score !== null && score !== undefined && score === 0) return true;
  }

  return false;
};

/**
 * Check if an assignment should be treated as submitted based on refined Canvas data and grade logic
 * @param {Object} assignment - Assignment object
 * @param {Object} submission - Optional separate submission object
 * @returns {boolean} True if assignment is submitted
 */
const isAssignmentSubmitted = (assignment, submission = null) => {
  if (!assignment) return false;

  // Use separate submission object if provided
  const submissionData = submission || assignment.submission;

  // Rule 1: If has traditional Canvas submission, mark as submitted regardless of grade
  if (submissionData?.submitted_at || submissionData?.workflow_state === 'submitted') return true;
  if (assignment.grade_info?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
  if (hasPositiveGradeData(assignment, submission)) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing (not submitted)
  // Rule 4: If NO traditional submission and NO grade data, use existing logic (not submitted here)
  return false;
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
  if (submissionData?.submitted_at || submissionData?.workflow_state === 'submitted') return true;
  if (assignment.grade_info?.submitted_at) return true;

  // Rule 2: If NO traditional submission but HAS grade with score > 0, count as submitted
  if (submissionData?.score !== null && submissionData?.score !== undefined && submissionData.score > 0) return true;
  if (assignment.grade_info?.score !== null && assignment.grade_info?.score !== undefined && assignment.grade_info.score > 0) return true;

  // Rule 3: If NO traditional submission and HAS grade with score = 0, do NOT count as submitted
  // Rule 4: If NO traditional submission and NO grade data, do NOT count as submitted
  return false;
};

/**
 * Enhanced function to find submitted assignments including grade-based submissions
 * @param {Array} assignments - Array of assignment objects
 * @param {Array} submissions - Array of submission objects
 * @returns {Array} Array of assignments that should be counted as submitted
 */
const findSubmittedAssignments = (assignments, submissions) => {
  if (!assignments || !Array.isArray(assignments)) return [];
  if (!submissions || !Array.isArray(submissions)) submissions = [];

  return assignments.filter(assignment => {
    // Find corresponding submission
    const submission = submissions.find(s => 
      s.assignment_id === assignment.id && s.course_id === assignment.course_id
    );

    // Check if assignment should be counted as submitted
    return shouldCountAsSubmitted(assignment, submission);
  });
};

/**
 * Enhanced function to find unsubmitted assignments excluding those with grades
 * @param {Array} assignments - Array of assignment objects
 * @param {Array} submissions - Array of submission objects
 * @returns {Array} Array of assignments that are truly unsubmitted (no submission and no grades)
 */
const findUnsubmittedAssignments = (assignments, submissions) => {
  if (!assignments || !Array.isArray(assignments)) return [];
  if (!submissions || !Array.isArray(submissions)) submissions = [];

  const now = new Date();

  return assignments.filter(assignment => {
    // Find corresponding submission
    const submission = submissions.find(s => 
      s.assignment_id === assignment.id && s.course_id === assignment.course_id
    );

    // If assignment is effectively submitted (traditional or grade-based), don't count as unsubmitted
    if (shouldCountAsSubmitted(assignment, submission)) return false;

    // Only count as unsubmitted if past due
    const dueDate = getAssignmentDueDate(assignment);
    return dueDate ? dueDate < now : false;
  });
};

/**
 * Get assignment status for weekly planning with refined grade-based logic
 * @param {Object} assignment - Assignment object
 * @param {Object} submission - Optional submission object
 * @returns {string} Status string for display
 */
const getAssignmentStatusForPlanning = (assignment, submission = null) => {
  if (!assignment) return '';

  const submissionData = submission || assignment.submission;
  const now = new Date();
  const dueDate = getAssignmentDueDate(assignment);

  // Rule 1: If has traditional Canvas submission, mark as submitted
  if (submissionData?.submitted_at || submissionData?.workflow_state === 'submitted' || assignment.grade_info?.submitted_at) {
    if (submissionData.late) {
      return ' **[LATE]**';
    }
    return ' [SUBMITTED]';
  }

  // Rule 2: If NO traditional submission but HAS grade with score > 0, mark as submitted
  if (hasPositiveGradeData(assignment, submission)) {
    if (submissionData?.late) {
      return ' **[LATE]**';
    }
    return ' [SUBMITTED]';
  }

  // Rule 3: If NO traditional submission and HAS grade with score = 0, mark as missing
  if (hasZeroGradeData(assignment, submission)) {
    return ' **[MISSING - URGENT]**';
  }

  // Check for explicit missing status from Canvas or processed grade info
  if (submissionData?.missing || assignment.grade_info?.missing) {
    return ' **[MISSING - URGENT]**';
  }

  // Rule 4: If NO traditional submission and NO grade data, check if overdue
  if (dueDate && dueDate < now) {
    return ' **[OVERDUE]**';
  }

  return '';
};

/**
 * Normalize assignment due dates across different data shapes.
 * @param {Object} assignment - Assignment object
 * @returns {Date|null} Parsed due date or null when unavailable/invalid
 */
function getAssignmentDueDate(assignment) {
  if (!assignment?.due_at) return null;

  if (assignment.due_at && typeof assignment.due_at.toDate === 'function') {
    const firestoreDate = assignment.due_at.toDate();
    return isNaN(firestoreDate.getTime()) ? null : firestoreDate;
  }

  const dueDate = new Date(assignment.due_at);
  return isNaN(dueDate.getTime()) ? null : dueDate;
}

/**
 * Filter assignments to those that should appear in planning.
 * Excludes submitted items and limits to a rolling time window.
 * @param {Array} assignments - Assignment list
 * @param {Object} options - Filtering options
 * @param {number} options.lookbackDays - Days to look back for overdue (default: 14)
 * @param {number} options.lookaheadDays - Days to look ahead for upcoming (default: 21)
 * @param {Date} options.now - Custom reference date (default: now)
 * @param {Date} options.startDate - Optional start date override
 * @param {Date} options.endDate - Optional end date override
 * @returns {Array} Plannable assignments sorted by due date
 */
const filterPlannableAssignments = (assignments, options = {}) => {
  if (!Array.isArray(assignments)) return [];

  const now = options.now instanceof Date ? options.now : new Date();
  const lookbackDays = Number.isFinite(options.lookbackDays) ? options.lookbackDays : 14;
  const lookaheadDays = Number.isFinite(options.lookaheadDays) ? options.lookaheadDays : 21;
  const startDate = options.startDate instanceof Date
    ? options.startDate
    : new Date(now.getTime() - (lookbackDays * 24 * 60 * 60 * 1000));
  const endDate = options.endDate instanceof Date
    ? options.endDate
    : new Date(now.getTime() + (lookaheadDays * 24 * 60 * 60 * 1000));

  const withDueDates = assignments
    .map((assignment) => {
      const dueDate = getAssignmentDueDate(assignment);
      if (!dueDate) return null;
      return { assignment, dueDate };
    })
    .filter(Boolean);

  return withDueDates
    .filter(({ assignment, dueDate }) =>
      dueDate >= startDate &&
      dueDate <= endDate &&
      !isAssignmentSubmitted(assignment)
    )
    .sort((a, b) => a.dueDate - b.dueDate)
    .map(({ assignment }) => assignment);
};

/**
 * Normalize a string for assignment matching.
 * @param {string} value - Value to normalize
 * @returns {string} Normalized key
 */
const normalizeAssignmentKey = (value) => (value || '')
  .toString()
  .trim()
  .toLowerCase();

/**
 * Attach assignment identifiers to generated plan tasks.
 * @param {Array} tasks - Plan tasks
 * @param {Array} assignments - Source assignments
 * @returns {Array} Tasks enriched with assignmentId/courseId when matched
 */
const attachAssignmentMetadataToTasks = (tasks, assignments) => {
  if (!Array.isArray(tasks) || !Array.isArray(assignments)) return tasks;

  const assignmentsByNameCourse = new Map();
  const assignmentsByName = new Map();

  assignments.forEach((assignment) => {
    const nameKey = normalizeAssignmentKey(assignment.name || assignment.original_name);
    if (!nameKey) return;

    const courseKey = normalizeAssignmentKey(assignment.course_name || assignment.course_code);
    const nameCourseKey = `${nameKey}__${courseKey}`;

    if (!assignmentsByNameCourse.has(nameCourseKey)) {
      assignmentsByNameCourse.set(nameCourseKey, assignment);
    }

    if (!assignmentsByName.has(nameKey)) {
      assignmentsByName.set(nameKey, []);
    }
    assignmentsByName.get(nameKey).push(assignment);
  });

  return tasks.map((task) => {
    if (task?.type === 'custom' && !task.relatedAssignment) {
      return task;
    }

    const related = task.relatedAssignment || {};
    const nameKey = normalizeAssignmentKey(related.name || task.title);
    if (!nameKey) return task;

    const courseKey = normalizeAssignmentKey(related.course);
    let matchedAssignment = null;

    if (courseKey) {
      matchedAssignment = assignmentsByNameCourse.get(`${nameKey}__${courseKey}`) || null;
    }

    if (!matchedAssignment) {
      const nameMatches = assignmentsByName.get(nameKey) || [];
      if (nameMatches.length === 1) {
        matchedAssignment = nameMatches[0];
      }
    }

    if (!matchedAssignment) return task;

    const assignmentId = matchedAssignment.id ?? matchedAssignment.assignment_id;
    const courseId = matchedAssignment.course_id ?? matchedAssignment.courseId ?? matchedAssignment.course?.id;

    const updatedRelatedAssignment = {
      name: related.name || matchedAssignment.name,
      course: related.course || matchedAssignment.course_name || matchedAssignment.course_code || matchedAssignment.course,
      dueDate: related.dueDate || matchedAssignment.due_at,
      assignmentId: related.assignmentId || related.id || assignmentId,
      courseId: related.courseId || courseId,
      htmlUrl: related.htmlUrl || matchedAssignment.html_url
    };

    return {
      ...task,
      relatedAssignment: updatedRelatedAssignment
    };
  });
};

module.exports = {
  hasPositiveGradeData,
  hasZeroGradeData,
  isAssignmentSubmitted,
  shouldCountAsSubmitted,
  findSubmittedAssignments,
  findUnsubmittedAssignments,
  getAssignmentStatusForPlanning,
  getAssignmentDueDate,
  filterPlannableAssignments,
  attachAssignmentMetadataToTasks
};
