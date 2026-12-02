/**
 * Canvas GraphQL API Utility
 *
 * Uses Canvas's GraphQL API for selective field fetching to reduce payload sizes.
 * The REST API returns full objects (~5KB per assignment with HTML descriptions),
 * while GraphQL lets us fetch only needed fields (~0.5KB per assignment).
 */

const fetch = require('node-fetch');

/**
 * Execute a GraphQL query against Canvas API
 * @param {string} query - GraphQL query string
 * @param {Object} variables - Query variables
 * @param {Object} credentials - Canvas API credentials
 * @returns {Promise<Object>} GraphQL response data
 */
async function executeGraphQL(query, variables, credentials) {
  // Handle both credential formats (canvasUrl/canvasApiKey and canvas_url/api_key)
  const canvasUrl = credentials.canvasUrl || credentials.canvas_url;
  const canvasApiKey = credentials.canvasApiKey || credentials.api_key || credentials.canvas_api_key;

  if (!canvasUrl || !canvasApiKey) {
    throw new Error(`[GraphQL] Missing credentials: canvasUrl=${!!canvasUrl}, canvasApiKey=${!!canvasApiKey}`);
  }

  const graphqlUrl = `${canvasUrl}/api/graphql`;

  const response = await fetch(graphqlUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${canvasApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Canvas GraphQL error: ${response.status} - ${errorText.substring(0, 200)}`);
  }

  const result = await response.json();

  if (result.errors) {
    throw new Error(`GraphQL errors: ${result.errors.map(e => e.message).join(', ')}`);
  }

  return result.data;
}

/**
 * Fetch assignments for dashboard using GraphQL (lightweight - no description)
 * Fetches only fields needed for dashboard display, reducing payload by ~90%
 *
 * @param {string} courseId - Canvas course ID
 * @param {Object} options - Query options
 * @param {Object} credentials - Canvas API credentials
 * @returns {Promise<Array>} Lightweight assignment objects
 */
async function getAssignmentsLightweight(courseId, options = {}, credentials) {
  const { first = 100 } = options;

  const query = `
    query GetAssignmentsLightweight($courseId: ID!, $first: Int!) {
      course(id: $courseId) {
        _id
        name
        courseCode
        assignmentsConnection(first: $first) {
          nodes {
            _id
            name
            dueAt
            pointsPossible
            htmlUrl
            submissionTypes
            state
            published
          }
        }
      }
    }
  `;

  const variables = {
    courseId: courseId.toString(),
    first
  };

  const data = await executeGraphQL(query, variables, credentials);

  if (!data?.course?.assignmentsConnection?.nodes) {
    return [];
  }

  const course = data.course;
  const assignments = data.course.assignmentsConnection.nodes;

  // Transform GraphQL response to match REST API format
  return assignments.map(assignment => ({
    id: parseInt(assignment._id),
    name: assignment.name,
    due_at: assignment.dueAt,
    points_possible: assignment.pointsPossible,
    html_url: assignment.htmlUrl,
    submission_types: assignment.submissionTypes,
    workflow_state: assignment.state,
    published: assignment.published,
    // Add course info
    course_id: parseInt(course._id),
    course_name: course.name,
    course_code: course.courseCode,
    // No submission data from GraphQL
    submission: null,
    // Explicitly NOT including description - that's the whole point!
    _source: 'graphql_lightweight'
  }));
}

/**
 * Fetch assignments for multiple courses in parallel using GraphQL
 *
 * @param {Array} courses - Array of course objects with id, name, course_code
 * @param {Object} options - Query options (dueAfter, dueBefore, first)
 * @param {Object} credentials - Canvas API credentials
 * @param {number} maxConcurrency - Max parallel requests (default: 10)
 * @returns {Promise<Array>} All assignments from all courses
 */
async function getAssignmentsForCoursesLightweight(courses, options = {}, credentials, maxConcurrency = 10) {
  const { dueAfter, dueBefore } = options;
  const allAssignments = [];

  // Process courses in batches for controlled concurrency
  for (let i = 0; i < courses.length; i += maxConcurrency) {
    const batch = courses.slice(i, i + maxConcurrency);

    const batchPromises = batch.map(async (course) => {
      try {
        const assignments = await getAssignmentsLightweight(course.id, options, credentials);
        return assignments;
      } catch (error) {
        return [];
      }
    });

    const batchResults = await Promise.all(batchPromises);
    batchResults.forEach(assignments => {
      allAssignments.push(...assignments);
    });
  }

  // Filter by date range (since Canvas GraphQL may not support date filtering)
  let filteredAssignments = allAssignments;
  if (dueAfter || dueBefore) {
    const afterDate = dueAfter ? new Date(dueAfter) : null;
    const beforeDate = dueBefore ? new Date(dueBefore) : null;

    filteredAssignments = allAssignments.filter(a => {
      if (!a.due_at) return true; // Include undated assignments
      const dueDate = new Date(a.due_at);
      if (afterDate && dueDate < afterDate) return false;
      if (beforeDate && dueDate > beforeDate) return false;
      return true;
    });
  }

  // Sort by due date
  filteredAssignments.sort((a, b) => {
    if (!a.due_at) return 1;
    if (!b.due_at) return -1;
    return new Date(a.due_at) - new Date(b.due_at);
  });

  return filteredAssignments;
}

module.exports = {
  executeGraphQL,
  getAssignmentsLightweight,
  getAssignmentsForCoursesLightweight
};
