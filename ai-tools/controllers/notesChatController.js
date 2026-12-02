const firebaseService = require('../services/firebase');
const notesChatService = require('../services/notesChatService');
const documentReaderService = require('../services/documentReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { getCurrentSemesterCourses } = require('../../expressjs-backend/utils/semesterFilters');
const { AI_TOOL_NAMES } = require('../utils/constants');

const notesChatController = {
  /**
   * Get available courses for notes chat (same as other study tools)
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for notes chat, user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Return courses without documents for initial load
      const coursesData = currentSemesterCourses.map(course => ({
        id: course.id,
        name: course.name,
        code: course.course_code,
        term: course.term,
        isCurrent: course.workflow_state === 'available'
      }));

      // Sort courses: current first, then by term
      coursesData.sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1;
        if (!a.isCurrent && b.isCurrent) return 1;
        return (b.term || '').localeCompare(a.term || '');
      });

      res.json({
        success: true,
        courses: coursesData
      });
    } catch (error) {
      console.error('Error getting available courses for notes chat:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses'
      });
    }
  },

  /**
   * Get documents for a specific course
   */
  getCourseDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;
      console.log('Getting course documents for notes chat, user:', uid, 'course:', courseId);

      // Get Google Docs (notes and assignments) for this course
      const googleDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'note');
      const assignmentDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'assignment');

      // Get assignments from Firebase
      const assignments = await firebaseService.getCourseAssignments(uid, courseId);

      // Format documents
      const notes = googleDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title,
        type: 'note',
        courseId: courseId,
        courseName: doc.courseName || `Course ${courseId}`,
        createdDate: doc.createdAt,
        content: doc.content || ''
      }));

      const assignmentDocuments = assignmentDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title,
        type: 'assignment_doc',
        courseId: courseId,
        courseName: doc.courseName || `Course ${courseId}`,
        createdDate: doc.createdAt,
        content: doc.content || ''
      }));

      // Add Canvas assignments that don't have Google Docs
      const canvasAssignments = assignments
        .filter(assignment => !assignmentDocs.some(doc => doc.assignmentId === assignment.id.toString()))
        .map(assignment => ({
          id: assignment.id.toString(),
          name: assignment.name,
          type: 'assignment_detail',
          courseId: courseId,
          courseName: assignment.course_name || `Course ${courseId}`,
          dueDate: assignment.due_at,
          points: assignment.points_possible,
          description: assignment.description,
          content: assignment.description || ''
        }));

      const documents = {
        notes: notes,
        assignmentDetails: canvasAssignments,
        assignmentDocs: assignmentDocuments
      };

      const totalDocuments = notes.length + canvasAssignments.length + assignmentDocuments.length;

      console.log(`Found ${totalDocuments} documents for course ${courseId}`);

      res.json({
        success: true,
        documents,
        totalDocuments
      });
    } catch (error) {
      console.error('Error getting course documents for notes chat:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get course documents'
      });
    }
  },

  /**
   * Start a new conversation about selected notes
   */
  startConversation: async (req, res) => {
    try {
      const { uid } = req.user;
      const { documentIds, initialMessage, inlineDocuments } = req.body;

      const hasInlineDocs = Array.isArray(inlineDocuments) && inlineDocuments.length > 0;
      const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

      console.log('Starting notes conversation:', {
        uid,
        documentCount: documentIds?.length,
        messageLength: initialMessage?.length,
        inlineDocumentCount: inlineDocuments?.length || 0
      });

      if (!hasDocumentIds && !hasInlineDocs) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      if (!initialMessage || initialMessage.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Initial message is required'
        });
      }

      let documents = [];

      // Read Google Drive documents if any regular document IDs provided
      if (hasDocumentIds) {
        const authToken = req.headers.authorization?.split(' ')[1];

        if (!authToken) {
          return res.status(401).json({
            success: false,
            error: 'Authentication token is required to fetch document content'
          });
        }

        console.log(`🔍 [NotesChatController] Reading documents using centralized service`);
        console.log(`🔍 [NotesChatController] Document IDs: ${JSON.stringify(documentIds)}`);

        try {
          documents = await documentReaderService.readDocuments(uid, documentIds, authToken);
        } catch (error) {
          console.error('🔍 [NotesChatController] Error reading documents:', error.message);
          return res.status(400).json({
            success: false,
            error: error.message
          });
        }
      }

      // Merge in any inline documents (e.g. from OCR scan)
      if (hasInlineDocs) {
        console.log(`🔍 [NotesChatController] Adding ${inlineDocuments.length} inline document(s)`);
        documents = [...documents, ...inlineDocuments];
      }

      // Start conversation with Gemini AI
      const result = await notesChatService.startNotesConversation(documents, initialMessage.trim());

      // Save conversation to Firebase
      const conversationData = {
        id: result.conversationId,
        userId: uid,
        documentIds: documentIds,
        documentsContext: result.documentsContext,
        messages: [
          {
            id: `msg_${Date.now()}_1`,
            role: 'user',
            content: initialMessage.trim(),
            timestamp: new Date().toISOString()
          },
          {
            id: `msg_${Date.now()}_2`,
            role: 'assistant',
            content: result.response,
            timestamp: new Date().toISOString()
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await firebaseService.saveNotesConversation(uid, conversationData);

      res.json({
        success: true,
        conversation: conversationData
      });
    } catch (error) {
      console.error('Error starting notes conversation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to start conversation'
      });
    }
  },

  /**
   * Start a conversation with streaming response
   */
  startConversationStream: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { documentIds, initialMessage, inlineDocuments } = req.body;

      const hasInlineDocs = Array.isArray(inlineDocuments) && inlineDocuments.length > 0;
      const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

      console.log('Starting streaming notes conversation:', {
        uid,
        documentCount: documentIds?.length,
        messageLength: initialMessage?.length,
        inlineDocumentCount: inlineDocuments?.length || 0
      });

      if (!hasDocumentIds && !hasInlineDocs) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      if (!initialMessage || initialMessage.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Initial message is required'
        });
      }

      let documents = [];

      // Read Google Drive documents if any regular document IDs provided
      if (hasDocumentIds) {
        const authToken = req.headers.authorization?.split(' ')[1];

        if (!authToken) {
          return res.status(401).json({
            success: false,
            error: 'Authentication token is required to fetch document content'
          });
        }

        console.log(`🔍 [NotesChatController] Reading documents using centralized service for streaming start`);
        console.log(`🔍 [NotesChatController] Document IDs: ${JSON.stringify(documentIds)}`);

        try {
          documents = await documentReaderService.readDocuments(uid, documentIds, authToken);
        } catch (error) {
          console.error('🔍 [NotesChatController] Error reading documents:', error.message);
          res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
          res.end();
          return;
        }
      }

      // Merge in any inline documents (e.g. from OCR scan)
      if (hasInlineDocs) {
        console.log(`🔍 [NotesChatController] Adding ${inlineDocuments.length} inline document(s)`);
        documents = [...documents, ...inlineDocuments];
      }

      // Set up SSE
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Generate conversation ID
      const conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const userMessageId = `msg_${Date.now()}_1`;
      const assistantMessageId = `msg_${Date.now()}_2`;

      // Send start event
      res.write(`data: ${JSON.stringify({
        type: 'start',
        conversationId,
        messageId: assistantMessageId
      })}\n\n`);

      // Stream AI response
      let fullResponse = '';
      try {
        for await (const chunk of notesChatService.startNotesConversationStream(
          documents,
          initialMessage.trim()
        )) {
          fullResponse += chunk;
          res.write(`data: ${JSON.stringify({
            type: 'chunk',
            content: chunk,
            messageId: assistantMessageId
          })}\n\n`);
        }

        // Save conversation to Firebase
        const conversationData = {
          id: conversationId,
          userId: uid,
          documentIds: documentIds,
          documentsContext: documents.map(doc => ({
            id: doc.id,
            name: doc.name,
            type: doc.type
          })),
          messages: [
            {
              id: userMessageId,
              role: 'user',
              content: initialMessage.trim(),
              timestamp: new Date().toISOString()
            },
            {
              id: assistantMessageId,
              role: 'assistant',
              content: fullResponse,
              timestamp: new Date().toISOString()
            }
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await firebaseService.saveNotesConversation(uid, conversationData);

        // Track successful chat
        const duration = Date.now() - startTime;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.NOTES_CHAT,
          {
            success: true,
            duration,
            metadata: {
              messageLength: initialMessage.length,
              responseLength: fullResponse.length,
              documentCount: documentIds.length
            }
          }
        ).catch(err => console.error('[NotesChatController] Analytics tracking error:', err));

        // Send complete event
        res.write(`data: ${JSON.stringify({
          type: 'complete',
          fullContent: fullResponse,
          messageId: assistantMessageId,
          conversation: conversationData
        })}\n\n`);

        res.end();
      } catch (error) {
        console.error('Error in streaming start conversation:', error);

        // Track failure
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.NOTES_CHAT,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: error.message
            }
          }
        ).catch(err => console.error('[NotesChatController] Analytics tracking error:', err));

        res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
        res.end();
      }
    } catch (error) {
      console.error('Error starting streaming notes conversation:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: 'Failed to start streaming conversation'
        });
      }
    }
  },

  /**
   * Continue an existing conversation
   */
  continueConversation: async (req, res) => {
    try {
      const { uid } = req.user;
      const { conversationId } = req.params;
      const { message } = req.body;

      console.log('Continuing notes conversation:', {
        uid,
        conversationId,
        messageLength: message?.length
      });

      if (!message || message.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Message is required'
        });
      }

      // Get existing conversation from Firebase
      const conversation = await firebaseService.getNotesConversation(uid, conversationId);

      if (!conversation) {
        return res.status(404).json({
          success: false,
          error: 'Conversation not found'
        });
      }

      // Get document contents using centralized service
      const authToken = req.headers.authorization?.split(' ')[1];

      if (!authToken) {
        return res.status(401).json({
          success: false,
          error: 'Authentication token is required to fetch document content'
        });
      }

      console.log(`🔍 [NotesChatController] Reading documents using centralized service for conversation continuation`);
      console.log(`🔍 [NotesChatController] Document IDs: ${JSON.stringify(conversation.documentIds)}`);

      // Read documents using centralized document reader service
      let documents;
      try {
        documents = await documentReaderService.readDocuments(uid, conversation.documentIds, authToken);
      } catch (error) {
        console.error('🔍 [NotesChatController] Error reading documents:', error.message);
        return res.status(400).json({
          success: false,
          error: error.message
        });
      }



      // Continue conversation with Gemini AI
      const result = await notesChatService.continueNotesConversation(
        documents,
        conversation.messages,
        message.trim()
      );

      // Add new messages to conversation
      const newUserMessage = {
        id: `msg_${Date.now()}_${conversation.messages.length + 1}`,
        role: 'user',
        content: message.trim(),
        timestamp: new Date().toISOString()
      };

      const newAssistantMessage = {
        id: `msg_${Date.now()}_${conversation.messages.length + 2}`,
        role: 'assistant',
        content: result.response,
        timestamp: new Date().toISOString()
      };

      conversation.messages.push(newUserMessage, newAssistantMessage);
      conversation.updatedAt = new Date().toISOString();

      // Update conversation in Firebase
      await firebaseService.updateNotesConversation(uid, conversationId, conversation);

      res.json({
        success: true,
        conversation: conversation
      });
    } catch (error) {
      console.error('Error continuing notes conversation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to continue conversation'
      });
    }
  },

  /**
   * Get conversation history
   */
  getConversation: async (req, res) => {
    try {
      const { uid } = req.user;
      const { conversationId } = req.params;

      console.log('Getting notes conversation:', {
        uid,
        conversationId
      });

      const conversation = await firebaseService.getNotesConversation(uid, conversationId);

      if (!conversation) {
        return res.status(404).json({
          success: false,
          error: 'Conversation not found'
        });
      }

      res.json({
        success: true,
        conversation: conversation
      });
    } catch (error) {
      console.error('Error getting notes conversation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get conversation'
      });
    }
  },

  /**
   * Get all conversations for a user
   */
  getUserConversations: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting user notes conversations:', uid);

      const conversations = await firebaseService.getUserNotesConversations(uid);

      res.json({
        success: true,
        conversations: conversations || []
      });
    } catch (error) {
      console.error('Error getting user notes conversations:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get conversations'
      });
    }
  },

  /**
   * Delete a conversation
   */
  deleteConversation: async (req, res) => {
    try {
      const { uid } = req.user;
      const { conversationId } = req.params;

      console.log('Deleting notes conversation:', {
        uid,
        conversationId
      });

      await firebaseService.deleteNotesConversation(uid, conversationId);

      res.json({
        success: true,
        message: 'Conversation deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting notes conversation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete conversation'
      });
    }
  },

  /**
   * Continue a conversation with streaming response
   */
  continueConversationStream: async (req, res) => {
    const startTime = Date.now();

    try {
      const { conversationId } = req.params;
      const { message } = req.body;
      const { uid } = req.user;

      console.log(`🔍 [NotesChatController] Continuing streaming conversation: ${conversationId} for user: ${uid}`);

      if (!message || message.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Message is required'
        });
      }

      // Get conversation from Firebase
      const conversation = await firebaseService.getNotesConversation(uid, conversationId);
      if (!conversation) {
        return res.status(404).json({
          success: false,
          error: 'Conversation not found'
        });
      }

      // Set up Server-Sent Events
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      // Send initial event
      res.write(`data: ${JSON.stringify({ type: 'start', message: 'Starting response...' })}\n\n`);

      try {
        // Get auth token for document reading
        const authToken = req.headers.authorization?.replace('Bearer ', '');
        if (!authToken) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: 'Authentication token required' })}\n\n`);
          res.end();
          return;
        }

        console.log(`🔍 [NotesChatController] Reading documents using centralized service for streaming conversation continuation`);
        console.log(`🔍 [NotesChatController] Document IDs: ${JSON.stringify(conversation.documentIds)}`);

        // Read documents using centralized document reader service
        let documents;
        try {
          documents = await documentReaderService.readDocuments(uid, conversation.documentIds, authToken);
        } catch (error) {
          console.error('🔍 [NotesChatController] Error reading documents:', error.message);
          res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
          res.end();
          return;
        }

        // Add new user message to conversation
        const newUserMessage = {
          id: `msg_${Date.now()}_${conversation.messages.length + 1}`,
          role: 'user',
          content: message.trim(),
          timestamp: new Date().toISOString()
        };

        conversation.messages.push(newUserMessage);

        // Stream AI response
        let fullResponse = '';
        const responseId = `msg_${Date.now()}_${conversation.messages.length + 1}`;

        for await (const chunk of notesChatService.continueNotesConversationStream(
          documents,
          conversation.messages,
          message.trim()
        )) {
          fullResponse += chunk;
          res.write(`data: ${JSON.stringify({
            type: 'chunk',
            content: chunk,
            messageId: responseId
          })}\n\n`);
        }

        // Add complete assistant message to conversation
        const newAssistantMessage = {
          id: responseId,
          role: 'assistant',
          content: fullResponse,
          timestamp: new Date().toISOString()
        };

        conversation.messages.push(newAssistantMessage);
        conversation.updatedAt = new Date().toISOString();

        // Update conversation in Firebase
        await firebaseService.updateNotesConversation(uid, conversationId, conversation);

        // Track successful chat continuation
        const duration = Date.now() - startTime;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.NOTES_CHAT,
          {
            success: true,
            duration,
            metadata: {
              messageLength: message.length,
              responseLength: fullResponse.length,
              conversationType: 'continue'
            }
          }
        ).catch(err => console.error('[NotesChatController] Analytics tracking error:', err));

        // Send completion event
        res.write(`data: ${JSON.stringify({
          type: 'complete',
          messageId: responseId,
          fullContent: fullResponse
        })}\n\n`);
        res.end();

      } catch (error) {
        console.error('Error in streaming conversation:', error);

        // Track failure
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.NOTES_CHAT,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: error.message,
              conversationType: 'continue'
            }
          }
        ).catch(err => console.error('[NotesChatController] Analytics tracking error:', err));

        res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
        res.end();
      }

    } catch (error) {
      console.error('Error setting up streaming conversation:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
};

module.exports = notesChatController;
