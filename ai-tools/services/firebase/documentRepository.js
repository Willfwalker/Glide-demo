const { db } = require('../../config/firebase');

/**
 * Repository for document operations
 * Handles Google Docs, uploaded files, materials, and notes
 */
const documentRepository = {
  /**
   * Get Google Doc by ID
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @returns {Promise<Object|null>} Google Doc data or null
   */
  getGoogleDocById: async (uid, docId) => {
    try {
      const docRef = db.collection('users').doc(uid).collection('googleDocs').doc(docId);
      const doc = await docRef.get();
      return doc.exists ? doc.data() : null;
    } catch (error) {
      console.error('Error getting Google Doc by ID:', error);
      return null;
    }
  },

  /**
   * Get Google Docs by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} docIds - Array of document IDs
   * @returns {Promise<Array>} Array of Google Docs
   */
  getGoogleDocsByIds: async (uid, docIds) => {
    try {
      if (!docIds || docIds.length === 0) return [];

      const docsPromises = docIds.map(docId =>
        documentRepository.getGoogleDocById(uid, docId)
      );
      const docs = await Promise.all(docsPromises);
      return docs.filter(doc => doc !== null).map((doc, index) => ({
        id: docIds[index],
        ...doc
      }));
    } catch (error) {
      console.error('Error getting Google Docs by IDs:', error);
      return [];
    }
  },

  /**
   * Save Google Doc metadata
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @param {Object} metadata - Document metadata
   * @returns {Promise<Object>} Result of operation
   */
  saveGoogleDocMetadata: async (uid, docId, metadata) => {
    try {
      await db.collection('users').doc(uid).collection('googleDocs').doc(docId).set({
        ...metadata,
        updatedAt: new Date()
      }, { merge: true });
      return { success: true };
    } catch (error) {
      console.error('Error saving Google Doc metadata:', error);
      throw error;
    }
  },

  /**
   * Get course Google Docs
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {string} docType - Document type filter
   * @returns {Promise<Array>} Array of Google Docs
   */
  getCourseGoogleDocs: async (uid, courseId, docType) => {
    try {
      let query = db.collection('users').doc(uid).collection('googleDocs')
        .where('courseId', '==', courseId);

      if (docType) {
        query = query.where('type', '==', docType);
      }

      const snapshot = await query.orderBy('createdAt', 'desc').get();
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting course Google Docs:', error);
      return [];
    }
  },

  /**
   * Get user's Google Docs
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of Google Docs
   */
  getUserGoogleDocs: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('googleDocs')
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting user Google Docs:', error);
      return [];
    }
  },

  /**
   * Get uploaded file by ID
   * @param {string} uid - User ID
   * @param {string} fileId - File ID
   * @returns {Promise<Object|null>} File data or null
   */
  getUploadedFileById: async (uid, fileId) => {
    try {
      const fileDoc = await db.collection('users').doc(uid).collection('uploadedFiles').doc(fileId).get();
      return fileDoc.exists ? fileDoc.data() : null;
    } catch (error) {
      console.error('Error getting uploaded file by ID:', error);
      return null;
    }
  },

  /**
   * Get uploaded files by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} fileIds - Array of file IDs
   * @returns {Promise<Array>} Array of uploaded files
   */
  getUploadedFilesByIds: async (uid, fileIds) => {
    try {
      if (!fileIds || fileIds.length === 0) return [];

      const filesPromises = fileIds.map(fileId =>
        documentRepository.getUploadedFileById(uid, fileId)
      );
      const files = await Promise.all(filesPromises);
      return files.filter(file => file !== null).map((file, index) => ({
        id: fileIds[index],
        ...file
      }));
    } catch (error) {
      console.error('Error getting uploaded files by IDs:', error);
      return [];
    }
  },

  /**
   * Get materials by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} materialIds - Array of material IDs
   * @returns {Promise<Array>} Array of materials
   */
  getMaterialsByIds: async (uid, materialIds) => {
    try {
      if (!materialIds || materialIds.length === 0) return [];

      const materialsRef = db.collection('users').doc(uid).collection('materials');
      const materialsPromises = materialIds.map(async (materialId) => {
        const doc = await materialsRef.doc(materialId.toString()).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
      });

      const materials = await Promise.all(materialsPromises);
      return materials.filter(m => m !== null);
    } catch (error) {
      console.error('Error getting materials by IDs:', error);
      return [];
    }
  },

  /**
   * Get class materials
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @returns {Promise<Array>} Array of materials
   */
  getClassMaterials: async (uid, courseId) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('materials')
        .where('course_id', '==', parseInt(courseId))
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting class materials:', error);
      return [];
    }
  },

  /**
   * Get user notes
   * @param {string} uid - User ID
   * @returns {Promise<Array>} Array of notes
   */
  getUserNotes: async (uid) => {
    try {
      const snapshot = await db.collection('users').doc(uid).collection('googleDocs')
        .where('type', '==', 'note')
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting user notes:', error);
      return [];
    }
  },

  /**
   * Get note by ID
   * @param {string} uid - User ID
   * @param {string} noteId - Note ID
   * @returns {Promise<Object|null>} Note data or null
   */
  getNoteById: async (uid, noteId) => {
    try {
      const noteDoc = await db.collection('users').doc(uid).collection('googleDocs').doc(noteId).get();
      return noteDoc.exists ? noteDoc.data() : null;
    } catch (error) {
      console.error('Error getting note by ID:', error);
      return null;
    }
  },

  /**
   * Get notes by IDs
   * @param {string} uid - User ID
   * @param {Array<string>} noteIds - Array of note IDs
   * @returns {Promise<Array>} Array of notes
   */
  getNotesByIds: async (uid, noteIds) => {
    try {
      if (!noteIds || noteIds.length === 0) return [];

      const notesPromises = noteIds.map(noteId =>
        documentRepository.getNoteById(uid, noteId)
      );
      const notes = await Promise.all(notesPromises);
      return notes.filter(note => note !== null).map((note, index) => ({
        id: noteIds[index],
        ...note
      }));
    } catch (error) {
      console.error('Error getting notes by IDs:', error);
      return [];
    }
  },

  /**
   * Get Google Doc metadata
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @returns {Promise<Object|null>} Document metadata or null
   */
  getGoogleDocMetadata: async (uid, docId) => {
    return documentRepository.getGoogleDocById(uid, docId);
  },

  /**
   * Get Google Docs metadata (multiple)
   * @param {string} uid - User ID
   * @param {Array<string>} docIds - Array of document IDs
   * @returns {Promise<Array>} Array of document metadata
   */
  getGoogleDocsMetadata: async (uid, docIds) => {
    return documentRepository.getGoogleDocsByIds(uid, docIds);
  },

  /**
   * Get mixed document contents (Google Docs + uploaded files)
   * @param {string} uid - User ID
   * @param {Array<string>} docIds - Array of document IDs
   * @returns {Promise<Array>} Array of documents with content
   */
  getMixedDocumentContents: async (uid, docIds) => {
    try {
      if (!docIds || docIds.length === 0) return [];

      const docsPromises = docIds.map(async (docId) => {
        // Try Google Doc first
        let doc = await documentRepository.getGoogleDocById(uid, docId);
        if (doc) return { id: docId, type: 'googleDoc', ...doc };

        // Try uploaded file
        doc = await documentRepository.getUploadedFileById(uid, docId);
        if (doc) return { id: docId, type: 'uploadedFile', ...doc };

        return null;
      });

      const docs = await Promise.all(docsPromises);
      return docs.filter(doc => doc !== null);
    } catch (error) {
      console.error('Error getting mixed document contents:', error);
      return [];
    }
  }
};

module.exports = documentRepository;
