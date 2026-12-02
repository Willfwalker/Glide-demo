const { db } = require('../config/firebase');
const { DEV_MODE } = require('../middleware/devMode');

/**
 * School Check Controller
 * Verifies user's school access (all schools supported)
 */

const schoolCheckController = {
  /**
   * Check user's school access
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  checkSchoolAccess: async (req, res) => {
    try {
      const uid = req.user.uid;

      // DEV MODE: Always allow access to dashboard
      if (DEV_MODE) {
        console.log('🧪 [DEV MODE] Bypassing school check - allowing access to dashboard');
        return res.status(200).json({
          success: true,
          isBelhaven: true,
          canvasUrl: 'dev-mode',
          institutionName: 'Development Mode',
          devMode: true,
        });
      }

      // Get user's canvas credentials from Firestore
      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          success: false,
          isBelhaven: false,
          message: 'User not found',
        });
      }

      const userData = userDoc.data();
      const canvasUrl = userData.canvas_credentials?.canvas_url || '';
      const institutionName = userData.canvas_credentials?.institution_name || '';

      // All schools are now supported
      const isBelhaven = true; // Note: Variable name kept for backward compatibility

      console.log('🏫 School Access Check (All Schools Allowed):', {
        uid,
        canvasUrl,
        institutionName,
        hasAccess: isBelhaven,
      });

      res.status(200).json({
        success: true,
        isBelhaven,
        canvasUrl,
        institutionName,
      });
    } catch (error) {
      console.error('Error checking school access:', error);
      res.status(500).json({
        success: false,
        isBelhaven: false,
        error: 'Failed to check school access',
      });
    }
  },
};

module.exports = schoolCheckController;
