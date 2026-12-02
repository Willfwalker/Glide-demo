const { db } = require('../config/firebase');
const cacheService = require('../services/cacheService');

/**
 * Controller for managing user settings
 */
const userSettingsController = {
  /**
   * Get user's settings
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUserSettings: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Getting user settings for user ${uid}`);

      const cacheKey = `user_settings_${uid}`;
      const cachedSettings = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          // Get user settings from Firestore
          const settingsRef = db.collection('users').doc(uid).collection('settings').doc('config');
          const settingsDoc = await settingsRef.get();

          // Get existing Canvas credentials and Google parent folder
          const userRef = db.collection('users').doc(uid);
          const userDoc = await userRef.get();

          let existingCanvasApiKey = '';
          let existingGoogleParentFolder = '';
          let existingInstitutionName = '';
          let existingPhoneNumber = '';

          if (userDoc.exists) {
            const userData = userDoc.data();

            // Get phone number
            if (userData.phoneNumber) {
              existingPhoneNumber = userData.phoneNumber;
            }

            // Get Canvas API key (mask it for display)
            // Check both possible field structures
            let apiKey = null;
            if (userData.canvasCredentials && userData.canvasCredentials.apiKey) {
              apiKey = userData.canvasCredentials.apiKey;
              // Get institution name from old format
              if (userData.canvasCredentials.institutionName) {
                existingInstitutionName = userData.canvasCredentials.institutionName;
              }
            } else if (userData.canvas_credentials && userData.canvas_credentials.api_key) {
              apiKey = userData.canvas_credentials.api_key;
              // Get institution name from new format
              if (userData.canvas_credentials.institution_name) {
                existingInstitutionName = userData.canvas_credentials.institution_name;
              }
            }

            if (apiKey) {
              existingCanvasApiKey = apiKey.length > 4 ?
                apiKey.substring(0, 4) + '*'.repeat(apiKey.length - 4) :
                apiKey; // If 4 chars or less, show all
            }

            // Get Google parent folder
            if (userData.google_parent_folder) {
              existingGoogleParentFolder = userData.google_parent_folder;
            }
          }

          if (!settingsDoc.exists) {
            // Return default configuration if no settings exist, but populate with existing data
            const defaultSettings = {
              profile: {
                displayName: '',
                email: '',
                phoneNumber: existingPhoneNumber,
                canvasApiKey: existingCanvasApiKey,
                googleParentFolder: existingGoogleParentFolder,
                emailAddress: '',
                institutionName: existingInstitutionName
              },
              emailPreferences: {
                assignmentReminders: true,
                gradeNotifications: true
              },
              display: {
                language: 'en-US',
                timezone: 'auto',
                theme: 'light',
                showScrollbar: false
              },
              privacy: {
                allowAnalytics: false,
                shareUsageData: false
              },
              academic: {
                gpaCalculation: '4.0-standard',
                gradeDisplayFormat: 'letter',
                assignmentPreferences: {
                  showCompleted: true,
                  groupByCourse: true,
                  highlightOverdue: true
                }
              },
              createdAt: new Date(),
              updatedAt: new Date()
            };

            console.log(`No settings found for user ${uid}, returning defaults`);
            return defaultSettings;
          }

          const settings = settingsDoc.data();
          console.log(`Found settings for user ${uid}`);

          // Populate with existing data if not already set in settings
          if (settings.profile) {
            if (!settings.profile.phoneNumber && existingPhoneNumber) {
              settings.profile.phoneNumber = existingPhoneNumber;
            }
            if (!settings.profile.canvasApiKey && existingCanvasApiKey) {
              settings.profile.canvasApiKey = existingCanvasApiKey;
            }
            if (!settings.profile.googleParentFolder && existingGoogleParentFolder) {
              settings.profile.googleParentFolder = existingGoogleParentFolder;
            }
            if (!settings.profile.institutionName && existingInstitutionName) {
              settings.profile.institutionName = existingInstitutionName;
            }
          }

          return settings;
        },
        1800, // 30 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: req.user.uid
        }
      );

      return res.json(cachedSettings);
    } catch (error) {
      console.error('Error getting user settings:', error);
      res.status(500).json({ error: 'Failed to get user settings', details: error.message });
    }
  },

  /**
   * Update user's settings
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateUserSettings: async (req, res) => {
    try {
      const { uid } = req.user;
      const settingsData = req.body;

      console.log(`Updating user settings for user ${uid}`);

      // Validate required structure
      if (!settingsData || typeof settingsData !== 'object') {
        return res.status(400).json({ error: 'Settings data is required' });
      }

      // If displayName is being updated, also update Firebase Auth
      if (settingsData.profile && settingsData.profile.displayName) {
        try {
          const admin = require('firebase-admin');
          await admin.auth().updateUser(uid, {
            displayName: settingsData.profile.displayName
          });
          console.log(`Updated Firebase Auth displayName for user ${uid} to: ${settingsData.profile.displayName}`);
        } catch (authError) {
          console.error(`Failed to update Firebase Auth displayName for user ${uid}:`, authError);
          // Don't fail the whole operation if Auth update fails
        }
      }

      // Update settings in Firestore
      const settingsRef = db.collection('users').doc(uid).collection('settings').doc('config');

      const settings = {
        ...settingsData,
        updatedAt: new Date()
      };

      // Check if document exists to determine if we should merge or set
      const existingDoc = await settingsRef.get();
      if (existingDoc.exists) {
        await settingsRef.update(settings);
      } else {
        await settingsRef.set({
          ...settings,
          createdAt: new Date()
        });
      }

      console.log(`Successfully updated user settings for user ${uid}`);

      // Invalidate cache after successful update
      await cacheService.invalidateCache('user', `user_settings_${uid}`);

      return res.json({
        success: true,
        settings: {
          ...settings,
          createdAt: existingDoc.exists ? existingDoc.data().createdAt : new Date()
        }
      });
    } catch (error) {
      console.error('Error updating user settings:', error);
      res.status(500).json({ error: 'Failed to update user settings', details: error.message });
    }
  },

  /**
   * Reset user's settings to default
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  resetUserSettings: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log(`Resetting user settings for user ${uid}`);

      // Delete existing settings
      const settingsRef = db.collection('users').doc(uid).collection('settings').doc('config');
      await settingsRef.delete();

      console.log(`Successfully reset user settings for user ${uid}`);

      // Invalidate cache after successful reset
      await cacheService.invalidateCache('user', `user_settings_${uid}`);

      return res.json({
        success: true,
        message: 'User settings reset to default'
      });
    } catch (error) {
      console.error('Error resetting user settings:', error);
      res.status(500).json({ error: 'Failed to reset user settings', details: error.message });
    }
  }
};

module.exports = userSettingsController;
