const { auth, db } = require('../config/firebase');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const canvasService = require('../services/canvasService');
const { filterCoursesToCurrentAndLastSemester } = require('../utils/semesterFilter');
const { DEV_MODE } = require('../middleware/devMode');
const twilio = require('twilio');

// Initialize Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

/**
 * Authentication controller
 */
const authController = {
  /**
   * Register a new user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  register: async (req, res) => {
    try {
      const { email, password, canvasUrl, canvasApiKey } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      if (!canvasUrl || !canvasApiKey) {
        return res.status(400).json({ error: 'Canvas URL and API key are required' });
      }

      // Create user in Firebase
      const userRecord = await auth.createUser({
        email,
        password,
        emailVerified: false
      });

      // Store Canvas credentials
      await firebaseService.storeCanvasCredentials(userRecord.uid, {
        canvasUrl,
        canvasApiKey
      });

      // Create custom token for frontend authentication
      const token = await auth.createCustomToken(userRecord.uid);

      // Fetch and store user's courses
      try {
        // Use the user's Canvas credentials
        const allCourses = await canvasService.getCourses({
          canvasUrl,
          canvasApiKey
        });
        const courses = filterCoursesToCurrentAndLastSemester(allCourses);

        // Store courses in Firestore
        await firebaseService.storeCourses(userRecord.uid, courses);

        res.status(201).json({
          message: 'User registered successfully',
          token,
          coursesImported: courses.length
        });
      } catch (courseError) {
        console.error('Error importing courses during registration:', courseError);

        // Still return success, but with error message about courses
        res.status(201).json({
          message: 'User registered successfully, but failed to import courses',
          token,
          courseError: courseError.message
        });
      }
    } catch (error) {
      console.error('Registration error:', error);

      // Handle specific Firebase errors
      if (error.code === 'auth/email-already-exists') {
        return res.status(400).json({ error: 'Email already in use' });
      }

      res.status(500).json({ error: 'Registration failed', details: error.message });
    }
  },

  /**
   * Store user consent data
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  storeConsent: async (req, res) => {
    try {
      const { uid } = req.user;
      const consentData = req.body;

      // Validate required consent fields
      if (!consentData.termsAccepted) {
        return res.status(400).json({
          error: 'Legal consent (Terms of Service, Privacy Policy, and Cookie Policy) is required'
        });
      }

      // Add server-side data
      const completeConsentData = {
        ...consentData,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString(),
        version: '1.0'
      };

      // Store consent data in Firebase
      await firebaseService.storeUserConsent(uid, completeConsentData);

      res.json({
        success: true,
        message: 'Consent data stored successfully'
      });
    } catch (error) {
      console.error('Error storing consent data:', error);
      res.status(500).json({
        error: 'Failed to store consent data',
        details: error.message
      });
    }
  },

  /**
   * Store Canvas credentials for a user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  storeCanvasCredentials: async (req, res) => {
    try {
      const { canvasUrl, canvasApiKey, institutionName } = req.body;
      const { uid } = req.user;

      if (!canvasUrl || !canvasApiKey) {
        return res.status(400).json({ error: 'Canvas URL and API key are required' });
      }

      // Store credentials with institution name
      const credentialsData = {
        canvasUrl,
        canvasApiKey
      };

      if (institutionName) {
        credentialsData.institutionName = institutionName;
      }

      await firebaseService.storeCanvasCredentials(uid, credentialsData);

      res.json({ message: 'Canvas credentials stored successfully' });
    } catch (error) {
      console.error('Error storing Canvas credentials:', error);
      res.status(500).json({ error: 'Failed to store Canvas credentials', details: error.message });
    }
  },

  /**
   * Get Canvas credentials for a user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCanvasCredentials: async (req, res) => {
    try {
      const { uid } = req.user;

      // Get credentials using test-mode-aware helper
      const credentials = await getCanvasCredentialsFromRequest(req);

      res.json(credentials);
    } catch (error) {
      console.error('Error getting Canvas credentials:', error);

      // Return 404 if credentials don't exist (user hasn't completed setup)
      if (error.message === 'Canvas credentials not found' ||
          error.message === 'User not found') {
        res.status(404).json({
          error: 'Canvas credentials not found',
          setupRequired: true,
          hasCanvasCredentials: false,
          details: 'Please complete the setup wizard to connect your Canvas account'
        });
      } else {
        // Return 500 for other server errors
        res.status(500).json({
          error: 'Failed to get Canvas credentials',
          details: error.message
        });
      }
    }
  },

  /**
   * Get user's courses
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUserCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      const { status } = req.query;

      // Get courses from Firestore
      const courses = await firebaseService.getCourses(uid, { status });

      res.json(courses);
    } catch (error) {
      console.error('Error getting user courses:', error);
      res.status(500).json({ error: 'Failed to get user courses', details: error.message });
    }
  },

  /**
   * Refresh user's courses from Canvas
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  refreshUserCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      // Get user's Canvas credentials using test-mode-aware helper
      const credentials = await getCanvasCredentialsFromRequest(req);

      // Fetch courses from Canvas
      const allCourses = await canvasService.getCourses(credentials, uid);
      const courses = filterCoursesToCurrentAndLastSemester(allCourses);

      // Store courses in Firestore
      const result = await firebaseService.storeCourses(uid, courses);

      res.json({
        message: 'Courses refreshed successfully',
        courseCount: result.courseCount
      });
    } catch (error) {
      console.error('Error refreshing user courses:', error);
      res.status(500).json({ error: 'Failed to refresh user courses', details: error.message });
    }
  },

  /**
   * Update course status for all user's courses
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  updateCourseStatus: async (req, res) => {
    try {
      const { uid } = req.user;

      // Update course status
      const result = await firebaseService.updateCourseStatus(uid);

      res.json({
        message: 'Course status updated successfully',
        updated: result.updated
      });
    } catch (error) {
      console.error('Error updating course status:', error);
      res.status(500).json({ error: 'Failed to update course status', details: error.message });
    }
  },

  /**
   * Ensure user has courses, fetching them if they don't exist
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  ensureUserHasCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      // Check if user has courses
      const existingCourses = await firebaseService.getCourses(uid);

      if (existingCourses.length > 0) {
        return res.json({
          message: 'User already has courses',
          courseCount: existingCourses.length
        });
      }

      // User has no courses, fetch them from Canvas
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        console.log('Canvas credentials not found, returning empty response');
        // Return a 200 response with a user-friendly message
        return res.json({
          message: 'Canvas credentials not found',
          courseCount: 0,
          needsCredentials: true
        });
      }

      let allCourses, courses;
      try {
        allCourses = await canvasService.getCourses(credentials, uid);
        courses = filterCoursesToCurrentAndLastSemester(allCourses);
      } catch (canvasError) {
        // Check if this is a Canvas API key expiration error
        if (canvasError.code === 'CANVAS_API_KEY_EXPIRED' || canvasError.status === 401) {
          console.error('Canvas API key expired:', canvasError.message);
          return res.status(401).json({
            error: 'Canvas API key expired',
            code: 'CANVAS_API_KEY_EXPIRED',
            canvasUrl: credentials.canvasUrl,
            institutionName: credentials.institutionName,
            message: 'Your Canvas API key has expired. Please update it to continue.'
          });
        }
        throw canvasError;
      }

      // Store courses in Firestore
      const result = await firebaseService.storeCourses(uid, courses);

      // Start background job to fetch and store materials for all courses
      // This ensures materials are available when users first access study tools
      setImmediate(async () => {
        try {
          console.log(`[ENSURE COURSES BACKGROUND] Starting background materials fetch for ${courses.length} courses`);
          const materialsController = require('./materialsController');

          // Fetch materials for each course (limit to first 10 to avoid overwhelming the system)
          const coursesToPreload = courses.slice(0, 10);
          let successCount = 0;
          let failCount = 0;

          for (const course of coursesToPreload) {
            try {
              console.log(`[ENSURE COURSES BACKGROUND] Fetching materials for course ${course.id} (${course.name})`);
              await materialsController.backgroundFetchAndStoreMaterials(uid, course.id.toString(), credentials);
              successCount++;
              console.log(`[ENSURE COURSES BACKGROUND] Successfully fetched materials for course ${course.id}`);

              // Small delay between requests to be gentle on Canvas API
              await new Promise(resolve => setTimeout(resolve, 200));
            } catch (courseError) {
              failCount++;
              console.error(`[ENSURE COURSES BACKGROUND] Failed to fetch materials for course ${course.id}:`, courseError.message);
            }
          }

          console.log(`[ENSURE COURSES BACKGROUND] Completed background materials fetch: ${successCount} succeeded, ${failCount} failed`);
        } catch (bgError) {
          console.error('[ENSURE COURSES BACKGROUND] Background materials fetch failed:', bgError);
        }
      });

      res.json({
        message: 'Courses imported successfully',
        courseCount: result.courseCount
      });
    } catch (error) {
      console.error('Error ensuring user has courses:', error);
      // Return a 200 response with an error message instead of a 500 error
      res.json({
        message: 'Failed to ensure user has courses',
        error: error.message,
        courseCount: 0
      });
    }
  },

  /**
   * Validate Canvas credentials without storing them
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  validateCanvasCredentials: async (req, res) => {
    try {
      const { canvasUrl, canvasApiKey } = req.body;

      if (!canvasUrl || !canvasApiKey) {
        return res.status(400).json({
          isValid: false,
          error: 'Canvas URL and API key are required'
        });
      }

      // Test the credentials by fetching user info
      try {
        const userInfo = await canvasService.getUserInfo({
          canvasUrl,
          canvasApiKey
        });

        res.json({
          isValid: true,
          message: 'Canvas credentials are valid',
          userInfo: {
            name: userInfo.name,
            email: userInfo.email
          }
        });
      } catch (canvasError) {
        console.error('Canvas API validation error:', canvasError);

        // Determine the specific error type
        let errorMessage = 'Invalid Canvas credentials';
        if (canvasError.message.includes('401') || canvasError.message.includes('Unauthorized')) {
          errorMessage = 'Invalid API key. Please check your Canvas API key.';
        } else if (canvasError.message.includes('404') || canvasError.message.includes('Not Found')) {
          errorMessage = 'Invalid Canvas domain. Please check your Canvas URL.';
        } else if (canvasError.message.includes('network') || canvasError.message.includes('ENOTFOUND')) {
          errorMessage = 'Cannot connect to Canvas. Please check your Canvas URL.';
        }

        res.status(400).json({
          isValid: false,
          error: errorMessage
        });
      }
    } catch (error) {
      console.error('Error validating Canvas credentials:', error);
      res.status(500).json({
        isValid: false,
        error: 'Failed to validate Canvas credentials',
        details: error.message
      });
    }
  },

  /**
   * Store Canvas credentials for authenticated user (for setup wizard)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  storeCanvasCredentialsForSetup: async (req, res) => {
    try {
      const { canvasUrl, canvasApiKey, institutionName } = req.body;
      const { uid } = req.user;

      if (!canvasUrl || !canvasApiKey) {
        return res.status(400).json({ error: 'Canvas URL and API key are required' });
      }

      // Validate credentials first
      try {
        await canvasService.getUserInfo({
          canvasUrl,
          canvasApiKey
        });
      } catch (canvasError) {
        return res.status(400).json({
          error: 'Invalid Canvas credentials. Please check your URL and API key.'
        });
      }

      // Store credentials with institution name
      const credentialsData = {
        canvasUrl,
        canvasApiKey
      };

      if (institutionName) {
        credentialsData.institutionName = institutionName;
      }

      console.log(`[SETUP] Storing Canvas credentials for user ${uid}`);
      await firebaseService.storeCanvasCredentials(uid, credentialsData);

      // Fetch and store user's courses
      try {
        console.log(`[SETUP] Fetching courses from Canvas for user ${uid}`);
        const allCourses = await canvasService.getCourses({
          canvasUrl,
          canvasApiKey
        });
        const courses = filterCoursesToCurrentAndLastSemester(allCourses);
        console.log(`[SETUP] Found ${courses.length} courses for user ${uid}`);

        // Store courses in Firestore
        console.log(`[SETUP] Storing courses in database for user ${uid}`);
        await firebaseService.storeCourses(uid, courses);

        // Auto-favorite all current semester courses with default colors
        try {
          const { db } = require('../config/firebase');
          
          // Define the same course colors as in the frontend
          const courseColors = [
            '#E0EFFF', // course-blue
            '#EDE9FE', // course-purple
            '#DCFCE7', // course-green
            '#FEF3C7', // course-amber
            '#FCE7F3', // course-pink
            '#C7D2FE', // course-indigo
            '#CCFBF1', // course-teal
            '#FFEDD5', // course-orange
            '#FFE4E6', // course-rose
            '#F1F5F9', // course-slate
            '#F7FEE7', // course-lime
            '#FAF5FF'  // course-lavender
          ];

          // Filter to only current semester courses for auto-favoriting
          const { getCurrentSemester, getSemesterFromCourse } = require('../utils/semesterFilter');
          const currentSemester = getCurrentSemester();
          
          const currentSemesterCourses = courses.filter(course => {
            const courseSemester = getSemesterFromCourse(course);
            // Only favorite courses from the current semester (not previous semester)
            return courseSemester && courseSemester.code === currentSemester.code;
          });

          console.log(`Auto-favoriting ${currentSemesterCourses.length} current semester courses with default colors`);

          const batch = db.batch();
          currentSemesterCourses.forEach((course, index) => {
            const courseId = course.id.toString();
            const defaultColor = courseColors[index % courseColors.length];
            
            const favoriteRef = db.collection('users').doc(uid).collection('favorites').doc(courseId);
            batch.set(favoriteRef, {
              color: defaultColor,
              addedAt: new Date(),
              autoAdded: true // Track that this was auto-added during setup
            });
          });

          await batch.commit();
          console.log(`Successfully auto-favorited ${currentSemesterCourses.length} courses with default colors`);

          // Start background job to fetch and store materials for all courses
          // This ensures materials are available when users first access study tools
          setImmediate(async () => {
            try {
              console.log(`[SETUP BACKGROUND] Starting background materials fetch for ${courses.length} courses`);
              const materialsController = require('./materialsController');

              // Fetch materials for each course (limit to first 10 to avoid overwhelming the system)
              const coursesToPreload = courses.slice(0, 10);
              let successCount = 0;
              let failCount = 0;

              for (const course of coursesToPreload) {
                try {
                  console.log(`[SETUP BACKGROUND] Fetching materials for course ${course.id} (${course.name})`);
                  await materialsController.backgroundFetchAndStoreMaterials(uid, course.id.toString(), credentialsData);
                  successCount++;
                  console.log(`[SETUP BACKGROUND] Successfully fetched materials for course ${course.id}`);

                  // Small delay between requests to be gentle on Canvas API
                  await new Promise(resolve => setTimeout(resolve, 200));
                } catch (courseError) {
                  failCount++;
                  console.error(`[SETUP BACKGROUND] Failed to fetch materials for course ${course.id}:`, courseError.message);
                }
              }

              console.log(`[SETUP BACKGROUND] Completed background materials fetch: ${successCount} succeeded, ${failCount} failed`);
            } catch (bgError) {
              console.error('[SETUP BACKGROUND] Background materials fetch failed:', bgError);
            }
          });

          res.json({
            message: 'Canvas credentials stored successfully',
            coursesImported: courses.length,
            coursesFavorited: currentSemesterCourses.length
          });
        } catch (favoriteError) {
          console.error('Error auto-favoriting courses during setup:', favoriteError);

          // Still return success, but note the favoriting issue
          res.json({
            message: 'Canvas credentials stored successfully',
            coursesImported: courses.length,
            favoriteError: 'Failed to auto-favorite courses'
          });
        }
      } catch (courseError) {
        console.error('Error importing courses during setup:', courseError);

        // Still return success, but with error message about courses
        res.json({
          message: 'Canvas credentials stored successfully, but failed to import courses',
          courseError: courseError.message
        });
      }
    } catch (error) {
      console.error('Error storing Canvas credentials for setup:', error);
      res.status(500).json({ error: 'Failed to store Canvas credentials', details: error.message });
    }
  },

  /**
   * Mark user setup as complete
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  markSetupComplete: async (req, res) => {
    try {
      const { uid } = req.user;
      const { completed, completedAt } = req.body;

      if (typeof completed !== 'boolean') {
        return res.status(400).json({ error: 'completed field must be a boolean' });
      }

      // Store setup completion status
      await firebaseService.storeUserSetupStatus(uid, {
        completed,
        completedAt: completedAt || new Date().toISOString()
      });

      res.json({
        success: true,
        message: 'Setup status updated successfully'
      });
    } catch (error) {
      console.error('Error marking setup complete:', error);
      res.status(500).json({
        error: 'Failed to update setup status'
      });
    }
  },

  /**
   * Send Twilio verification code
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  sendVerificationCode: async (req, res) => {
    const { phoneNumber } = req.body;

    // Validate phone number format
    if (!phoneNumber || !phoneNumber.startsWith('+')) {
      return res.status(400).json({
        error: 'Phone number must be in E.164 format (e.g., +1234567890)'
      });
    }

    // DEV MODE: Skip actual SMS sending
    if (DEV_MODE) {
      console.log(`🧪 [DEV MODE] Skipping SMS send to ${phoneNumber} - any 6-digit code will work`);
      return res.json({
        success: true,
        status: 'pending',
        message: 'DEV MODE: Verification code sent (any code will work)',
        devMode: true
      });
    }

    try {
      console.log(`Sending verification code to ${phoneNumber}`);

      const verification = await twilioClient.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verifications
        .create({
          to: phoneNumber,
          channel: 'sms'
        });

      console.log(`Verification sent. Status: ${verification.status}`);

      res.json({
        success: true,
        status: verification.status,
        message: 'Verification code sent successfully'
      });

    } catch (error) {
      console.error('Twilio error:', error);
      res.status(500).json({
        error: 'Failed to send verification code',
        details: error.message
      });
    }
  },

  /**
   * Verify code and create Firebase session
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  verifyPhoneCode: async (req, res) => {
    const { phoneNumber, code, existingUid } = req.body;

    if (!phoneNumber || !code) {
      return res.status(400).json({
        error: 'Phone number and code are required'
      });
    }

    try {
      console.log(`Verifying code for ${phoneNumber}${existingUid ? ` (linking to UID: ${existingUid})` : ''}`);

      // DEV MODE: Skip Twilio verification, accept any 6-digit code
      if (DEV_MODE) {
        console.log(`🧪 [DEV MODE] Bypassing Twilio verification - code ${code} accepted`);
        // Skip Twilio verification, continue with user creation/login
      } else {
        // Step 1: Verify code with Twilio
        const verification = await twilioClient.verify.v2
          .services(process.env.TWILIO_VERIFY_SERVICE_SID)
          .verificationChecks
          .create({
            to: phoneNumber,
            code: code
          });

        if (verification.status !== 'approved') {
          return res.status(400).json({
            error: 'Invalid or expired verification code',
            status: verification.status
          });
        }

        console.log('✅ Code verified successfully');
      }

      // Step 2: Check if phone number is already used by a DIFFERENT user
      const usersRef = db.collection('users');
      const phoneQuery = await usersRef
        .where('phoneNumber', '==', phoneNumber)
        .limit(1)
        .get();

      // If existingUid is provided (Google user linking phone), check if phone belongs to different user
      if (existingUid && !phoneQuery.empty && phoneQuery.docs[0].id !== existingUid) {
        console.log(`❌ Phone number already belongs to user ${phoneQuery.docs[0].id}, cannot link to ${existingUid}`);
        return res.status(400).json({
          error: 'This phone number is already registered to another account. Please use a different phone number or try logging in instead.'
        });
      }

      let uid;
      let isNewUser = false;

      if (existingUid) {
        // Google user linking phone to existing account
        console.log(`Linking phone to existing Google user: ${existingUid}`);
        uid = existingUid;

        // Update Firebase Auth with phone number
        try {
          await auth.updateUser(uid, {
            phoneNumber: phoneNumber,
            displayName: phoneNumber
          });
          console.log(`✅ Updated Firebase Auth with phone number for ${uid}`);
        } catch (authError) {
          console.error(`Error updating Firebase Auth:`, authError);
          // Continue anyway - we'll still update Firestore
        }

        // Update user's phone number in Firestore (use set with merge to create if doesn't exist)
        await usersRef.doc(uid).set({
          phoneNumber,
          updatedAt: new Date(),
          phoneVerifiedAt: new Date()
        }, { merge: true });

        console.log(`✅ Phone number linked to user ${uid}`);
      } else if (!phoneQuery.empty) {
        // Existing phone-only user logging in
        console.log('Existing phone user found');
        uid = phoneQuery.docs[0].id;

        // Update last login
        await usersRef.doc(uid).update({
          updatedAt: new Date(),
          lastLoginAt: new Date()
        });
      } else {
        // New phone-only user - create Firebase Auth user first, then Firestore document
        console.log('Creating new phone-only user');

        // Create Firebase Auth user with phone number
        const userRecord = await auth.createUser({
          phoneNumber: phoneNumber,
          displayName: phoneNumber
        });
        uid = userRecord.uid;

        // Then create Firestore document with the same UID
        await usersRef.doc(uid).set({
          phoneNumber,
          createdAt: new Date(),
          updatedAt: new Date(),
          phoneVerifiedAt: new Date()
        });

        console.log(`✅ Created Firebase Auth user and Firestore document for ${phoneNumber} with uid: ${uid}`);
        isNewUser = true;

        // Initialize free trial for new users
        try {
          const freeTrialService = require('../services/freeTrialService');
          const trialResult = await freeTrialService.initializeFreeTrial(uid);
          if (trialResult.success) {
            console.log(`✅ Free trial initialized for new user ${uid}`);
          } else {
            console.log(`ℹ️ Free trial not initialized: ${trialResult.message}`);
          }
        } catch (trialError) {
          console.error(`⚠️ Error initializing free trial for ${uid}:`, trialError);
          // Don't block user creation if trial fails
        }
      }

      // Step 3: For existing users, update Firebase Auth display name to phone number (for Firebase Console visibility)
      if (!isNewUser) {
        try {
          await auth.updateUser(uid, {
            displayName: phoneNumber
          });
          console.log(`✅ Updated displayName to ${phoneNumber} for uid: ${uid}`);
        } catch (updateError) {
          console.log('Note: Could not update displayName in Firebase Auth:', updateError.message);
        }
      }

      // Step 4: Create Firebase custom token
      const customToken = await auth.createCustomToken(uid, {
        phoneNumber,
        provider: 'twilio',
        verifiedAt: Date.now()
      });

      console.log(`✅ Custom token created for uid: ${uid}`);

      res.json({
        success: true,
        customToken,
        uid,
        isNewUser,
        phoneNumber
      });

    } catch (error) {
      console.error('Verification error:', error);
      res.status(500).json({
        error: 'Verification failed',
        details: error.message
      });
    }
  }
};

module.exports = authController;
