const { db } = require('../../config/firebase');

/**
 * Repository for AI tool results
 * Handles storage and retrieval of flashcards, study guides, practice quizzes, etc.
 */
const toolResultsRepository = {
  // ===== FLASHCARDS =====

  /**
   * Save flashcards
   * @param {string} uid - User ID
   * @param {Object} flashcards - Flashcard data
   * @returns {Promise<Object>} Result with flashcardId
   */
  saveFlashcards: async (uid, flashcards) => {
    try {
      const flashcardsRef = db.collection('users').doc(uid).collection('flashcards');
      const docRef = await flashcardsRef.add({
        ...flashcards,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, flashcardId: docRef.id };
    } catch (error) {
      console.error('Error saving flashcards:', error);
      throw error;
    }
  },

  /**
   * Get saved flashcards
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of flashcards
   */
  getSavedFlashcards: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('flashcards')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved flashcards:', error);
      return [];
    }
  },

  /**
   * Get flashcards by class
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Array>} Array of flashcards
   */
  getFlashcardsByClass: async (uid, classId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('flashcards')
        .where('classId', '==', classId)
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting flashcards by class:', error);
      return [];
    }
  },

  /**
   * Update flashcard
   * @param {string} uid - User ID
   * @param {string} flashcardId - Flashcard ID
   * @param {Object} updates - Update data
   * @returns {Promise<Object>} Result of operation
   */
  updateFlashcard: async (uid, flashcardId, updates) => {
    try {
      await db.collection('users').doc(uid).collection('flashcards').doc(flashcardId)
        .update({ ...updates, updatedAt: new Date() });
      return { success: true };
    } catch (error) {
      console.error('Error updating flashcard:', error);
      throw error;
    }
  },

  /**
   * Delete flashcard
   * @param {string} uid - User ID
   * @param {string} flashcardId - Flashcard ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteFlashcard: async (uid, flashcardId) => {
    try {
      await db.collection('users').doc(uid).collection('flashcards').doc(flashcardId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting flashcard:', error);
      throw error;
    }
  },

  // ===== STUDY GUIDES =====

  /**
   * Save study guide
   * @param {string} uid - User ID
   * @param {Object} studyGuide - Study guide data
   * @returns {Promise<Object>} Result with studyGuideId
   */
  saveStudyGuide: async (uid, studyGuide) => {
    try {
      const studyGuidesRef = db.collection('users').doc(uid).collection('study_guides');
      const docRef = await studyGuidesRef.add({
        ...studyGuide,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, studyGuideId: docRef.id };
    } catch (error) {
      console.error('Error saving study guide:', error);
      throw error;
    }
  },

  /**
   * Get saved study guides
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of study guides
   */
  getSavedStudyGuides: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('study_guides')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved study guides:', error);
      return [];
    }
  },

  /**
   * Get study guide by ID
   * @param {string} uid - User ID
   * @param {string} studyGuideId - Study guide ID
   * @returns {Promise<Object|null>} Study guide or null
   */
  getStudyGuideById: async (uid, studyGuideId) => {
    try {
      const doc = await db.collection('users').doc(uid).collection('study_guides').doc(studyGuideId).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (error) {
      console.error('Error getting study guide by ID:', error);
      return null;
    }
  },

  /**
   * Delete study guide
   * @param {string} uid - User ID
   * @param {string} studyGuideId - Study guide ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteStudyGuide: async (uid, studyGuideId) => {
    try {
      await db.collection('users').doc(uid).collection('study_guides').doc(studyGuideId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting study guide:', error);
      throw error;
    }
  },

  // ===== PRACTICE QUIZZES =====

  /**
   * Save practice quiz
   * @param {string} uid - User ID
   * @param {Object} practiceQuiz - Practice quiz data
   * @returns {Promise<Object>} Result with quizId
   */
  savePracticeQuiz: async (uid, practiceQuiz) => {
    try {
      const quizzesRef = db.collection('users').doc(uid).collection('practice_quizzes');
      const docRef = await quizzesRef.add({
        ...practiceQuiz,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, quizId: docRef.id };
    } catch (error) {
      console.error('Error saving practice quiz:', error);
      throw error;
    }
  },

  /**
   * Get saved practice quizzes
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of practice quizzes
   */
  getSavedPracticeQuizzes: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('practice_quizzes')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved practice quizzes:', error);
      return [];
    }
  },

  /**
   * Delete practice quiz
   * @param {string} uid - User ID
   * @param {string} quizId - Quiz ID
   * @returns {Promise<Object>} Result of operation
   */
  deletePracticeQuiz: async (uid, quizId) => {
    try {
      await db.collection('users').doc(uid).collection('practice_quizzes').doc(quizId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting practice quiz:', error);
      throw error;
    }
  },

  // ===== LESSONS =====

  /**
   * Save lesson
   * @param {string} uid - User ID
   * @param {Object} lesson - Lesson data
   * @returns {Promise<Object>} Result with lessonId
   */
  saveLesson: async (uid, lesson) => {
    try {
      const lessonsRef = db.collection('users').doc(uid).collection('lessons');
      const docRef = await lessonsRef.add({
        ...lesson,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, lessonId: docRef.id };
    } catch (error) {
      console.error('Error saving lesson:', error);
      throw error;
    }
  },

  /**
   * Get saved lessons
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of lessons
   */
  getSavedLessons: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('lessons')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved lessons:', error);
      return [];
    }
  },

  /**
   * Update lesson progress
   * @param {string} uid - User ID
   * @param {string} lessonId - Lesson ID
   * @param {Object} progress - Progress data
   * @returns {Promise<Object>} Result of operation
   */
  updateLessonProgress: async (uid, lessonId, progress) => {
    try {
      await db.collection('users').doc(uid).collection('lessons').doc(lessonId)
        .update({ progress, updatedAt: new Date() });
      return { success: true };
    } catch (error) {
      console.error('Error updating lesson progress:', error);
      throw error;
    }
  },

  // ===== TIMELINES =====

  /**
   * Save timeline
   * @param {string} uid - User ID
   * @param {Object} timeline - Timeline data
   * @returns {Promise<Object>} Result with timelineId
   */
  saveTimeline: async (uid, timeline) => {
    try {
      const timelinesRef = db.collection('users').doc(uid).collection('timelines');
      const docRef = await timelinesRef.add({
        ...timeline,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, timelineId: docRef.id };
    } catch (error) {
      console.error('Error saving timeline:', error);
      throw error;
    }
  },

  /**
   * Get saved timelines
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of timelines
   */
  getSavedTimelines: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('timelines')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved timelines:', error);
      return [];
    }
  },

  /**
   * Delete timeline
   * @param {string} uid - User ID
   * @param {string} timelineId - Timeline ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteTimeline: async (uid, timelineId) => {
    try {
      await db.collection('users').doc(uid).collection('timelines').doc(timelineId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting timeline:', error);
      throw error;
    }
  },

  // ===== OTHER TOOLS =====

  /**
   * Save bibliography
   * @param {string} uid - User ID
   * @param {Object} bibliography - Bibliography data
   * @returns {Promise<Object>} Result with bibliographyId
   */
  saveBibliography: async (uid, bibliography) => {
    try {
      const bibliographiesRef = db.collection('users').doc(uid).collection('bibliographies');
      const docRef = await bibliographiesRef.add({
        ...bibliography,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, bibliographyId: docRef.id };
    } catch (error) {
      console.error('Error saving bibliography:', error);
      throw error;
    }
  },

  /**
   * Get saved bibliographies
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of bibliographies
   */
  getSavedBibliographies: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('bibliographies')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved bibliographies:', error);
      return [];
    }
  },

  /**
   * Save learning path
   * @param {string} uid - User ID
   * @param {Object} learningPath - Learning path data
   * @returns {Promise<Object>} Result with pathId
   */
  saveLearningPath: async (uid, learningPath) => {
    try {
      const pathsRef = db.collection('users').doc(uid).collection('learning_paths');
      const docRef = await pathsRef.add({
        ...learningPath,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, pathId: docRef.id };
    } catch (error) {
      console.error('Error saving learning path:', error);
      throw error;
    }
  },

  /**
   * Get saved learning paths
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of learning paths
   */
  getSavedLearningPaths: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('learning_paths')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting saved learning paths:', error);
      return [];
    }
  },

  // ===== NOTES CONVERSATIONS =====

  /**
   * Save notes conversation
   * @param {string} uid - User ID
   * @param {Object} conversation - Conversation data
   * @returns {Promise<Object>} Result with conversationId
   */
  saveNotesConversation: async (uid, conversation) => {
    try {
      const conversationsRef = db.collection('users').doc(uid).collection('notes_conversations');
      const docRef = await conversationsRef.add({
        ...conversation,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, conversationId: docRef.id };
    } catch (error) {
      console.error('Error saving notes conversation:', error);
      throw error;
    }
  },

  /**
   * Update notes conversation
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @param {Object} updates - Update data
   * @returns {Promise<Object>} Result of operation
   */
  updateNotesConversation: async (uid, conversationId, updates) => {
    try {
      await db.collection('users').doc(uid).collection('notes_conversations').doc(conversationId)
        .update({ ...updates, updatedAt: new Date() });
      return { success: true };
    } catch (error) {
      console.error('Error updating notes conversation:', error);
      throw error;
    }
  },

  /**
   * Get notes conversation
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object|null>} Conversation or null
   */
  getNotesConversation: async (uid, conversationId) => {
    try {
      const doc = await db.collection('users').doc(uid).collection('notes_conversations').doc(conversationId).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (error) {
      console.error('Error getting notes conversation:', error);
      return null;
    }
  },

  /**
   * Get user's notes conversations
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of conversations
   */
  getUserNotesConversations: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('notes_conversations')
        .orderBy('updatedAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting user notes conversations:', error);
      return [];
    }
  },

  /**
   * Delete notes conversation
   * @param {string} uid - User ID
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteNotesConversation: async (uid, conversationId) => {
    try {
      await db.collection('users').doc(uid).collection('notes_conversations').doc(conversationId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting notes conversation:', error);
      throw error;
    }
  }
};

module.exports = toolResultsRepository;
