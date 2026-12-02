/**
 * Discussion Service
 * Frontend service for Canvas Discussion API integration
 * Following Canvas LMS Discussion API Research documentation
 */

import { getIdToken, getTestModeHeaders } from './api';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

/**
 * Get discussion topics for a course
 * @param {string} courseId - Course ID
 * @param {Object} options - Query options
 * @returns {Promise<Array>} List of discussion topics
 */
export async function getDiscussionTopics(courseId, options = {}) {
  try {
    const {
      include = ['all_dates', 'sections', 'sections_user_count'],
      orderBy = 'recent_activity',
      scope = null,
      filterBy = 'all',
      searchTerm = null
    } = options;

    const params = new URLSearchParams();

    // Add include parameters
    if (include && include.length > 0) {
      include.forEach(item => params.append('include', item));
    }

    // Add other parameters
    if (orderBy) params.append('order_by', orderBy);
    if (scope) params.append('scope', scope);
    if (filterBy && filterBy !== 'all') params.append('filter_by', filterBy);
    if (searchTerm) params.append('search_term', searchTerm);

    const queryString = params.toString();
    const url = `${API_BASE_URL}/courses/${courseId}/discussions/topics${queryString ? `?${queryString}` : ''}`;

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch discussion topics: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch discussion topics');
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching discussion topics:', error);
    throw error;
  }
}

/**
 * Get discussion topic details
 * @param {string} courseId - Course ID
 * @param {string} topicId - Discussion topic ID
 * @param {Object} options - Query options
 * @returns {Promise<Object>} Discussion topic details
 */
export async function getDiscussionDetails(courseId, topicId, options = {}) {
  try {
    const {
      include = ['all_dates', 'sections', 'sections_user_count']
    } = options;

    const params = new URLSearchParams();

    // Add include parameters
    if (include && include.length > 0) {
      include.forEach(item => params.append('include', item));
    }

    const queryString = params.toString();
    const url = `${API_BASE_URL}/courses/${courseId}/discussions/${topicId}${queryString ? `?${queryString}` : ''}`;

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch discussion details: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch discussion details');
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching discussion details:', error);
    throw error;
  }
}

/**
 * Get discussion view (complete threaded structure with replies)
 * @param {string} courseId - Course ID
 * @param {string} topicId - Discussion topic ID
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Complete threaded discussion structure
 */
export async function getDiscussionView(courseId, topicId, options = {}) {
  try {
    const { include_new_entries = '1' } = options;

    const params = new URLSearchParams();
    if (include_new_entries) {
      params.append('include_new_entries', include_new_entries);
    }

    const queryString = params.toString();
    const url = `${API_BASE_URL}/courses/${courseId}/discussions/${topicId}/view${queryString ? `?${queryString}` : ''}`;

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      }
    });

    if (!response.ok) {
      const result = await response.json();

      // Handle specific error codes
      if (response.status === 403 && result.code === 'REQUIRE_INITIAL_POST') {
        const error = new Error(result.error || 'Initial post required before viewing discussion');
        error.code = 'REQUIRE_INITIAL_POST';
        error.requiresInitialPost = result.requiresInitialPost;
        throw error;
      }

      if (response.status === 403 && result.code === 'NOT_IN_GROUP') {
        const error = new Error(result.error || 'You are not assigned to any group for this discussion');
        error.code = 'NOT_IN_GROUP';
        throw error;
      }

      throw new Error(`Failed to fetch discussion view: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch discussion view');
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching discussion view:', error);
    throw error;
  }
}

/**
 * Get discussion entries (top-level posts)
 * @param {string} courseId - Course ID
 * @param {string} topicId - Discussion topic ID
 * @returns {Promise<Array>} List of discussion entries
 */
export async function getDiscussionEntries(courseId, topicId) {
  try {
    const url = `${API_BASE_URL}/courses/${courseId}/discussions/${topicId}/entries`;

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch discussion entries: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch discussion entries');
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching discussion entries:', error);
    throw error;
  }
}

/**
 * Create a new discussion entry (top-level post)
 * @param {string} courseId - Course ID
 * @param {string} topicId - Discussion topic ID
 * @param {string} message - Entry message content
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Created discussion entry
 */
export async function createDiscussionEntry(courseId, topicId, message, options = {}) {
  try {
    const { attachment = null } = options;

    if (!message || !message.trim()) {
      throw new Error('Message is required to create discussion entry');
    }

    const url = `${API_BASE_URL}/courses/${courseId}/discussions/${topicId}/entries`;

    const requestBody = { message };
    if (attachment) {
      requestBody.attachment = attachment;
    }

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`Failed to create discussion entry: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to create discussion entry');
    }

    return result.data;
  } catch (error) {
    console.error('Error creating discussion entry:', error);
    throw error;
  }
}

/**
 * Create a new discussion reply
 * @param {string} courseId - Course ID
 * @param {string} topicId - Discussion topic ID
 * @param {string} entryId - Entry ID to reply to
 * @param {string} message - Reply message content
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Created discussion reply
 */
export async function createDiscussionReply(courseId, topicId, entryId, message, options = {}) {
  try {
    const { attachment = null } = options;

    if (!message || !message.trim()) {
      throw new Error('Message is required to create discussion reply');
    }

    const url = `${API_BASE_URL}/courses/${courseId}/discussions/${topicId}/entries/${entryId}/replies`;

    const requestBody = { message };
    if (attachment) {
      requestBody.attachment = attachment;
    }

    const token = await getIdToken();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...getTestModeHeaders()
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`Failed to create discussion reply: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || 'Failed to create discussion reply');
    }

    return result.data;
  } catch (error) {
    console.error('Error creating discussion reply:', error);
    throw error;
  }
}

/**
 * Helper function to format discussion entry for display
 * @param {Object} entry - Raw discussion entry from Canvas API
 * @param {Object|Array} participants - Canvas participants (can be object or array)
 * @returns {Object} Formatted entry for UI components
 */
export function formatDiscussionEntry(entry, participants = {}) {
  // Look up user name from participants if available
  let userName = 'Unknown User';

  if (entry.user_name) {
    userName = entry.user_name;
  } else if (entry.user?.display_name) {
    userName = entry.user.display_name;
  } else if (entry.user_id) {
    // Handle both object and array formats for participants
    if (Array.isArray(participants)) {
      // Participants is an array - search through it
      const participant = participants.find(p => p.id === entry.user_id);
      if (participant) {
        userName = participant.display_name || participant.name || 'Unknown User';
      }
    } else if (participants[entry.user_id]) {
      // Participants is an object - direct lookup
      userName = participants[entry.user_id].display_name || participants[entry.user_id].name || 'Unknown User';
    }
  }

  return {
    id: Number(entry.id),
    message: entry.message || '',
    user_name: userName,
    created_at: entry.created_at || new Date().toISOString(),
    updated_at: entry.updated_at,
    rating_sum: entry.rating_sum || 0,
    rating_count: entry.rating_count || 0,
    replies: (entry.replies || []).map(reply => formatDiscussionEntry(reply, participants)),
    user_id: Number(entry.user_id || entry.user?.id || 0),
    read_state: entry.read_state || 'unread',
    attachments: entry.attachments || []
  };
}

/**
 * Helper function to format discussion topic for display
 * @param {Object} topic - Raw discussion topic from Canvas API
 * @returns {Object} Formatted topic for UI components
 */
export function formatDiscussionTopic(topic) {
  return {
    id: Number(topic.id),
    title: topic.title || 'Untitled Discussion',
    message: topic.message || '',
    posted_at: topic.posted_at || new Date().toISOString(),
    author: {
      id: Number(topic.author?.id || topic.user_id || 0),
      display_name: topic.author?.display_name || topic.user_name || 'Unknown Author'
    },
    assignment: topic.assignment ? {
      id: Number(topic.assignment.id),
      name: topic.assignment.name,
      due_at: topic.assignment.due_at,
      points_possible: topic.assignment.points_possible
    } : undefined,
    discussion_type: topic.discussion_type || 'threaded',
    published: topic.published,
    locked: topic.locked,
    pinned: topic.pinned,
    require_initial_post: topic.require_initial_post,
    user_can_see_posts: topic.user_can_see_posts,
    permissions: topic.permissions || {},
    group_context: topic.group_context || null
  };
}
