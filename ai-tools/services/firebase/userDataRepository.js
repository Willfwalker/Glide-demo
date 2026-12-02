const { db } = require('../../config/firebase');

/**
 * Repository for user data operations
 * Handles user profiles, Google tokens, and Drive folder management
 */
const userDataRepository = {
  /**
   * Get user name
   * @param {string} uid - User ID
   * @returns {Promise<string|null>} User name or null
   */
  getUserName: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) return null;
      const userData = userDoc.data();
      return userData.name || userData.displayName || null;
    } catch (error) {
      console.error('Error getting user name:', error);
      return null;
    }
  },

  /**
   * Get valid user name (with fallback)
   * @param {string} uid - User ID
   * @returns {Promise<string>} User name or 'User'
   */
  getValidUserName: async (uid) => {
    const name = await userDataRepository.getUserName(uid);
    return name || 'User';
  },

  /**
   * Store user name
   * @param {string} uid - User ID
   * @param {string} name - User name
   * @param {string} email - Optional email
   * @returns {Promise<Object>} Result of operation
   */
  storeUserName: async (uid, name, email = null) => {
    try {
      const data = { name, updatedAt: new Date() };
      if (email) data.email = email;
      await db.collection('users').doc(uid).set(data, { merge: true });
      return { success: true };
    } catch (error) {
      console.error('Error storing user name:', error);
      throw error;
    }
  },

  /**
   * Store Google tokens
   * @param {string} uid - User ID
   * @param {Object} tokens - Google OAuth tokens
   * @returns {Promise<Object>} Result of operation
   */
  storeGoogleTokens: async (uid, tokens) => {
    try {
      await db.collection('users').doc(uid).set({
        googleTokens: tokens,
        updatedAt: new Date()
      }, { merge: true });
      return { success: true };
    } catch (error) {
      console.error('Error storing Google tokens:', error);
      throw error;
    }
  },

  /**
   * Get Google tokens
   * @param {string} uid - User ID
   * @returns {Promise<Object|null>} Google tokens or null
   */
  getGoogleTokens: async (uid) => {
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) return null;
      return userDoc.data().googleTokens || null;
    } catch (error) {
      console.error('Error getting Google tokens:', error);
      return null;
    }
  },

  /**
   * Store Google Drive folder
   * @param {string} uid - User ID
   * @param {string} semester - Semester identifier
   * @param {string} folderId - Google Drive folder ID
   * @param {string} classId - Optional class ID
   * @param {string} notesFolderId - Optional notes folder ID
   * @returns {Promise<Object>} Result of operation
   */
  storeGoogleDriveFolder: async (uid, semester, folderId, classId = null, notesFolderId = null) => {
    try {
      const data = { folderId, semester, updatedAt: new Date() };
      if (classId) data.classId = classId;
      if (notesFolderId) data.notesFolderId = notesFolderId;

      await db.collection('users').doc(uid).collection('drive_folders').doc(semester).set(data);
      return { success: true };
    } catch (error) {
      console.error('Error storing Google Drive folder:', error);
      throw error;
    }
  },

  /**
   * Get Google Drive folder
   * @param {string} uid - User ID
   * @param {string} semester - Semester identifier
   * @returns {Promise<Object|null>} Folder data or null
   */
  getGoogleDriveFolder: async (uid, semester) => {
    try {
      const folderDoc = await db.collection('users').doc(uid).collection('drive_folders').doc(semester).get();
      return folderDoc.exists ? folderDoc.data() : null;
    } catch (error) {
      console.error('Error getting Google Drive folder:', error);
      return null;
    }
  },

  /**
   * Store class folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} classFolderId - Google Drive class folder ID
   * @param {string} semester - Semester identifier
   * @returns {Promise<Object>} Result of operation
   */
  storeClassFolder: async (uid, classId, classFolderId, semester) => {
    try {
      await db.collection('users').doc(uid).collection('class_folders').doc(classId).set({
        folderId: classFolderId,
        semester,
        updatedAt: new Date()
      });
      return { success: true };
    } catch (error) {
      console.error('Error storing class folder:', error);
      throw error;
    }
  },

  /**
   * Get class folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object|null>} Folder data or null
   */
  getClassFolder: async (uid, classId) => {
    try {
      const folderDoc = await db.collection('users').doc(uid).collection('class_folders').doc(classId).get();
      return folderDoc.exists ? folderDoc.data() : null;
    } catch (error) {
      console.error('Error getting class folder:', error);
      return null;
    }
  },

  /**
   * Store class notes folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} notesFolderId - Notes folder ID
   * @param {string} semester - Semester identifier
   * @returns {Promise<Object>} Result of operation
   */
  storeClassNotesFolder: async (uid, classId, notesFolderId, semester) => {
    try {
      await db.collection('users').doc(uid).collection('notes_folders').doc(classId).set({
        folderId: notesFolderId,
        semester,
        updatedAt: new Date()
      });
      return { success: true };
    } catch (error) {
      console.error('Error storing class notes folder:', error);
      throw error;
    }
  },

  /**
   * Get class notes folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object|null>} Folder data or null
   */
  getClassNotesFolder: async (uid, classId) => {
    try {
      const folderDoc = await db.collection('users').doc(uid).collection('notes_folders').doc(classId).get();
      return folderDoc.exists ? folderDoc.data() : null;
    } catch (error) {
      console.error('Error getting class notes folder:', error);
      return null;
    }
  },

  /**
   * Remove Google Drive folder
   * @param {string} uid - User ID
   * @param {string} semester - Semester identifier
   * @returns {Promise<Object>} Result of operation
   */
  removeGoogleDriveFolder: async (uid, semester) => {
    try {
      await db.collection('users').doc(uid).collection('drive_folders').doc(semester).delete();
      return { success: true };
    } catch (error) {
      console.error('Error removing Google Drive folder:', error);
      throw error;
    }
  },

  /**
   * Remove class folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Result of operation
   */
  removeClassFolder: async (uid, classId) => {
    try {
      await db.collection('users').doc(uid).collection('class_folders').doc(classId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error removing class folder:', error);
      throw error;
    }
  },

  /**
   * Remove class notes folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Result of operation
   */
  removeClassNotesFolder: async (uid, classId) => {
    try {
      await db.collection('users').doc(uid).collection('notes_folders').doc(classId).delete();
      return { success: true };
    } catch (error) {
      console.error('Error removing class notes folder:', error);
      throw error;
    }
  }
};

module.exports = userDataRepository;
