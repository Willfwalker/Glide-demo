const firebaseService = require('../services/firebase');
const practiceQuizService = require('../services/practiceQuizService');
const documentSelectionService = require('../services/documentSelectionService');
const documentReaderService = require('../services/documentReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { getCurrentSemesterCourses } = require('../../expressjs-backend/utils/semesterFilters');
const { normalizeTermName } = require('../utils/textNormalization');
const { AI_TOOL_NAMES } = require('../utils/constants');

// Removed hardcoded semester filtering - now using proper semester filtering utility

const practiceQuizController = {
  /**
   * Get available courses grouped by semester for practice quiz generation
   * Uses unified document selection service
   */
  getAvailableDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available documents for practice quiz generation, user:', uid);

      const result = await documentSelectionService.getAvailableDocuments(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available documents for practice quiz generation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents for practice quiz generation',
        details: error.message
      });
    }
  },

  /**
   * Get available documents for practice quiz generation (legacy method)
   * @deprecated This method is deprecated and will be removed in a future version.
   * Use the documentSelectionService instead.
   */
  getAvailableDocumentsLegacy: async (req, res) => {
    try {
      const { uid } = req.user;

      // DEPRECATION WARNING
      console.warn('⚠️  DEPRECATION WARNING: getAvailableDocumentsLegacy is deprecated and will be removed in v2.0');
      console.warn('⚠️  Please update to use the new document selection endpoints');
      console.warn(`⚠️  Called by user: ${uid} at ${new Date().toISOString()}`);

      console.log('Getting available documents for practice quiz generation:', { uid });

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);
      
      if (!courses || courses.length === 0) {
        return res.json({
          success: true,
          courses: []
        });
      }

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Get documents for each course
      const coursesWithDocuments = [];

      for (const course of currentSemesterCourses) {
        try {
          // Get Google Docs created for this course (all note types)
          const noteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'note');
          const lectureNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'lecture_notes');
          const guidedNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'guided_notes');
          const mathNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'math_notes');

          // Get materials from Canvas via Express backend
          const materials = await this.getCourseMaterials(uid, course.id);

          // Format materials
          const formattedMaterials = materials.map(material => ({
            id: material.id.toString(),
            name: material.name || material.filename || 'Untitled Material',
            type: 'material',
            courseId: course.id.toString(),
            courseName: course.name,
            content: material.name || 'Material content',
            createdDate: material.created_at,
            size: material.size,
            contentType: material.content_type,
            url: material.url,
            filename: material.filename,
            mimeClass: material.mime_class,
            folderId: material.folder_id,
            locked: material.locked,
            hidden: material.hidden,
            thumbnailUrl: material.thumbnail_url
          }));

          // Format note documents
          const formattedNotes = noteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Note',
            type: 'note',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format lecture notes documents
          const formattedLectureNotes = lectureNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Lecture Notes',
            type: 'lecture_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format guided notes documents
          const formattedGuidedNotes = guidedNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Guided Notes',
            type: 'guided_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format math notes documents
          const formattedMathNotes = mathNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Math Notes',
            type: 'math_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Filter documents that have content
          const validMaterials = formattedMaterials.filter(material =>
            material.name && material.name.trim().length > 0
          );

          const validNotes = formattedNotes.filter(note =>
            note.content && note.content.trim().length > 0
          );

          const validLectureNotes = formattedLectureNotes.filter(lectureNote =>
            lectureNote.content && lectureNote.content.trim().length > 0
          );

          const validGuidedNotes = formattedGuidedNotes.filter(guidedNote =>
            guidedNote.content && guidedNote.content.trim().length > 0
          );

          const validMathNotes = formattedMathNotes.filter(mathNote =>
            mathNote.content && mathNote.content.trim().length > 0
          );

          const allValidNotes = [...validNotes, ...validLectureNotes, ...validGuidedNotes, ...validMathNotes];

          if (validMaterials.length > 0 || allValidNotes.length > 0) {
            coursesWithDocuments.push({
              id: course.id,
              name: course.name,
              code: course.course_code,
              term: course.term || 'Current',
              isCurrent: course.isCurrent || false,
              materials: validMaterials,
              notes: allValidNotes, // Combine all note types
              totalDocuments: validMaterials.length + allValidNotes.length
            });
          }
        } catch (error) {
          console.error(`Error getting documents for course ${course.id}:`, error);
          // Continue with other courses
        }
      }

      console.log(`Found ${coursesWithDocuments.length} courses with documents for practice quiz generation`);

      res.json({
        success: true,
        courses: coursesWithDocuments
      });
    } catch (error) {
      console.error('Error getting available documents for practice quiz:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get available documents: ${error.message}`
      });
    }
  },

  /**
   * Get available courses (without documents) for practice quiz generation
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for practice quiz generation, user:', uid);

      const result = await documentSelectionService.getAvailableCourses(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available courses for practice quiz generation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses for practice quiz generation',
        details: error.message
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

      console.log(`Getting documents for course ${courseId}, user: ${uid}`);

      const result = await documentSelectionService.getCourseDocuments(uid, courseId);

      // Transform the result to match the expected format for practice quiz
      res.json({
        success: result.success,
        documents: result.course.documents,
        totalDocuments: result.course.totalDocuments
      });
    } catch (error) {
      console.error(`Error getting documents for course ${courseId}:`, error);
      res.status(500).json({
        success: false,
        error: `Failed to get course documents: ${error.message}`
      });
    }
  },

  /**
   * Generate practice quiz from selected documents using Gemini AI
   */
  generatePracticeQuiz: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { documentIds, quizType, questionCount, difficulty, promptOnly, additionalContext, inlineDocuments } = req.body;

      const hasInlineDocs = Array.isArray(inlineDocuments) && inlineDocuments.length > 0;
      const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

      console.log('Generating practice quiz:', {
        uid,
        documentIds,
        quizType,
        questionCount,
        difficulty,
        promptOnly,
        hasAdditionalContext: !!additionalContext,
        documentCount: documentIds?.length,
        inlineDocumentCount: inlineDocuments?.length || 0
      });

      if (!promptOnly && !hasDocumentIds && !hasInlineDocs) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      if (!quizType) {
        return res.status(400).json({
          success: false,
          error: 'Quiz type is required'
        });
      }

      let documentContents;

      if (promptOnly) {
        // Prompt-only mode: use the user's prompt as content
        console.log(`🔍 [PracticeQuizController] Prompt-only mode — using user prompt as content`);
        documentContents = [{
          id: 'prompt',
          name: 'User Prompt',
          content: additionalContext || 'Generate a practice quiz on general topics.',
          type: 'prompt'
        }];
      } else {
        documentContents = [];

        // Read Google Drive documents if any regular document IDs provided
        if (hasDocumentIds) {
          const authToken = req.headers.authorization?.split(' ')[1];

          if (!authToken) {
            return res.status(401).json({
              success: false,
              error: 'Authentication token is required to fetch document content'
            });
          }

          console.log(`🔍 [PracticeQuizController] Reading documents using centralized service`);
          console.log(`🔍 [PracticeQuizController] Document IDs: ${JSON.stringify(documentIds)}`);

          try {
            documentContents = await documentReaderService.readDocuments(uid, documentIds, authToken);
          } catch (error) {
            console.error('🔍 [PracticeQuizController] Error reading documents:', error.message);
            return res.status(400).json({
              success: false,
              error: error.message
            });
          }
        }

        // Merge in any inline documents (e.g. from OCR scan)
        if (hasInlineDocs) {
          console.log(`🔍 [PracticeQuizController] Adding ${inlineDocuments.length} inline document(s)`);
          documentContents = [...documentContents, ...inlineDocuments];
        }
      }

      // Generate practice quiz using Gemini
      const practiceQuiz = await practiceQuizService.generatePracticeQuiz(
        documentContents,
        quizType,
        questionCount || 10,
        difficulty || 'medium',
        promptOnly ? null : additionalContext
      );

      console.log(`Generated practice quiz with ${practiceQuiz.questions.length} questions`);

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.PRACTICE_QUIZ,
        {
          success: true,
          duration,
          metadata: {
            questionCount: practiceQuiz.questions.length,
            quizType,
            difficulty,
            documentCount: documentIds.length
          }
        }
      ).catch(err => console.error('[PracticeQuizController] Analytics tracking error:', err));

      res.json({
        success: true,
        practiceQuiz
      });
    } catch (error) {
      console.error('Error generating practice quiz:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.PRACTICE_QUIZ,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[PracticeQuizController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate practice quiz: ${error.message}`
      });
    }
  },

  /**
   * Save practice quiz to Firebase
   */
  savePracticeQuiz: async (req, res) => {
    try {
      const { uid } = req.user;
      const { practiceQuiz } = req.body;

      console.log('Saving practice quiz:', {
        uid,
        hasPracticeQuiz: !!practiceQuiz
      });

      if (!practiceQuiz) {
        return res.status(400).json({
          success: false,
          error: 'Practice quiz is required'
        });
      }

      // Save practice quiz to Firebase
      const result = await firebaseService.savePracticeQuiz(uid, practiceQuiz);

      console.log('Practice quiz saved successfully:', result);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error saving practice quiz:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save practice quiz: ${error.message}`
      });
    }
  },

  /**
   * Grade individual question
   */
  gradeQuestion: async (req, res) => {
    try {
      const { uid } = req.user;
      const { question, userAnswer } = req.body;

      console.log('Grading individual question:', {
        uid,
        questionId: question?.id,
        questionType: question?.type,
        hasUserAnswer: !!userAnswer
      });

      if (!question) {
        return res.status(400).json({
          success: false,
          error: 'Question is required'
        });
      }

      if (userAnswer === undefined || userAnswer === null) {
        return res.status(400).json({
          success: false,
          error: 'User answer is required'
        });
      }

      // Grade the question using the practice quiz service
      const isCorrect = await practiceQuizService.isAnswerCorrect(question, userAnswer);

      console.log('Question graded successfully:', { isCorrect });

      res.json({
        success: true,
        isCorrect,
        questionId: question.id
      });
    } catch (error) {
      console.error('Error grading question:', error);
      res.status(500).json({
        success: false,
        error: `Failed to grade question: ${error.message}`
      });
    }
  },

  /**
   * Generate feedback for practice quiz answers
   */
  generateQuizFeedback: async (req, res) => {
    try {
      const { uid } = req.user;
      const { practiceQuiz, userAnswers, preGradedResults } = req.body;

      console.log('Generating quiz feedback:', {
        uid,
        quizId: practiceQuiz?.id,
        questionCount: practiceQuiz?.questions?.length,
        answeredCount: Object.keys(userAnswers || {}).length,
        preGradedCount: preGradedResults ? Object.keys(preGradedResults).length : 0
      });

      if (!practiceQuiz) {
        return res.status(400).json({
          success: false,
          error: 'Practice quiz is required'
        });
      }

      if (!userAnswers) {
        return res.status(400).json({
          success: false,
          error: 'User answers are required'
        });
      }

      // Generate feedback using Gemini (with optional pre-graded results)
      const feedback = await practiceQuizService.generateQuizFeedback(practiceQuiz, userAnswers, preGradedResults);

      console.log('Generated feedback successfully');

      res.json({
        success: true,
        feedback
      });
    } catch (error) {
      console.error('Error generating quiz feedback:', error);
      res.status(500).json({
        success: false,
        error: `Failed to generate quiz feedback: ${error.message}`
      });
    }
  },

  /**
   * Get saved practice quizzes
   */
  getSavedPracticeQuizzes: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting saved practice quizzes for user:', uid);

      const practiceQuizzes = await firebaseService.getSavedPracticeQuizzes(uid);

      console.log(`Found ${practiceQuizzes.length} saved practice quizzes`);

      res.json({
        success: true,
        practiceQuizzes
      });
    } catch (error) {
      console.error('Error getting saved practice quizzes:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get saved practice quizzes: ${error.message}`
      });
    }
  },

  /**
   * Helper method to get course materials from Firebase
   */
  async getCourseMaterials(uid, courseId) {
    try {
      console.log(`Getting materials for course ${courseId}, user: ${uid}`);
      const materials = await firebaseService.getClassMaterials(uid, courseId);
      console.log(`Retrieved ${materials.length} materials for course ${courseId}`);
      return materials || [];
    } catch (error) {
      console.error(`Error getting materials for course ${courseId}:`, error);
      return [];
    }
  }
};

module.exports = practiceQuizController;
