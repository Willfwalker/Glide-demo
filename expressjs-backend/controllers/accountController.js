const { db, admin } = require('../config/firebase');
const cacheService = require('../services/cacheService');

/**
 * Account Controller
 * Handles account-level operations like deletion
 */
const accountController = {
  /**
   * Delete user account and all associated data
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  deleteAccount: async (req, res) => {
    try {
      const { uid } = req.user;
      const { confirmEmail } = req.body;

      console.log(`[DELETE ACCOUNT] Starting account deletion for user ${uid}`);

      // Get user's email for verification
      const userRecord = await admin.auth().getUser(uid);
      
      // Verify email confirmation if provided
      if (confirmEmail && confirmEmail !== userRecord.email) {
        return res.status(400).json({
          success: false,
          error: 'Email confirmation does not match'
        });
      }

      // List of all subcollections to delete
      const subcollections = [
        'assignments',
        'announcements',
        'calendar_events',
        'todos',
        'conversations',
        'courses',
        'favorites',
        'favorite_courses',
        'grades',
        'removed_courses',
        'submissions',
        'quizzes',
        'quiz_questions',
        'quiz_submissions',
        'quiz_attempts',
        'sync_metadata',
        'canvas_credentials',
        'materials',
        'files',
        'folders',
        'flashcards',
        'studyGuides',
        'lectureJobs',
        'timelines',
        'settings',
        'sidebar_preferences',
        'drive_folders',
        'weekly_plans'
      ];

      console.log(`[DELETE ACCOUNT] Deleting ${subcollections.length} subcollections for user ${uid}`);

      // Delete all subcollections
      let totalDeleted = 0;
      for (const subcollection of subcollections) {
        try {
          const deleted = await deleteCollection(db, `users/${uid}/${subcollection}`, 500);
          totalDeleted += deleted;
          console.log(`[DELETE ACCOUNT] Deleted ${deleted} documents from ${subcollection}`);
        } catch (error) {
          console.warn(`[DELETE ACCOUNT] Error deleting ${subcollection}:`, error.message);
          // Continue with other subcollections even if one fails
        }
      }

      console.log(`[DELETE ACCOUNT] Total documents deleted: ${totalDeleted}`);

      // Delete the main user document
      try {
        await db.collection('users').doc(uid).delete();
        console.log(`[DELETE ACCOUNT] Deleted main user document for ${uid}`);
      } catch (error) {
        console.warn(`[DELETE ACCOUNT] Error deleting main user document:`, error.message);
      }

      // Clear all caches for this user
      try {
        await cacheService.invalidateSpecificCache('user', uid);
        await cacheService.invalidateSpecificCache('courses', uid);
        await cacheService.invalidateSpecificCache('assignments', uid);
        console.log(`[DELETE ACCOUNT] Cleared all caches for user ${uid}`);
      } catch (error) {
        console.warn(`[DELETE ACCOUNT] Error clearing caches:`, error.message);
      }

      // Delete the Firebase Auth user
      try {
        await admin.auth().deleteUser(uid);
        console.log(`[DELETE ACCOUNT] Deleted Firebase Auth user ${uid}`);
      } catch (error) {
        console.error(`[DELETE ACCOUNT] Error deleting Firebase Auth user:`, error.message);
        return res.status(500).json({
          success: false,
          error: 'Failed to delete authentication account',
          details: error.message
        });
      }

      console.log(`[DELETE ACCOUNT] Successfully completed account deletion for ${uid}`);

      res.json({
        success: true,
        message: 'Account and all associated data have been permanently deleted',
        documentsDeleted: totalDeleted
      });
    } catch (error) {
      console.error('[DELETE ACCOUNT] Error deleting account:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete account',
        details: error.message
      });
    }
  }
};

/**
 * Delete a collection in batches
 * @param {Object} db - Firestore database instance
 * @param {string} collectionPath - Path to the collection
 * @param {number} batchSize - Number of documents to delete per batch
 * @returns {Promise<number>} Number of documents deleted
 */
async function deleteCollection(db, collectionPath, batchSize) {
  const collectionRef = db.collection(collectionPath);
  const query = collectionRef.limit(batchSize);

  return new Promise((resolve, reject) => {
    deleteQueryBatch(db, query, resolve, reject, 0);
  });
}

/**
 * Delete a batch of documents
 * @param {Object} db - Firestore database instance
 * @param {Object} query - Firestore query
 * @param {Function} resolve - Promise resolve function
 * @param {Function} reject - Promise reject function
 * @param {number} deletedCount - Running count of deleted documents
 */
async function deleteQueryBatch(db, query, resolve, reject, deletedCount) {
  try {
    const snapshot = await query.get();

    // When there are no documents left, we are done
    if (snapshot.size === 0) {
      resolve(deletedCount);
      return;
    }

    // Delete documents in a batch
    const batch = db.batch();
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();

    const newDeletedCount = deletedCount + snapshot.size;

    // Recurse on the next process tick to avoid exploding the stack
    process.nextTick(() => {
      deleteQueryBatch(db, query, resolve, reject, newDeletedCount);
    });
  } catch (error) {
    reject(error);
  }
}

module.exports = accountController;

