const googleService = require('../services/googleService');
const firebaseService = require('../services/firebaseService');
const { db } = require('../config/firebase');

/**
 * Google OAuth and Document Controllers
 */
const googleController = {
  /**
   * Get Google OAuth URL
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAuthUrl: async (req, res) => {
    try {
      // Check if this is for sign-up flow or calendar permission grant
      const { forSignUp, includeCalendar, calendarOnly } = req.query;
      const isSignUpFlow = forSignUp === 'true';
      const shouldIncludeCalendar = includeCalendar === 'true';
      const isCalendarOnly = calendarOnly === 'true';

      console.log('[GET AUTH URL] Request params:', { forSignUp, includeCalendar, calendarOnly });
      console.log('[GET AUTH URL] Parsed values:', { isSignUpFlow, shouldIncludeCalendar, isCalendarOnly });

      const authUrl = googleService.getAuthUrl({
        forSignUp: isSignUpFlow,
        includeCalendar: shouldIncludeCalendar,
        calendarOnly: isCalendarOnly
      });

      res.json({
        success: true,
        authUrl,
        isSignUpFlow,
        includeCalendar: shouldIncludeCalendar,
        calendarOnly: isCalendarOnly
      });
    } catch (error) {
      console.error('Error getting Google auth URL:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate Google auth URL'
      });
    }
  },

  /**
   * Handle Google OAuth callback
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  handleOAuthCallback: async (req, res) => {
    try {
      console.log('=== OAuth callback endpoint called ===');
      console.log('Request method:', req.method);
      console.log('Request URL:', req.url);
      console.log('Request headers:', req.headers);
      console.log('Request body:', req.body);
      console.log('OAuth callback received:', {
        hasCode: !!req.body.code,
        uid: req.user?.uid,
        codeLength: req.body.code?.length
      });

      const { code } = req.body;
      const { uid } = req.user;

      if (!code) {
        console.error('No authorization code provided in request body');
        return res.status(400).json({
          success: false,
          error: 'Authorization code is required'
        });
      }

      if (!uid) {
        console.error('No user ID found in request');
        return res.status(401).json({
          success: false,
          error: 'User authentication required'
        });
      }

      // Check if this is part of a unified sign-up flow or calendar permission grant
      const { isSignUpFlow, includeCalendar } = req.body;

      console.log('Attempting to exchange OAuth code for tokens...');
      console.log('Is unified sign-up flow:', !!isSignUpFlow);
      console.log('Include calendar permissions:', !!includeCalendar);
      console.log('User ID:', uid);

      if (isSignUpFlow) {
        // Use the unified sign-up flow method for users who didn't initially sign up with Google
        // or for actual Google sign-ups
        console.log('Using unified sign-up flow for user:', uid);
        const result = await googleService.completeSignUpFlow(uid, code);
        console.log('Unified sign-up flow completed successfully');
        res.json(result);
      } else {
        // Use the standard flow for existing Google users adding additional permissions
        console.log('Using standard OAuth flow for user:', uid);
        const tokens = await googleService.getTokensFromCode(code);

        console.log('Storing tokens in Firebase for user:', uid);
        await firebaseService.storeGoogleTokens(uid, tokens);

        console.log('OAuth callback completed successfully');
        res.json({
          success: true,
          message: 'Google OAuth tokens stored successfully',
          scopes: tokens.scope ? tokens.scope.split(' ') : []
        });
      }
    } catch (error) {
      console.error('Error handling Google OAuth callback:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });

      res.status(500).json({
        success: false,
        error: `Failed to process Google OAuth callback: ${error.message}`
      });
    }
  },

  /**
   * Check Google OAuth status
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  checkOAuthStatus: async (req, res) => {
    try {
      const { uid } = req.user;

      try {
        const tokens = await firebaseService.getGoogleTokens(uid);
        
        // Check if tokens are valid (not expired)
        const isExpired = tokens.expiry_date && Date.now() >= tokens.expiry_date;
        
        res.json({
          success: true,
          hasTokens: true,
          isExpired,
          scopes: tokens.scope ? tokens.scope.split(' ') : []
        });
      } catch (error) {
        // No tokens found
        res.json({
          success: true,
          hasTokens: false,
          isExpired: false,
          scopes: []
        });
      }
    } catch (error) {
      console.error('Error checking Google OAuth status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to check Google OAuth status'
      });
    }
  },

  /**
   * Clear Google OAuth tokens (for re-authentication)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  clearOAuthTokens: async (req, res) => {
    try {
      const { uid } = req.user;

      await firebaseService.clearGoogleTokens(uid);

      res.json({
        success: true,
        message: 'Google OAuth tokens cleared successfully'
      });
    } catch (error) {
      console.error('Error clearing Google OAuth tokens:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear Google OAuth tokens'
      });
    }
  },

  /**
   * Store Firebase OAuth tokens (from Firebase signInWithPopup)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  storeFirebaseTokens: async (req, res) => {
    try {
      const { uid } = req.user;
      const { accessToken } = req.body;

      if (!accessToken) {
        return res.status(400).json({
          success: false,
          error: 'Access token is required'
        });
      }

      console.log('[STORE FIREBASE TOKENS] Storing Firebase OAuth tokens for user:', uid);

      // Fetch the actual scopes granted to this token from Google
      let actualScopes = '';
      try {
        console.log('[STORE FIREBASE TOKENS] Fetching token info from Google...');
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

        const tokenInfoResponse = await fetch(
          `https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${accessToken}`,
          { signal: controller.signal }
        );
        clearTimeout(timeoutId);

        if (tokenInfoResponse.ok) {
          const tokenInfo = await tokenInfoResponse.json();
          actualScopes = tokenInfo.scope || '';
          console.log('[STORE FIREBASE TOKENS] Actual scopes granted:', actualScopes);
          console.log('[STORE FIREBASE TOKENS] Has calendar scope:', actualScopes.includes('calendar'));
        } else {
          const errorText = await tokenInfoResponse.text();
          console.warn('[STORE FIREBASE TOKENS] Failed to fetch token info:', tokenInfoResponse.status, errorText);
          // Fallback to basic scopes if we can't fetch token info
          actualScopes = 'https://www.googleapis.com/auth/drive.file';
        }
      } catch (scopeError) {
        console.warn('[STORE FIREBASE TOKENS] Error fetching token scopes:', scopeError.message || scopeError);
        // Fallback to basic scopes
        actualScopes = 'https://www.googleapis.com/auth/drive.file';
      }

      // Create a token object compatible with our storage format
      // Note: Firebase doesn't always provide refresh tokens, especially on subsequent logins
      // We'll store what we have and handle token refresh through Firebase when needed
      const tokenData = {
        access_token: accessToken,
        token_type: 'Bearer',
        expiry_date: Date.now() + (3600 * 1000), // Access tokens typically expire in 1 hour
        scope: actualScopes,
        created_at: new Date(),
        updated_at: new Date()
      };

      try {
        await firebaseService.storeGoogleTokens(uid, tokenData);
        console.log('[STORE FIREBASE TOKENS] Firebase OAuth tokens stored successfully');
      } catch (firestoreError) {
        console.error('[STORE FIREBASE TOKENS] Firestore storage failed:', firestoreError);
        // Still return success since we have the token, but log the storage failure
        // The token can be re-stored on next use
        console.warn('[STORE FIREBASE TOKENS] Continuing despite storage failure - token is valid');
      }

      console.log('[STORE FIREBASE TOKENS] Stored scopes:', actualScopes);
      console.log('[STORE FIREBASE TOKENS] Scope array:', actualScopes.split(' '));

      res.json({
        success: true,
        message: 'Google OAuth tokens stored successfully',
        scopes: actualScopes.split(' ')
      });
    } catch (error) {
      console.error('[STORE FIREBASE TOKENS] Error:', error);
      console.error('[STORE FIREBASE TOKENS] Error stack:', error.stack);
      res.status(500).json({
        success: false,
        error: `Failed to store Firebase OAuth tokens: ${error.message}`,
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  },

  /**
   * Create assignment document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createAssignmentDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { assignmentId, format = 'MLA', userName } = req.body;

      if (!assignmentId) {
        return res.status(400).json({
          success: false,
          error: 'Assignment ID is required'
        });
      }

      if (!['MLA', 'APA', 'Chicago'].includes(format)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid format. Must be MLA, APA, or Chicago'
        });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          const response = {
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          };
          console.log('Sending response:', JSON.stringify(response, null, 2));
          return res.status(401).json(response);
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      // If userName is provided, store it in settings
      if (userName) {
        await firebaseService.storeUserName(uid, userName);
      }

      const result = await googleService.createAssignmentDoc(uid, assignmentId, format, userName);

      // Save document metadata to Firebase for flashcard generation
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'assignment',
            assignmentId: assignmentId,
            format: format,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating assignment document:', error);

      if (error.message === 'USER_NAME_REQUIRED') {
        return res.status(400).json({
          success: false,
          error: 'User name is required for document creation. Please provide your name.',
          requiresUserName: true
        });
      }

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('OAuth') || error.message.includes('token')) {
        return res.status(401).json({
          success: false,
          error: 'Google authentication failed. Please re-authenticate.',
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create assignment document'
      });
    }
  },

  /**
   * Create class notes document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createClassNotesDoc: async (req, res) => {
    try {
      console.log('Notes creation request received:', {
        hasUid: !!req.user?.uid,
        uid: req.user?.uid,
        body: req.body
      });

      const { uid } = req.user;
      const { classId, userName } = req.body;

      if (!classId) {
        console.error('No class ID provided in notes request');
        return res.status(400).json({
          success: false,
          error: 'Class ID is required'
        });
      }

      console.log('Creating notes document for class:', classId, 'user:', uid);

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found for notes creation, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL for notes:', authUrl);
          const response = {
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          };
          console.log('Sending notes OAuth response:', JSON.stringify(response, null, 2));
          return res.status(401).json(response);
        } catch (authError) {
          console.error('Error generating OAuth URL for notes:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      // If userName is provided, store it in settings
      if (userName) {
        await firebaseService.storeUserName(uid, userName);
      }

      console.log('Calling Google service to create notes document...');
      const result = await googleService.createClassNotesDoc(uid, classId, userName);

      // Save document metadata to Firebase for flashcard generation
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'note',
            courseId: classId,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save notes document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      console.log('Notes document created successfully:', result);
      res.json(result);
    } catch (error) {
      console.error('Error creating class notes document:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });

      if (error.message === 'USER_NAME_REQUIRED') {
        return res.status(400).json({
          success: false,
          error: 'User name is required for document creation. Please provide your name.',
          requiresUserName: true
        });
      }

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('OAuth') || error.message.includes('token')) {
        return res.status(401).json({
          success: false,
          error: 'Google authentication failed. Please re-authenticate.',
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: `Failed to create class notes document: ${error.message}`
      });
    }
  },

  /**
   * Create outline document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createOutlineDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { outline, courseId, assignmentId } = req.body;

      if (!outline || !outline.title) {
        return res.status(400).json({
          success: false,
          error: 'Outline with title is required'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      console.log('Creating outline document for course:', courseId, 'assignment:', assignmentId);

      const result = await googleService.createOutlineDoc(uid, outline, courseId, assignmentId);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'outline',
            courseId: courseId,
            assignmentId: assignmentId || null,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save outline document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating outline document:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('OAuth') || error.message.includes('token')) {
        return res.status(401).json({
          success: false,
          error: 'Google authentication failed. Please re-authenticate.',
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create outline document'
      });
    }
  },

  /**
   * Create guided notes document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createGuidedNotesDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { notesData, courseId } = req.body;

      if (!notesData || !notesData.template) {
        return res.status(400).json({
          success: false,
          error: 'Notes data with template is required'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      console.log('Creating guided notes document for course:', courseId, 'template:', notesData.template);

      const result = await googleService.createGuidedNotesDoc(uid, notesData, courseId);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'guided_notes',
            courseId: courseId,
            template: notesData.template,
            topic: notesData.topic || null,
            createdAt: new Date().toISOString()
          });

          // Also save the notes content to Firebase for study tools
          await firebaseService.saveGuidedNotesContent(uid, {
            id: `guided_notes_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title: result.title,
            topic: notesData.topic || 'Guided Notes',
            courseId: courseId,
            template: notesData.template,
            blocks: notesData.blocks,
            documentId: result.documentId,
            documentUrl: result.documentUrl,
            type: 'guided_notes',
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save guided notes document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating guided notes document:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('OAuth') || error.message.includes('token')) {
        return res.status(401).json({
          success: false,
          error: 'Google authentication failed. Please re-authenticate.',
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create guided notes document'
      });
    }
  },

  /**
   * Create math notes document with LaTeX support
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createMathNotesDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { notesData, courseId } = req.body;

      if (!notesData || !notesData.template) {
        return res.status(400).json({
          success: false,
          error: 'Notes data with template is required'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      console.log('Creating math notes document for course:', courseId, 'template:', notesData.template);

      const result = await googleService.createMathNotesDoc(uid, notesData, courseId);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'math_notes',
            courseId: courseId,
            template: notesData.template,
            topic: notesData.topic || null,
            createdAt: new Date().toISOString()
          });

          // Also save the notes content to Firebase for study tools
          await firebaseService.saveMathNotesContent(uid, {
            id: `math_notes_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title: result.title,
            topic: notesData.topic || 'Math Notes',
            courseId: courseId,
            template: notesData.template,
            blocks: notesData.blocks,
            documentId: result.documentId,
            documentUrl: result.documentUrl,
            type: 'math_notes',
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save math notes document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating math notes document:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('authentication') || error.message.includes('unauthorized')) {
        return res.status(401).json({
          success: false,
          error: error.message,
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create math notes document'
      });
    }
  },

  /**
   * Upload file for math notes
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  uploadMathNotesFile: async (req, res) => {
    try {
      const { uid } = req.user;

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file provided'
        });
      }

      console.log('Math notes file upload request:', {
        uid,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size
      });

      // Check if user has Google tokens
      try {
        const tokens = await firebaseService.getGoogleTokens(uid);
        if (!tokens || !tokens.access_token) {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Google authentication required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        }
      } catch (error) {
        console.error('Error checking Google tokens:', error);
        const authUrl = googleService.getAuthUrl();
        return res.status(401).json({
          success: false,
          error: 'Google authentication required. Please authenticate with Google first.',
          requiresAuth: true,
          authUrl: authUrl
        });
      }

      const result = await googleService.uploadMathNotesFile(uid, req.file);

      res.json(result);

    } catch (error) {
      console.error('Error uploading math notes file:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('authentication') || error.message.includes('unauthorized')) {
        return res.status(401).json({
          success: false,
          error: error.message,
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to upload file',
        message: error.message
      });
    }
  },

  /**
   * Create timeline document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createTimelineDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { timeline, courseId } = req.body;

      console.log('Creating timeline document for user:', uid);
      console.log('Timeline data:', timeline);
      console.log('Course ID:', courseId);

      if (!timeline || !courseId) {
        return res.status(400).json({ error: 'Timeline data and course ID are required' });
      }

      if (!timeline.title || !timeline.events || timeline.events.length === 0) {
        return res.status(400).json({ error: 'Timeline must have a title and at least one event' });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);

        // Generate OAuth URL automatically
        try {
          const authUrl = googleService.getAuthUrl();
          console.log('Generated OAuth URL:', authUrl);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      console.log('Creating timeline document for course:', courseId);

      const result = await googleService.createTimelineDoc(uid, timeline, courseId);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'timeline',
            courseId: courseId,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save timeline document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating timeline document:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('OAuth') || error.message.includes('token')) {
        return res.status(401).json({
          success: false,
          error: 'Google authentication failed. Please re-authenticate.',
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create timeline document'
      });
    }
  },

  /**
   * Create study guide document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createStudyGuideDoc: async (req, res) => {
    try {
      const { uid } = req.user;
      const { studyGuide, courseId } = req.body;

      console.log('Creating study guide document for user:', uid);
      console.log('Study guide data:', studyGuide);
      console.log('Course ID:', courseId);

      if (!studyGuide || !courseId) {
        return res.status(400).json({ error: 'Study guide data and course ID are required' });
      }

      if (!studyGuide.title) {
        return res.status(400).json({ error: 'Study guide must have a title' });
      }

      // Check if user has Google tokens
      try {
        await firebaseService.getGoogleTokens(uid);
      } catch (error) {
        console.log('Google tokens not found, generating OAuth URL for user:', uid);
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          console.error('Error generating OAuth URL:', authError);
          return res.status(401).json({
            success: false,
            error: 'Google OAuth required. Please authenticate with Google first.',
            requiresAuth: true
          });
        }
      }

      console.log('Creating study guide document for course:', courseId);

      const result = await googleService.createStudyGuideDoc(uid, studyGuide, courseId);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'study_guide',
            courseId: courseId,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save study guide document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating study guide document:', error);

      if (error.message === 'GOOGLE_AUTH_EXPIRED') {
        try {
          const authUrl = googleService.getAuthUrl();
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true,
            authUrl: authUrl
          });
        } catch (authError) {
          return res.status(401).json({
            success: false,
            error: 'Your Google authentication has expired. Please re-authenticate with Google.',
            requiresAuth: true
          });
        }
      }

      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create study guide document'
      });
    }
  },

  /**
   * Get Google Drive folders for user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getDriveFolders: async (req, res) => {
    try {
      const { uid } = req.user;

      // Get all drive folders for the user
      const foldersSnapshot = await db.collection('users').doc(uid).collection('drive_folders').get();
      
      const folders = [];
      foldersSnapshot.forEach(doc => {
        folders.push({
          id: doc.id,
          ...doc.data()
        });
      });

      res.json({
        success: true,
        folders
      });
    } catch (error) {
      console.error('Error getting drive folders:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get drive folders'
      });
    }
  },

  /**
   * Get class notes folders for user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getClassNotesFolders: async (req, res) => {
    try {
      const { uid } = req.user;

      // Get all class notes folders for the user
      const notesFoldersSnapshot = await db.collection('users').doc(uid).collection('class_notes_folders').get();
      
      const notesFolders = [];
      notesFoldersSnapshot.forEach(doc => {
        notesFolders.push({
          id: doc.id,
          ...doc.data()
        });
      });

      res.json({
        success: true,
        notesFolders
      });
    } catch (error) {
      console.error('Error getting class notes folders:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get class notes folders'
      });
    }
  },

  /**
   * Get user's name from settings
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUserName: async (req, res) => {
    try {
      const { uid } = req.user;
      const userName = await firebaseService.getUserName(uid);

      res.json({
        success: true,
        userName: userName
      });
    } catch (error) {
      console.error('Error getting user name:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get user name'
      });
    }
  },

  /**
   * Set user's name in settings
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  setUserName: async (req, res) => {
    try {
      const { uid } = req.user;
      const { userName } = req.body;

      if (!userName || typeof userName !== 'string' || userName.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Valid user name is required'
        });
      }

      await firebaseService.storeUserName(uid, userName.trim());

      res.json({
        success: true,
        message: 'User name saved successfully',
        userName: userName.trim()
      });
    } catch (error) {
      console.error('Error setting user name:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save user name'
      });
    }
  },

  /**
   * Get notes for all courses or a specific course
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCourseNotes: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.query;

      console.log('Getting course notes for user:', uid, 'courseId:', courseId);

      if (courseId) {
        // Get notes for specific course
        const notes = await firebaseService.getCourseGoogleDocs(uid, courseId, 'note');
        res.json({
          success: true,
          notes,
          courseId
        });
      } else {
        // Get all notes grouped by course
        const allCourses = await firebaseService.getUserCourses(uid);
        const notesByCourse = {};

        for (const course of allCourses) {
          const courseNotes = await firebaseService.getCourseGoogleDocs(uid, course.id.toString(), 'note');
          if (courseNotes.length > 0) {
            notesByCourse[course.id] = {
              course: course,
              notes: courseNotes
            };
          }
        }

        res.json({
          success: true,
          notesByCourse
        });
      }
    } catch (error) {
      console.error('Error getting course notes:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get course notes'
      });
    }
  },

  /**
   * Create lecture notes document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createLectureNotesDoc: async (req, res) => {
    try {
      const { uid, isInternalService } = req.user;
      const { lectureNotes, courseId, courseName } = req.body;

      console.log('Creating lecture notes document for user:', uid);
      console.log('Course ID:', courseId);
      console.log('Course Name:', courseName);
      console.log('Is internal service:', isInternalService);

      if (!lectureNotes || !courseId || !courseName) {
        return res.status(400).json({
          success: false,
          error: 'Lecture notes data, course ID, and course name are required'
        });
      }

      if (!lectureNotes.title || !lectureNotes.summary) {
        return res.status(400).json({
          success: false,
          error: 'Lecture notes must have a title and summary'
        });
      }

      // Check if user has Google tokens (skip for internal service calls)
      if (!isInternalService) {
        try {
          await firebaseService.getGoogleTokens(uid);
        } catch (error) {
          console.log('User does not have Google tokens, redirecting to auth');
          return res.status(401).json({
            success: false,
            error: 'Google authentication required',
            requiresAuth: true,
            authUrl: `/auth/google?uid=${uid}`
          });
        }
      }

      console.log('Creating lecture notes document for course:', courseId, 'courseName:', courseName);

      // Use standalone method for internal service calls (lecture notetaker)
      // Use Canvas-integrated method for regular client calls
      const result = isInternalService
        ? await googleService.createStandaloneLectureNotesDoc(uid, lectureNotes, courseId, courseName)
        : await googleService.createLectureNotesDoc(uid, lectureNotes, courseId, courseName);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'lecture_notes',
            courseId: courseId,
            courseName: courseName,
            lectureTitle: lectureNotes.title,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save lecture notes document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);

    } catch (error) {
      console.error('Error creating lecture notes document:', error);

      // Handle specific error types
      if (error.message.includes('Canvas credentials not found')) {
        return res.status(400).json({
          success: false,
          error: 'Canvas credentials required',
          message: 'Please set up your Canvas credentials first'
        });
      }

      if (error.message.includes('Course not found')) {
        return res.status(404).json({
          success: false,
          error: 'Course not found',
          message: 'The specified course could not be found'
        });
      }

      if (error.message.includes('authentication') || error.message.includes('unauthorized')) {
        return res.status(401).json({
          success: false,
          error: error.message,
          requiresAuth: true
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create lecture notes document',
        message: error.message
      });
    }
  },

  /**
   * Get drafts for a specific assignment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAssignmentDrafts: async (req, res) => {
    try {
      const { uid } = req.user;
      const { assignmentId } = req.params;

      console.log('Getting assignment drafts for user:', uid, 'assignment:', assignmentId);

      if (!assignmentId) {
        return res.status(400).json({
          success: false,
          error: 'Assignment ID is required'
        });
      }

      // Get drafts from Firebase
      const drafts = await firebaseService.getAssignmentDrafts(uid, assignmentId);

      // Verify each document still exists in Google Drive
      const verifiedDrafts = [];

      for (const draft of drafts) {
        try {
          // Check if document still exists in Google Drive
          const exists = await googleService.checkDocumentExists(uid, draft.documentId);

          if (exists) {
            verifiedDrafts.push({
              ...draft,
              status: 'available'
            });
          } else {
            // Document was deleted externally, mark as unavailable
            verifiedDrafts.push({
              ...draft,
              status: 'deleted',
              error: 'Document was deleted from Google Drive'
            });
          }
        } catch (error) {
          console.warn(`Error checking document ${draft.documentId}:`, error.message);
          // If we can't verify, assume it's available but add a warning
          verifiedDrafts.push({
            ...draft,
            status: 'unknown',
            warning: 'Could not verify document status'
          });
        }
      }

      res.json({
        success: true,
        drafts: verifiedDrafts,
        count: verifiedDrafts.length
      });

    } catch (error) {
      console.error('Error getting assignment drafts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get assignment drafts',
        message: error.message
      });
    }
  },

  /**
   * Create a generic document for a course
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  createGenericDocument: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId, title } = req.body;

      if (!courseId || !title) {
        return res.status(400).json({
          success: false,
          error: 'Course ID and title are required'
        });
      }

      console.log('Creating generic document for course:', courseId, 'title:', title);

      const result = await googleService.createGenericDocument(uid, courseId, title);

      // Save document metadata to Firebase
      if (result.success) {
        try {
          await firebaseService.saveGoogleDocMetadata(uid, {
            documentId: result.documentId,
            title: result.title,
            documentUrl: result.documentUrl,
            type: 'note',
            courseId: courseId,
            createdAt: new Date().toISOString()
          });
        } catch (saveError) {
          console.warn('Failed to save document metadata:', saveError);
          // Don't fail the request if metadata save fails
        }
      }

      res.json(result);
    } catch (error) {
      console.error('Error creating generic document:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create document',
        message: error.message
      });
    }
  }
};

module.exports = googleController;
