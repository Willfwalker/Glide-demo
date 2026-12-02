const express = require('express');
const router = express.Router();
const canvasService = require('../services/canvasService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const authMiddleware = require('../middleware/auth');

/**
 * Discussion Routes
 * Following Canvas LMS Discussion API Research documentation
 * All routes map one-to-one with verified Canvas API endpoints
 * Group discussion support: middleware resolves group context transparently
 */

/**
 * Middleware to resolve group discussion context
 * For group discussions, detects the user's group and child topic ID
 * Attaches req.groupContext and req.discussionTopic for downstream handlers
 */
async function resolveGroupMiddleware(req, res, next) {
  try {
    const { courseId, topicId } = req.params;
    if (!topicId) return next();

    const credentials = await getCanvasCredentialsFromRequest(req);
    const topic = await canvasService.getDiscussionDetails(courseId, topicId, { ...credentials });

    req.discussionTopic = topic;
    req.groupContext = null;

    if (topic.group_category_id) {
      const groupContext = await canvasService.resolveGroupDiscussion(topic, credentials);

      if (groupContext?.error === 'NOT_IN_GROUP') {
        // Instructor/TA fallback: they can use course-level endpoints
        req.groupContext = null;
        req.isGroupDiscussion = true;
        req.notInGroup = true;
      } else if (groupContext) {
        req.groupContext = groupContext;
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * GET /courses/:courseId/discussions/topics
 * Maps to: Canvas GET /api/v1/courses/:course_id/discussion_topics
 * Get list of discussion topics for a course
 * NOTE: No group middleware needed - this is a course-level listing
 */
router.get('/courses/:courseId/discussions/topics', authMiddleware, async (req, res) => {
  try {
    const { courseId } = req.params;
    const { uid } = req.user;
    const {
      include,
      order_by,
      scope,
      filter_by,
      search_term
    } = req.query;

    // Get user's Canvas credentials
    let credentials;
    try {
      credentials = await getCanvasCredentialsFromRequest(req);
    } catch (credError) {
      return res.status(401).json({
        success: false,
        error: 'Canvas credentials not found. Please set up your Canvas credentials.'
      });
    }

    const options = {
      ...credentials
    };

    // Add query parameters if provided
    if (include) {
      options.include = Array.isArray(include) ? include : [include];
    }
    if (order_by) options.orderBy = order_by;
    if (scope) options.scope = scope;
    if (filter_by) options.filterBy = filter_by;
    if (search_term) options.searchTerm = search_term;

    const topics = await canvasService.getDiscussionTopics(courseId, options);

    res.json({
      success: true,
      data: topics
    });
  } catch (error) {
    console.error('Error fetching discussion topics:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /courses/:courseId/discussions/:topicId
 * Maps to: Canvas GET /api/v1/courses/:course_id/discussion_topics/:topic_id
 * Get discussion topic details (middleware already fetched the topic)
 */
router.get('/courses/:courseId/discussions/:topicId', authMiddleware, resolveGroupMiddleware, async (req, res) => {
  try {
    // Middleware already fetched the topic - reuse it
    res.json({
      success: true,
      data: {
        ...req.discussionTopic,
        group_context: req.groupContext || null
      }
    });
  } catch (error) {
    console.error('Error fetching discussion details:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /courses/:courseId/discussions/:topicId/entries
 * Maps to: Canvas GET /api/v1/courses/:course_id/discussion_topics/:topic_id/entries
 * Get discussion entries (top-level posts)
 */
router.get('/courses/:courseId/discussions/:topicId/entries', authMiddleware, resolveGroupMiddleware, async (req, res) => {
  try {
    const { courseId, topicId } = req.params;

    let credentials;
    try {
      credentials = await getCanvasCredentialsFromRequest(req);
    } catch (credError) {
      return res.status(401).json({
        success: false,
        error: 'Canvas credentials not found. Please set up your Canvas credentials.'
      });
    }

    const context = req.groupContext
      ? { groupId: req.groupContext.groupId, childTopicId: req.groupContext.childTopicId }
      : null;

    const entries = await canvasService.getDiscussionEntries(courseId, topicId, {
      ...credentials,
      context
    });

    res.json({
      success: true,
      data: {
        entries,
        group_context: req.groupContext || null
      }
    });
  } catch (error) {
    console.error('Error fetching discussion entries:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /courses/:courseId/discussions/:topicId/entries
 * Maps to: Canvas POST /api/v1/courses/:course_id/discussion_topics/:topic_id/entries
 * Create new discussion entry (top-level post)
 */
router.post('/courses/:courseId/discussions/:topicId/entries', authMiddleware, resolveGroupMiddleware, async (req, res) => {
  try {
    const { courseId, topicId } = req.params;
    const { uid } = req.user;
    const { message, attachment } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Message is required to create discussion entry'
      });
    }

    let credentials;
    try {
      credentials = await getCanvasCredentialsFromRequest(req);
    } catch (credError) {
      return res.status(401).json({
        success: false,
        error: 'Canvas credentials not found. Please set up your Canvas credentials.'
      });
    }

    const context = req.groupContext
      ? { groupId: req.groupContext.groupId, childTopicId: req.groupContext.childTopicId }
      : null;

    const entryData = { message };
    if (attachment) {
      entryData.attachment = attachment;
    }

    const newEntry = await canvasService.createDiscussionEntry(courseId, topicId, entryData, {
      ...credentials,
      context
    });

    res.status(201).json({
      success: true,
      data: {
        ...newEntry,
        group_context: req.groupContext || null
      }
    });
  } catch (error) {
    console.error('Error creating discussion entry:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /courses/:courseId/discussions/:topicId/view
 * Maps to: Canvas GET /api/v1/courses/:course_id/discussion_topics/:topic_id/view
 * Get complete threaded discussion structure with replies
 */
router.get('/courses/:courseId/discussions/:topicId/view', authMiddleware, resolveGroupMiddleware, async (req, res) => {
  try {
    const { courseId, topicId } = req.params;
    const { uid } = req.user;
    const { include_new_entries = '1' } = req.query;

    let credentials;
    try {
      credentials = await getCanvasCredentialsFromRequest(req);
    } catch (credError) {
      return res.status(401).json({
        success: false,
        error: 'Canvas credentials not found. Please set up your Canvas credentials.'
      });
    }

    const context = req.groupContext
      ? { groupId: req.groupContext.groupId, childTopicId: req.groupContext.childTopicId }
      : null;

    console.log(`Fetching discussion view for course: ${courseId}, topic: ${topicId}${context ? `, group: ${context.groupId}` : ''}`);

    // Get discussion view via Canvas API
    const discussionView = await canvasService.getDiscussionView(courseId, topicId, {
      ...credentials,
      include_new_entries,
      context
    });

    // Get current user info from Canvas
    let currentUser = null;
    try {
      currentUser = await canvasService.getUserInfo(credentials);
    } catch (userError) {
      console.warn('Could not fetch current user info:', userError.message);
    }

    res.json({
      success: true,
      data: {
        ...discussionView,
        current_user: currentUser ? {
          id: currentUser.id,
          name: currentUser.name,
          display_name: currentUser.short_name || currentUser.name
        } : null,
        group_context: req.groupContext || null
      }
    });

  } catch (error) {
    console.error('Error fetching discussion view:', error);

    // Handle specific Canvas API errors
    if (error.code === 'REQUIRE_INITIAL_POST') {
      return res.status(403).json({
        success: false,
        error: error.message,
        code: 'REQUIRE_INITIAL_POST',
        requiresInitialPost: true
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch discussion view'
    });
  }
});

/**
 * POST /courses/:courseId/discussions/:topicId/entries/:entryId/replies
 * Maps to: Canvas POST /api/v1/courses/:course_id/discussion_topics/:topic_id/entries/:entry_id/replies
 * Create reply to discussion entry
 */
router.post('/courses/:courseId/discussions/:topicId/entries/:entryId/replies', authMiddleware, resolveGroupMiddleware, async (req, res) => {
  try {
    const { courseId, topicId, entryId } = req.params;
    const { uid } = req.user;
    const { message, attachment } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Message is required to create discussion reply'
      });
    }

    let credentials;
    try {
      credentials = await getCanvasCredentialsFromRequest(req);
    } catch (credError) {
      return res.status(401).json({
        success: false,
        error: 'Canvas credentials not found. Please set up your Canvas credentials.'
      });
    }

    const context = req.groupContext
      ? { groupId: req.groupContext.groupId, childTopicId: req.groupContext.childTopicId }
      : null;

    console.log(`Creating discussion reply for course: ${courseId}, topic: ${topicId}, entry: ${entryId}${context ? `, group: ${context.groupId}` : ''}`);

    // Create reply via Canvas API
    const reply = await canvasService.createDiscussionReply(courseId, topicId, entryId, {
      message,
      attachment
    }, {
      ...credentials,
      context
    });

    res.status(201).json({
      success: true,
      data: {
        ...reply,
        group_context: req.groupContext || null
      }
    });

  } catch (error) {
    console.error('Error creating discussion reply:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create discussion reply'
    });
  }
});

module.exports = router;
