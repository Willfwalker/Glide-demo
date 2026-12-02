const { db } = require('../../config/firebase');

/**
 * Repository for background job tracking and lecture notes jobs
 * Handles storage and retrieval of job status, lecture notes, and partial transcripts
 */
const jobStatusRepository = {
  /**
   * Update lecture job status
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {Object} statusUpdate - Status update data
   * @returns {Promise<Object>} Result of operation
   */
  updateLectureJobStatus: async (uid, jobId, statusUpdate) => {
    try {
      const jobRef = db.collection('users').doc(uid).collection('lecture_jobs').doc(jobId);
      await jobRef.update({
        ...statusUpdate,
        updatedAt: new Date()
      });
      return { success: true };
    } catch (error) {
      console.error('Error updating lecture job status:', error);
      throw error;
    }
  },

  /**
   * Get lecture job status
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object|null>} Job status or null
   */
  getLectureJobStatus: async (uid, jobId) => {
    try {
      const jobDoc = await db.collection('users').doc(uid).collection('lecture_jobs').doc(jobId).get();
      if (!jobDoc.exists) return null;
      return { id: jobDoc.id, ...jobDoc.data() };
    } catch (error) {
      console.error('Error getting lecture job status:', error);
      return null;
    }
  },

  /**
   * Get user's lecture jobs
   * @param {string} uid - User ID
   * @param {number} limit - Number of jobs to retrieve
   * @returns {Promise<Array>} Array of jobs
   */
  getUserLectureJobs: async (uid, limit = 50) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('lecture_jobs')
        .orderBy('createdAt', 'desc')
        .limit(limit)
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting user lecture jobs:', error);
      return [];
    }
  },

  /**
   * Save lecture notes metadata
   * @param {string} uid - User ID
   * @param {Object} lectureNotesData - Lecture notes data
   * @returns {Promise<Object>} Result with noteId
   */
  saveLectureNotesMetadata: async (uid, lectureNotesData) => {
    try {
      const notesRef = db.collection('users').doc(uid).collection('lecture_notes');
      const docRef = await notesRef.add({
        ...lectureNotesData,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      return { success: true, noteId: docRef.id };
    } catch (error) {
      console.error('Error saving lecture notes metadata:', error);
      throw error;
    }
  },

  /**
   * Get user's lecture notes
   * @param {string} uid - User ID
   * @param {string} courseId - Optional course ID filter
   * @param {number} limit - Number of notes to retrieve
   * @returns {Promise<Array>} Array of lecture notes
   */
  getUserLectureNotes: async (uid, courseId = null, limit = 50) => {
    try {
      let query = db.collection('users').doc(uid).collection('lecture_notes');
      if (courseId) {
        query = query.where('courseId', '==', courseId);
      }
      const snapshot = await query.orderBy('createdAt', 'desc').limit(limit).get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting user lecture notes:', error);
      return [];
    }
  },

  /**
   * Store partial transcript for a lecture job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {number} chunkIndex - Chunk index
   * @param {Object} transcriptData - Transcript data
   * @returns {Promise<Object>} Result of operation
   */
  storePartialTranscript: async (uid, jobId, chunkIndex, transcriptData) => {
    try {
      const transcriptRef = db.collection('users').doc(uid)
        .collection('lecture_jobs').doc(jobId)
        .collection('partial_transcripts');
      await transcriptRef.add({
        chunkIndex,
        ...transcriptData,
        createdAt: new Date()
      });
      return { success: true };
    } catch (error) {
      console.error('Error storing partial transcript:', error);
      throw error;
    }
  },

  /**
   * Get partial transcripts for a job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Array>} Array of partial transcripts
   */
  getPartialTranscripts: async (uid, jobId) => {
    try {
      const snapshot = await db.collection('users').doc(uid)
        .collection('lecture_jobs').doc(jobId)
        .collection('partial_transcripts')
        .orderBy('chunkIndex', 'asc')
        .get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error('Error getting partial transcripts:', error);
      return [];
    }
  },

  /**
   * Get a specific lecture job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object|null>} Job data or null
   */
  getLectureJob: async (uid, jobId) => {
    try {
      const jobDoc = await db.collection('users').doc(uid).collection('lecture_jobs').doc(jobId).get();
      if (!jobDoc.exists) return null;
      return { id: jobDoc.id, ...jobDoc.data() };
    } catch (error) {
      console.error('Error getting lecture job:', error);
      return null;
    }
  },

  /**
   * Delete a lecture job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteLectureJob: async (uid, jobId) => {
    try {
      await db.collection('users').doc(uid).collection('lecture_jobs').doc(jobId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting lecture job:', error);
      throw error;
    }
  },

  /**
   * Delete a lecture note
   * @param {string} uid - User ID
   * @param {string} noteId - Note ID
   * @returns {Promise<Object>} Result of operation
   */
  deleteLectureNote: async (uid, noteId) => {
    try {
      await db.collection('users').doc(uid).collection('lecture_notes').doc(noteId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error deleting lecture note:', error);
      throw error;
    }
  }
};

module.exports = jobStatusRepository;
