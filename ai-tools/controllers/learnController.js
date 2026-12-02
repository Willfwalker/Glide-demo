const firebaseService = require('../services/firebase');
const learnService = require('../services/learnService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const learnController = {
  /**
   * Generate a lesson for a specific topic
   */
  generateLesson: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { topic, difficulty, learningStyle, documentIds } = req.body;

      console.log('Generating lesson:', {
        uid,
        topic,
        difficulty,
        learningStyle,
        documentCount: documentIds?.length || 0
      });

      if (!topic || !topic.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Topic is required'
        });
      }

      // Get document contents if provided using batch operation
      const documentContents = [];
      if (documentIds && Array.isArray(documentIds) && documentIds.length > 0) {
        try {
          console.log(`Batch fetching ${documentIds.length} documents for lesson generation`);
          const documents = await firebaseService.getMixedDocumentContents(uid, documentIds);

          // Filter documents that have content
          documents.forEach(doc => {
            if (doc && doc.content) {
              documentContents.push({
                id: doc.id,
                name: doc.name || 'Untitled Document',
                content: doc.content,
                type: doc.type || 'document'
              });
            }
          });
        } catch (error) {
          console.error('Failed to batch fetch documents:', error.message);
          // Fallback to individual fetches if batch fails
          for (const docId of documentIds) {
            try {
              const docData = await firebaseService.getDocumentById(uid, docId);
              if (docData && docData.content) {
                documentContents.push({
                  id: docId,
                  name: docData.name || 'Untitled Document',
                  content: docData.content,
                  type: docData.type || 'document'
                });
              }
            } catch (error) {
              console.warn(`Failed to get document ${docId}:`, error.message);
            }
          }
        }
      }

      console.log(`Found ${documentContents.length} documents with content`);

      // Generate lesson using AI
      const lesson = await learnService.generateLesson(
        topic.trim(),
        difficulty || 'beginner',
        learningStyle || 'visual',
        documentContents
      );

      console.log('Generated lesson successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: true,
          duration,
          metadata: {
            topic: topic.trim(),
            difficulty,
            learningStyle,
            documentCount: documentContents.length
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.json({
        success: true,
        lesson
      });
    } catch (error) {
      console.error('Error generating lesson:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate lesson: ${error.message}`
      });
    }
  },

  /**
   * Answer a question about a topic or lesson
   */
  answerQuestion: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { question, lessonContext, documentIds } = req.body;

      console.log('Answering question:', {
        uid,
        questionLength: question?.length || 0,
        hasLessonContext: !!lessonContext,
        documentCount: documentIds?.length || 0
      });

      if (!question || !question.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Question is required'
        });
      }

      // Get document contents if provided using batch operation
      const documentContents = [];
      if (documentIds && Array.isArray(documentIds) && documentIds.length > 0) {
        try {
          console.log(`Batch fetching ${documentIds.length} documents for question answering`);
          const documents = await firebaseService.getMixedDocumentContents(uid, documentIds);

          // Filter documents that have content
          documents.forEach(doc => {
            if (doc && doc.content) {
              documentContents.push({
                id: doc.id,
                name: doc.name || 'Untitled Document',
                content: doc.content,
                type: doc.type || 'document'
              });
            }
          });
        } catch (error) {
          console.error('Failed to batch fetch documents:', error.message);
          // Fallback to individual fetches if batch fails
          for (const docId of documentIds) {
            try {
              const docData = await firebaseService.getDocumentById(uid, docId);
              if (docData && docData.content) {
                documentContents.push({
                  id: docId,
                  name: docData.name || 'Untitled Document',
                  content: docData.content,
                  type: docData.type || 'document'
                });
              }
            } catch (error) {
              console.warn(`Failed to get document ${docId}:`, error.message);
            }
          }
        }
      }

      console.log(`Found ${documentContents.length} documents with content`);

      // Answer question using AI
      const answer = await learnService.answerQuestion(
        question.trim(),
        lessonContext,
        documentContents
      );

      console.log('Generated answer successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: true,
          duration,
          metadata: {
            actionType: 'question_answer',
            hasLessonContext: !!lessonContext,
            documentCount: documentContents.length
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.json({
        success: true,
        answer
      });
    } catch (error) {
      console.error('Error answering question:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            actionType: 'question_answer',
            error: error.message
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to answer question: ${error.message}`
      });
    }
  },

  /**
   * Generate a personalized learning path
   */
  generateLearningPath: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { topic, currentLevel, goalLevel, timeAvailable } = req.body;

      console.log('Generating learning path:', {
        uid,
        topic,
        currentLevel,
        goalLevel,
        timeAvailable
      });

      if (!topic || !topic.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Topic is required'
        });
      }

      // Generate learning path using AI
      const learningPath = await learnService.generateLearningPath(
        topic.trim(),
        currentLevel || 'beginner',
        goalLevel || 'intermediate',
        parseInt(timeAvailable) || 10
      );

      console.log('Generated learning path successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: true,
          duration,
          metadata: {
            actionType: 'learning_path',
            topic: topic.trim(),
            currentLevel,
            goalLevel,
            timeAvailable
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.json({
        success: true,
        learningPath
      });
    } catch (error) {
      console.error('Error generating learning path:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LEARN,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            actionType: 'learning_path',
            error: error.message
          }
        }
      ).catch(err => console.error('[LearnController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate learning path: ${error.message}`
      });
    }
  },

  /**
   * Save a lesson to Firebase
   */
  saveLesson: async (req, res) => {
    try {
      const { uid } = req.user;
      const { lesson } = req.body;

      console.log('Saving lesson:', {
        uid,
        lessonId: lesson?.id,
        topic: lesson?.topic
      });

      if (!lesson) {
        return res.status(400).json({
          success: false,
          error: 'Lesson is required'
        });
      }

      // Save lesson to Firebase
      const result = await firebaseService.saveLesson(uid, lesson);

      console.log('Lesson saved successfully:', result);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error saving lesson:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save lesson: ${error.message}`
      });
    }
  },

  /**
   * Get saved lessons
   */
  getSavedLessons: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting saved lessons for user:', uid);

      // Get saved lessons from Firebase
      const lessons = await firebaseService.getSavedLessons(uid);

      console.log(`Found ${lessons.length} saved lessons`);

      res.json({
        success: true,
        lessons
      });
    } catch (error) {
      console.error('Error getting saved lessons:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get saved lessons: ${error.message}`
      });
    }
  },

  /**
   * Save a learning path to Firebase
   */
  saveLearningPath: async (req, res) => {
    try {
      const { uid } = req.user;
      const { learningPath } = req.body;

      console.log('Saving learning path:', {
        uid,
        pathId: learningPath?.id,
        topic: learningPath?.topic
      });

      if (!learningPath) {
        return res.status(400).json({
          success: false,
          error: 'Learning path is required'
        });
      }

      // Save learning path to Firebase
      const result = await firebaseService.saveLearningPath(uid, learningPath);

      console.log('Learning path saved successfully:', result);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error saving learning path:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save learning path: ${error.message}`
      });
    }
  },

  /**
   * Get saved learning paths
   */
  getSavedLearningPaths: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting saved learning paths for user:', uid);

      // Get saved learning paths from Firebase
      const learningPaths = await firebaseService.getSavedLearningPaths(uid);

      console.log(`Found ${learningPaths.length} saved learning paths`);

      res.json({
        success: true,
        learningPaths
      });
    } catch (error) {
      console.error('Error getting saved learning paths:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get saved learning paths: ${error.message}`
      });
    }
  },

  /**
   * Update lesson progress
   */
  updateLessonProgress: async (req, res) => {
    try {
      const { uid } = req.user;
      const { progress } = req.body;
      const { lessonId } = req.params;

      console.log('Updating lesson progress:', {
        uid,
        lessonId,
        progress
      });

      if (!lessonId || progress === undefined) {
        return res.status(400).json({
          success: false,
          error: 'Lesson ID and progress are required'
        });
      }

      // Update lesson progress in Firebase
      const result = await firebaseService.updateLessonProgress(uid, lessonId, progress);

      console.log('Lesson progress updated successfully');

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error updating lesson progress:', error);
      res.status(500).json({
        success: false,
        error: `Failed to update lesson progress: ${error.message}`
      });
    }
  }
};

module.exports = learnController;
