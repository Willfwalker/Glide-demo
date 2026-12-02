/**
 * Discussion utility functions for Canvas Discussion Posts
 * Handles detection and routing logic for discussion assignments
 */

/**
 * Determines if an assignment is actually a discussion post
 * Based on Canvas API assignment response structure
 * 
 * @param {Object} assignment - Assignment object from Canvas API
 * @returns {boolean} - True if assignment is a discussion post
 */
export function isDiscussionAssignment(assignment) {
  if (!assignment) {
    return false;
  }

  // Primary detection: Check if assignment has discussion_topic field
  // This is the most reliable indicator from Canvas API
  if (assignment.discussion_topic !== null && assignment.discussion_topic !== undefined) {
    return true;
  }

  // Secondary detection: Check submission types for discussion_topic
  // Canvas assignments linked to discussions have 'discussion_topic' in submission_types
  if (assignment.submission_types && Array.isArray(assignment.submission_types)) {
    return assignment.submission_types.includes('discussion_topic');
  }

  // Fallback: Check if assignment name or description suggests it's a discussion
  // This is less reliable but can catch edge cases
  const nameIndicators = ['discussion', 'forum', 'debate', 'conversation'];
  const assignmentName = (assignment.name || '').toLowerCase();
  const hasDiscussionIndicator = nameIndicators.some(indicator => 
    assignmentName.includes(indicator)
  );

  return hasDiscussionIndicator;
}

/**
 * Gets the discussion topic ID from an assignment
 * 
 * @param {Object} assignment - Assignment object from Canvas API
 * @returns {number|null} - Discussion topic ID or null if not a discussion
 */
export function getDiscussionTopicId(assignment) {
  if (!isDiscussionAssignment(assignment)) {
    return null;
  }

  // If discussion_topic is an object, get its ID
  if (assignment.discussion_topic && typeof assignment.discussion_topic === 'object') {
    return assignment.discussion_topic.id || null;
  }

  // If discussion_topic is just an ID number
  if (typeof assignment.discussion_topic === 'number') {
    return assignment.discussion_topic;
  }

  // For assignments with discussion_topic submission type, use assignment ID
  // Canvas often uses the assignment ID as the topic ID for graded discussions
  if (assignment.submission_types && assignment.submission_types.includes('discussion_topic')) {
    return assignment.id;
  }

  return null;
}

/**
 * Generates the discussion page route for an assignment
 * 
 * @param {number} courseId - Course ID
 * @param {Object} assignment - Assignment object from Canvas API
 * @returns {string|null} - Discussion page route or null if not a discussion
 */
export function getDiscussionRoute(courseId, assignment) {
  if (!isDiscussionAssignment(assignment)) {
    return null;
  }

  const topicId = getDiscussionTopicId(assignment);
  if (!topicId) {
    return null;
  }

  return `/courses/${courseId}/discussions/${topicId}`;
}

/**
 * Logs discussion detection for debugging purposes
 * 
 * @param {Object} assignment - Assignment object from Canvas API
 * @param {string} context - Context where detection is happening
 */
export function logDiscussionDetection(assignment, context = 'unknown') {
  if (!assignment) return;

  const isDiscussion = isDiscussionAssignment(assignment);
  const topicId = getDiscussionTopicId(assignment);
}
