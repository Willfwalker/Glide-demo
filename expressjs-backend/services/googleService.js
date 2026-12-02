const { google } = require('googleapis');
const { db } = require('../config/firebase');
const firebaseService = require('./firebaseService');
const appsScriptService = require('./appsScriptService');
const canvasService = require('./canvasService');
const latexRenderService = require('./latexRenderService');

/**
 * Google Services for document creation and OAuth
 */
class GoogleService {
  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
  }

  /**
   * Get OAuth URL for Google authentication
   * @param {Object} options - OAuth options
   * @param {boolean} options.forSignUp - Whether this is for initial sign-up (affects prompt behavior)
   * @param {boolean} options.includeCalendar - Whether to include Calendar scopes
   * @param {boolean} options.calendarOnly - Whether to request ONLY Calendar scopes (for retroactive permission grants)
   * @returns {string} OAuth URL
   */
  getAuthUrl(options = {}) {
    const { forSignUp = false, includeCalendar = false, calendarOnly = false } = options;

    // Base scopes for Drive
    const baseScopes = [
      'https://www.googleapis.com/auth/drive.file'
    ];

    // Calendar scopes
    const calendarScopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events'
    ];

    // Determine which scopes to request
    let scopes;
    if (calendarOnly) {
      // Only request Calendar scopes (for adding Calendar to existing account)
      scopes = calendarScopes;
    } else if (includeCalendar) {
      // Request both Drive and Calendar scopes
      scopes = [...baseScopes, ...calendarScopes];
    } else {
      // Only request Drive scopes (default for sign-up/sign-in)
      scopes = baseScopes;
    }

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent' // Always use consent to ensure all scopes are granted
      // Note: We don't use include_granted_scopes to avoid requesting unnecessary scopes
      // Each OAuth request should only ask for the specific scopes it needs
    });
  }

  /**
   * Get OAuth URL specifically for unified sign-up flow
   * This method is optimized for the initial sign-up process where users
   * authenticate with Firebase and immediately get Google Drive access
   * @returns {string} OAuth URL optimized for sign-up
   */
  getSignUpAuthUrl() {
    return this.getAuthUrl({ forSignUp: true });
  }

  /**
   * Exchange authorization code for tokens
   * @param {string} code - Authorization code
   * @param {Object} options - Additional options
   * @param {boolean} options.isSignUpFlow - Whether this is part of the unified sign-up flow
   * @returns {Promise<Object>} Tokens
   */
  async getTokensFromCode(code, options = {}) {
    try {
      const { isSignUpFlow = false } = options;

      console.log('Exchanging OAuth code for tokens:', code.substring(0, 10) + '...');
      if (isSignUpFlow) {
        console.log('Processing as part of unified sign-up flow');
      }

      const { tokens } = await this.oauth2Client.getToken(code);
      console.log('Successfully received tokens:', Object.keys(tokens));

      // Validate that we have the required scopes for Drive access
      if (tokens.scope) {
        const requiredScopes = ['drive.file'];
        const grantedScopes = tokens.scope.toLowerCase();
        const missingScopes = requiredScopes.filter(scope => !grantedScopes.includes(scope));

        if (missingScopes.length > 0) {
          console.warn('Missing required scopes:', missingScopes);
          console.warn('Granted scopes:', tokens.scope);
          console.warn('This may cause issues with Google Docs/Drive functionality');
          // Don't throw error, but log warning for debugging
        } else {
          console.log('All required scopes granted successfully');
          console.log('Granted scopes:', tokens.scope);
        }
      } else {
        console.warn('No scope information in tokens - this may indicate an authentication issue');
      }

      return tokens;
    } catch (error) {
      console.error('Error getting tokens from code:', error);
      console.error('OAuth2 client config:', {
        clientId: process.env.GOOGLE_CLIENT_ID ? 'Set' : 'Missing',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Missing',
        redirectUri: process.env.GOOGLE_REDIRECT_URI
      });
      throw error;
    }
  }

  /**
   * Complete unified sign-up flow by exchanging code and storing tokens
   * @param {string} uid - User ID
   * @param {string} code - Authorization code from Google
   * @returns {Promise<Object>} Result of the operation
   */
  async completeSignUpFlow(uid, code) {
    try {
      console.log('Completing unified sign-up flow for user:', uid);
      console.log('Authorization code length:', code.length);

      // Exchange code for tokens with sign-up flow flag
      const tokens = await this.getTokensFromCode(code, { isSignUpFlow: true });
      console.log('Successfully exchanged code for tokens');
      console.log('Token keys:', Object.keys(tokens));
      console.log('Has refresh token:', !!tokens.refresh_token);

      // Store tokens in Firebase
      await firebaseService.storeGoogleTokens(uid, tokens);
      console.log('Tokens stored in Firebase successfully');

      console.log('Unified sign-up flow completed successfully for user:', uid);

      return {
        success: true,
        message: 'Google Drive and Docs access configured successfully',
        scopes: tokens.scope ? tokens.scope.split(' ') : [],
        hasRefreshToken: !!tokens.refresh_token
      };
    } catch (error) {
      console.error('Error completing unified sign-up flow for user:', uid);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      throw error;
    }
  }

  /**
   * Set credentials for the OAuth client
   * @param {Object} tokens - Google OAuth tokens
   */
  setCredentials(tokens) {
    this.oauth2Client.setCredentials(tokens);
  }

  /**
   * Check if a folder exists in Google Drive
   * @param {string} folderId - Folder ID to check
   * @returns {Promise<boolean>} True if folder exists, false otherwise
   */
  async checkFolderExists(folderId) {
    try {
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });
      await drive.files.get({
        fileId: folderId,
        fields: 'id'
      });
      return true;
    } catch (error) {
      if (error.code === 404) {
        console.log('Folder not found in Google Drive:', folderId);
        return false;
      }
      // Re-throw other errors (auth errors, etc.)
      throw error;
    }
  }

  /**
   * Refresh access token if needed
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Updated tokens
   */
  async refreshTokenIfNeeded(uid) {
    try {
      const tokens = await firebaseService.getGoogleTokens(uid);
      this.setCredentials(tokens);

      // Check if token needs refresh
      if (tokens.expiry_date && Date.now() >= tokens.expiry_date) {
        const { credentials } = await this.oauth2Client.refreshAccessToken();
        await firebaseService.storeGoogleTokens(uid, credentials);
        return credentials;
      }

      return tokens;
    } catch (error) {
      console.error('Error refreshing token:', error);

      // Handle case where no tokens exist at all
      if (error.message && error.message.includes('Google tokens not found')) {
        console.log('No Google tokens found for user:', uid);
        throw new Error('GOOGLE_AUTH_EXPIRED');
      }

      // Handle invalid_grant error specifically
      if (error.message && error.message.includes('invalid_grant')) {
        console.log('Invalid grant error detected, clearing stored tokens for user:', uid);
        try {
          await firebaseService.clearGoogleTokens(uid);
        } catch (clearError) {
          console.error('Error clearing tokens:', clearError);
        }
        throw new Error('GOOGLE_AUTH_EXPIRED');
      }

      throw error;
    }
  }

  /**
   * Create or get semester folder in Google Drive
   * @param {string} uid - User ID
   * @param {string} semester - Semester name
   * @returns {Promise<string>} Folder ID
   */
  async createOrGetSemesterFolder(uid, semester) {
    try {
      // Validate semester name
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        throw new Error('Invalid semester name provided');
      }

      const cleanSemester = semester.trim();
      console.log('Creating/getting semester folder for:', cleanSemester);

      // Check if folder already exists in Firebase
      const existingFolder = await firebaseService.getGoogleDriveFolder(uid, cleanSemester);
      if (existingFolder && existingFolder.folder_id) {
        // Verify the folder still exists in Google Drive
        try {
          await this.refreshTokenIfNeeded(uid);
          const folderExists = await this.checkFolderExists(existingFolder.folder_id);
          if (folderExists) {
            console.log('Semester folder exists in Google Drive:', existingFolder.folder_id);
            return existingFolder.folder_id;
          } else {
            console.log('Semester folder was deleted from Google Drive, removing stale cache');
            await firebaseService.removeGoogleDriveFolder(uid, cleanSemester);
          }
        } catch (error) {
          console.error('Error checking semester folder existence:', error);
          // If we can't check, assume it's stale and remove it
          await firebaseService.removeGoogleDriveFolder(uid, cleanSemester);
        }
      }

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create semester folder
      const folderMetadata = {
        name: cleanSemester,
        mimeType: 'application/vnd.google-apps.folder'
      };

      const folder = await drive.files.create({
        resource: folderMetadata,
        fields: 'id'
      });

      const folderId = folder.data.id;

      // Store folder ID in Firebase
      await firebaseService.storeGoogleDriveFolder(uid, cleanSemester, folderId);

      return folderId;
    } catch (error) {
      console.error('Error creating semester folder:', error);
      throw error;
    }
  }

  /**
   * Create or get class folder
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} className - Class name
   * @param {string} semester - Semester name
   * @returns {Promise<string>} Class folder ID
   */
  async createOrGetClassFolder(uid, classId, className, semester) {
    try {
      // Validate parameters
      if (!classId || classId.toString().trim() === '') {
        throw new Error('Invalid class ID provided');
      }
      if (!className || className.trim() === '') {
        throw new Error('Invalid class name provided');
      }
      if (!semester || semester.trim() === '') {
        throw new Error('Invalid semester name provided');
      }

      const cleanClassId = classId.toString().trim();
      const cleanClassName = className.trim();
      const cleanSemester = semester.trim();

      console.log('Creating/getting class folder for:', { classId: cleanClassId, className: cleanClassName, semester: cleanSemester });

      // Check if class folder already exists
      const existingClassFolder = await firebaseService.getClassFolder(uid, cleanClassId);
      if (existingClassFolder && existingClassFolder.class_folder_id) {
        // Verify the folder still exists in Google Drive
        try {
          await this.refreshTokenIfNeeded(uid);
          const folderExists = await this.checkFolderExists(existingClassFolder.class_folder_id);
          if (folderExists) {
            console.log('Class folder exists in Google Drive:', existingClassFolder.class_folder_id);
            return existingClassFolder.class_folder_id;
          } else {
            console.log('Class folder was deleted from Google Drive, removing stale cache');
            await firebaseService.removeClassFolder(uid, cleanClassId);
          }
        } catch (error) {
          console.error('Error checking class folder existence:', error);
          // If we can't check, assume it's stale and remove it
          await firebaseService.removeClassFolder(uid, cleanClassId);
        }
      }

      // Get or create semester folder
      const semesterFolderId = await this.createOrGetSemesterFolder(uid, cleanSemester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create class folder inside semester folder
      const classFolderMetadata = {
        name: cleanClassName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [semesterFolderId]
      };

      const classFolder = await drive.files.create({
        resource: classFolderMetadata,
        fields: 'id'
      });

      const classFolderId = classFolder.data.id;

      // Store class folder ID in Firebase
      await firebaseService.storeClassFolder(uid, cleanClassId, classFolderId, cleanSemester);

      return classFolderId;
    } catch (error) {
      console.error('Error creating class folder:', error);
      throw error;
    }
  }

  /**
   * Create or get class notes folder (Notes subfolder within class folder)
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} className - Class name
   * @param {string} semester - Semester name
   * @returns {Promise<string>} Notes folder ID
   */
  async createOrGetClassNotesFolder(uid, classId, className, semester) {
    try {
      // Validate parameters
      if (!classId || classId.toString().trim() === '') {
        throw new Error('Invalid class ID provided');
      }
      if (!className || className.trim() === '') {
        throw new Error('Invalid class name provided');
      }
      if (!semester || semester.trim() === '') {
        throw new Error('Invalid semester name provided');
      }

      const cleanClassId = classId.toString().trim();
      const cleanClassName = className.trim();
      const cleanSemester = semester.trim();

      console.log('Creating/getting class notes folder for:', { classId: cleanClassId, className: cleanClassName, semester: cleanSemester });

      // Check if notes folder already exists
      const existingNotesFolder = await firebaseService.getClassNotesFolder(uid, cleanClassId);
      if (existingNotesFolder && existingNotesFolder.notes_folder_id) {
        // Verify the folder still exists in Google Drive
        try {
          await this.refreshTokenIfNeeded(uid);
          const folderExists = await this.checkFolderExists(existingNotesFolder.notes_folder_id);
          if (folderExists) {
            console.log('Notes folder exists in Google Drive:', existingNotesFolder.notes_folder_id);
            return existingNotesFolder.notes_folder_id;
          } else {
            console.log('Notes folder was deleted from Google Drive, removing stale cache');
            await firebaseService.removeClassNotesFolder(uid, cleanClassId);
          }
        } catch (error) {
          console.error('Error checking notes folder existence:', error);
          // If we can't check, assume it's stale and remove it
          await firebaseService.removeClassNotesFolder(uid, cleanClassId);
        }
      }

      // Get or create class folder first
      const classFolderId = await this.createOrGetClassFolder(uid, cleanClassId, cleanClassName, cleanSemester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create notes folder inside class folder
      const notesFolderMetadata = {
        name: 'Notes',
        mimeType: 'application/vnd.google-apps.folder',
        parents: [classFolderId]
      };

      const notesFolder = await drive.files.create({
        resource: notesFolderMetadata,
        fields: 'id'
      });

      const notesFolderId = notesFolder.data.id;

      // Store notes folder ID in Firebase
      await firebaseService.storeClassNotesFolder(uid, cleanClassId, notesFolderId, cleanSemester);

      return notesFolderId;
    } catch (error) {
      console.error('Error creating class notes folder:', error);
      throw error;
    }
  }

  /**
   * Get content from a Google Document
   * @param {string} uid - User ID
   * @param {string} documentId - Google Document ID
   * @returns {Promise<string>} Document content as plain text
   */
  async getDocumentContent(uid, documentId) {
    try {
      console.log('Getting document content for uid:', uid, 'documentId:', documentId);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });

      // Get the document
      const doc = await docs.documents.get({
        documentId: documentId
      });

      // Extract text content from the document
      let content = '';

      if (doc.data.body && doc.data.body.content) {
        for (const element of doc.data.body.content) {
          if (element.paragraph) {
            for (const textElement of element.paragraph.elements || []) {
              if (textElement.textRun && textElement.textRun.content) {
                content += textElement.textRun.content;
              }
            }
          }
        }
      }

      console.log(`Extracted ${content.length} characters from document ${documentId}`);
      return content;

    } catch (error) {
      console.error('Error getting document content:', error);
      throw new Error('Failed to get document content: ' + error.message);
    }
  }

  /**
   * Get assignment formatting templates
   * @param {string} format - Format type (MLA, APA, Chicago)
   * @returns {Object} Document formatting
   */
  getAssignmentTemplate(format) {
    const templates = {
      MLA: {
        fontSize: 12,
        fontFamily: 'Times New Roman',
        lineSpacing: 200, // 200% = double spacing (Google Docs uses percentage)
        marginTop: 72, // 1 inch
        marginBottom: 72,
        marginLeft: 72,
        marginRight: 72
      },
      APA: {
        fontSize: 12,
        fontFamily: 'Times New Roman',
        lineSpacing: 200, // 200% = double spacing
        marginTop: 72,
        marginBottom: 72,
        marginLeft: 72,
        marginRight: 72
      },
      Chicago: {
        fontSize: 12,
        fontFamily: 'Times New Roman',
        lineSpacing: 200, // 200% = double spacing
        marginTop: 72,
        marginBottom: 72,
        marginLeft: 72,
        marginRight: 72
      }
    };

    return templates[format] || templates.MLA;
  }



  /**
   * Extract university name from Canvas URL
   * @param {string} canvasUrl - Canvas URL
   * @returns {string} University name
   */
  extractUniversityName(canvasUrl) {
    if (!canvasUrl) return 'University Name';

    try {
      const url = new URL(canvasUrl);
      const hostname = url.hostname;

      // Remove common prefixes and suffixes
      let universityName = hostname
        .replace(/^(www\.|canvas\.|lms\.)/, '') // Remove common prefixes
        .replace(/\.(edu|com|org|net)$/, '') // Remove common suffixes
        .replace(/\.instructure$/, '') // Remove instructure suffix
        .split('.')[0]; // Take first part if still has dots

      // Convert to title case
      universityName = universityName
        .split(/[-_]/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

      return universityName || 'University Name';
    } catch (error) {
      console.error('Error extracting university name from URL:', error);
      return 'University Name';
    }
  }

  /**
   * Get professor name from course data
   * Checks teachers array first, then falls back to instructor_name
   * @param {Object} courseData - Course data from Firebase
   * @returns {string} Professor name or fallback
   */
  getProfessorName(courseData) {
    if (!courseData) {
      return 'Professor Name';
    }

    // First check the teachers array (most reliable)
    if (courseData.teachers && Array.isArray(courseData.teachers) && courseData.teachers.length > 0) {
      const teacher = courseData.teachers[0];
      if (teacher.display_name) {
        return teacher.display_name;
      }
      if (teacher.name) {
        return teacher.name;
      }
    }

    // Fallback to instructor_name field
    if (courseData.instructor_name) {
      return courseData.instructor_name;
    }

    // Final fallback
    return 'Professor Name';
  }

  /**
   * Create header content based on format
   * @param {string} format - Format type
   * @param {Object} assignmentData - Assignment data
   * @param {string} userName - User's name
   * @param {Object} courseData - Course data
   * @param {string} canvasUrl - Canvas URL for university name extraction
   * @returns {Array} Header content
   */
  async createHeaderContent(format, assignmentData, userName, courseData, canvasUrl = null, uid = null) {
    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    switch (format) {
      case 'MLA':
        // Get user name from Firebase if not provided
        let displayUserName = userName;
        if (!displayUserName && uid) {
          displayUserName = await firebaseService.getValidUserName(uid);
        }

        return [
          { text: displayUserName || 'Student Name' },
          { text: this.getProfessorName(courseData) },
          { text: courseData.name || 'Course Name' },
          { text: currentDate },
          { text: '' }, // Empty line
          { text: assignmentData.name || 'Assignment Title', bold: true, alignment: 'CENTER' },
          { text: '' } // Empty line
        ];

      case 'APA':
        const universityName = this.extractUniversityName(canvasUrl);

        // Get user name from Firebase if not provided
        let displayUserNameAPA = userName;
        if (!displayUserNameAPA && uid) {
          displayUserNameAPA = await firebaseService.getValidUserName(uid);
        }

        // Get professor name using helper function
        const professorName = this.getProfessorName(courseData);

        return [
          { text: '', spaceAbove: 72 }, // 4 additional spacings above title (72pt = 1 inch)
          { text: assignmentData.name || 'Assignment Title', bold: true, alignment: 'CENTER' },
          { text: '', spaceAbove: 12 }, // Spacing between title and student name
          { text: displayUserNameAPA || 'Student Name', alignment: 'CENTER' },
          { text: universityName, alignment: 'CENTER' },
          { text: courseData.name || 'Course Name', alignment: 'CENTER' },
          { text: professorName, alignment: 'CENTER' },
          { text: currentDate, alignment: 'CENTER' },
          { text: '' } // Empty line
        ];

      case 'Chicago':
        // Chicago style: Title 1/3 down, student info 2/3 down
        const chicagoContent = [];

        // Get user name from Firebase if not provided
        let displayUserNameChicago = userName;
        if (!displayUserNameChicago && uid) {
          displayUserNameChicago = await firebaseService.getValidUserName(uid);
        }

        // Add spacing to position title 1/3 down the page (approximately 7-9 empty lines)
        for (let i = 0; i < 7; i++) {
          chicagoContent.push({ text: '' });
        }

        // Title and subtitle (center-aligned, title in bold)
        const assignmentTitle = assignmentData.name || 'Assignment Title';
        // Check if there's a subtitle (look for colon in title)
        const titleParts = assignmentTitle.split(':');
        if (titleParts.length > 1) {
          // Title with subtitle
          chicagoContent.push({
            text: titleParts[0].trim() + ':',
            bold: true,
            alignment: 'CENTER'
          });
          chicagoContent.push({
            text: titleParts.slice(1).join(':').trim(),
            alignment: 'CENTER'
          });
        } else {
          // Title only
          chicagoContent.push({
            text: assignmentTitle,
            bold: true,
            alignment: 'CENTER'
          });
        }

        // Add spacing to position student info 2/3 down the page (approximately 8-10 more empty lines)
        for (let i = 0; i < 8; i++) {
          chicagoContent.push({ text: '' });
        }

        // Student information (center-aligned)
        chicagoContent.push({ text: displayUserNameChicago || 'Student Name', alignment: 'CENTER' });
        chicagoContent.push({ text: courseData.name || 'Course Name', alignment: 'CENTER' });

        // Get professor name using helper function
        const chicagoProfessorName = this.getProfessorName(courseData);
        chicagoContent.push({ text: chicagoProfessorName, alignment: 'CENTER' });
        chicagoContent.push({ text: currentDate, alignment: 'CENTER' });

        // Add some empty lines at the end
        chicagoContent.push({ text: '' });
        chicagoContent.push({ text: '' });

        return chicagoContent;

      default:
        return await this.createHeaderContent('MLA', assignmentData, userName, courseData, canvasUrl);
    }
  }

  /**
   * Create Google Doc for assignment
   * @param {string} uid - User ID
   * @param {string} assignmentId - Assignment ID
   * @param {string} format - Format type (MLA, APA, Chicago)
   * @param {string} userName - User's name (optional, will prompt if not provided)
   * @returns {Promise<Object>} Document creation result
   */
  async createAssignmentDoc(uid, assignmentId, format = 'MLA', userName = null) {
    try {
      console.log('Google service: Creating assignment doc for uid:', uid, 'assignmentId:', assignmentId, 'format:', format);

      // Get assignment data from Firebase
      console.log('Fetching assignment data from path:', `users/${uid}/assignments/${assignmentId}`);
      let assignmentDoc, assignmentData;
      try {
        assignmentDoc = await db.collection('users').doc(uid).collection('assignments').doc(assignmentId).get();
        if (!assignmentDoc.exists) {
          console.error('Assignment not found in Firestore:', assignmentId);
          throw new Error(`Assignment not found: ${assignmentId}`);
        }
        assignmentData = assignmentDoc.data();
        console.log('Assignment data found:', assignmentData?.name || 'No name');
      } catch (error) {
        console.error('Error fetching assignment data:', error);
        throw new Error(`Failed to fetch assignment data: ${error.message}`);
      }

      // Get course data
      let courseDoc, courseData;
      try {
        courseDoc = await db.collection('users').doc(uid).collection('courses').doc(assignmentData.course_id.toString()).get();
        if (!courseDoc.exists) {
          throw new Error(`Course not found for assignment: ${assignmentId}`);
        }
        courseData = courseDoc.data();
        console.log('Course data found:', courseData?.name || 'No name');
      } catch (error) {
        console.error('Error fetching course data:', error);
        throw new Error(`Failed to fetch course data: ${error.message}`);
      }

      // Get user's name from settings if not provided
      if (!userName) {
        userName = await firebaseService.getValidUserName(uid);
        if (!userName) {
          throw new Error('USER_NAME_REQUIRED');
        }
      }

      // Get or create class folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      let classFolderId;
      try {
        classFolderId = await this.createOrGetClassFolder(uid, assignmentData.course_id.toString(), courseData.name, semester);
      } catch (error) {
        console.error('Error creating class folder:', error);
        throw new Error(`Failed to create class folder: ${error.message}`);
      }

      // Refresh token if needed
      try {
        await this.refreshTokenIfNeeded(uid);
      } catch (error) {
        console.error('Error refreshing Google tokens:', error);
        throw new Error(`Google authentication failed: ${error.message}`);
      }

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document
      const docTitle = `${assignmentData.name} - ${format}`;
      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      console.log('Document creation response keys:', Object.keys(doc.data));
      console.log('Document ID from documentId field:', doc.data.documentId);

      // Try different possible locations for the document ID
      const documentId = doc.data.documentId || doc.data.id || doc.documentId;
      console.log('Final extracted documentId:', documentId);

      // Move document to class folder
      await drive.files.update({
        fileId: documentId,
        addParents: classFolderId,
        fields: 'id, parents'
      });

      // Get Canvas URL for university name extraction
      let canvasUrl = null;
      try {
        const credentials = await firebaseService.getCanvasCredentials(uid);
        canvasUrl = credentials.canvasUrl;
      } catch (error) {
        console.warn('Could not get Canvas URL for university name:', error.message);
      }

      // Get template formatting
      const template = this.getAssignmentTemplate(format);

      // Create header content
      const headerContent = await this.createHeaderContent(format, assignmentData, userName, courseData, canvasUrl, uid);

      // Build document content
      const requests = [];

      // Set document margins and formatting
      requests.push({
        updateDocumentStyle: {
          documentStyle: {
            marginTop: { magnitude: template.marginTop, unit: 'PT' },
            marginBottom: { magnitude: template.marginBottom, unit: 'PT' },
            marginLeft: { magnitude: template.marginLeft, unit: 'PT' },
            marginRight: { magnitude: template.marginRight, unit: 'PT' }
          },
          fields: 'marginTop,marginBottom,marginLeft,marginRight'
        }
      });

      // Note: Page numbers can be added manually in Google Docs
      // Go to Insert → Page numbers to add automatic page numbering
      // The Google Docs REST API has limitations for automatic page number insertion

      // Insert header content
      let insertIndex = 1;
      for (const content of headerContent) {
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: content.text + '\n'
          }
        });

        // Apply formatting to all text (not just bold) - only if text is not empty
        if (content.text.length > 0) {
          requests.push({
            updateTextStyle: {
              range: {
                startIndex: insertIndex,
                endIndex: insertIndex + content.text.length
              },
              textStyle: {
                bold: content.bold || false,
                fontSize: { magnitude: template.fontSize, unit: 'PT' },
                weightedFontFamily: { fontFamily: template.fontFamily }
              },
              fields: 'bold,fontSize,weightedFontFamily'
            }
          });
        }

        // Apply paragraph formatting (alignment and line spacing)
        const paragraphStyle = {
          alignment: content.alignment || 'START',
          lineSpacing: template.lineSpacing, // 200 = 200% = double spacing
          spaceAbove: {
            magnitude: content.spaceAbove || 0,
            unit: 'PT'
          },
          spaceBelow: {
            magnitude: content.spaceBelow || 0,
            unit: 'PT'
          }
        };

        requests.push({
          updateParagraphStyle: {
            range: {
              startIndex: insertIndex,
              endIndex: insertIndex + content.text.length + 1
            },
            paragraphStyle,
            fields: 'alignment,lineSpacing,spaceAbove,spaceBelow'
          }
        });

        insertIndex += content.text.length + 1;
      }

      // Apply all formatting
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId: documentId,
          resource: { requests }
        });
      }

      // Add page numbers using Apps Script (hybrid approach)
      let pageNumberResult = null;
      if (documentId && typeof documentId === 'string' && documentId.length > 0) {
        try {
          console.log('Calling Apps Script with documentId:', documentId, 'userName:', userName, 'format:', format);
          pageNumberResult = await appsScriptService.addPageNumbers(documentId, userName, format);
          if (pageNumberResult.success) {
            console.log('Page numbers added successfully via Apps Script');
          } else if (!pageNumberResult.skipped) {
            console.warn('Failed to add page numbers:', pageNumberResult.error);
          }
        } catch (error) {
          console.error('Error adding page numbers via Apps Script:', error);
        }
      } else {
        console.error('Invalid document ID for page numbers:', documentId);
        pageNumberResult = {
          success: false,
          error: 'Invalid document ID',
          skipped: false
        };
      }

      return {
        success: true,
        documentId,
        documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
        title: docTitle,
        pageNumbers: pageNumberResult ? {
          added: pageNumberResult.success,
          error: pageNumberResult.error || null,
          skipped: pageNumberResult.skipped || false
        } : null
      };
    } catch (error) {
      console.error('Error creating assignment document:', error);
      throw error;
    }
  }

  /**
   * Create Google Doc for class notes
   * @param {string} uid - User ID
   * @param {string} classId - Class ID
   * @param {string} userName - User's name (optional, will prompt if not provided)
   * @returns {Promise<Object>} Document creation result
   */
  async createClassNotesDoc(uid, classId, userName = null) {
    try {
      console.log('Google service: Creating notes doc for uid:', uid, 'classId:', classId);

      // Get course data
      const classIdStr = classId.toString();
      console.log('Fetching course data from path:', `users/${uid}/courses/${classIdStr}`);
      const courseDoc = await db.collection('users').doc(uid).collection('courses').doc(classIdStr).get();
      if (!courseDoc.exists) {
        console.error('Course not found in Firestore:', classId);
        throw new Error(`Course not found: ${classId}`);
      }
      const courseData = courseDoc.data();
      console.log('Course data found:', courseData?.name || 'No name');

      // Get user's name from settings if not provided
      if (!userName) {
        userName = await firebaseService.getValidUserName(uid);
        if (!userName) {
          throw new Error('USER_NAME_REQUIRED');
        }
      }

      // Get or create class notes folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      const notesFolderId = await this.createOrGetClassNotesFolder(uid, classIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document with current date
      const currentDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const docTitle = `${courseData.name} - Notes - ${currentDate}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: notesFolderId,
        fields: 'id, parents'
      });

      // Build document content
      const requests = [];

      // Set document margins
      requests.push({
        updateDocumentStyle: {
          documentStyle: {
            marginTop: { magnitude: 72, unit: 'PT' },
            marginBottom: { magnitude: 72, unit: 'PT' },
            marginLeft: { magnitude: 72, unit: 'PT' },
            marginRight: { magnitude: 72, unit: 'PT' }
          },
          fields: 'marginTop,marginBottom,marginLeft,marginRight'
        }
      });

      // Insert header content
      let insertIndex = 1;
      const headerContent = [
        { text: `${courseData.name} - Class Notes`, bold: true, alignment: 'CENTER' },
        { text: currentDate, alignment: 'CENTER' },
        { text: userName },
        { text: this.getProfessorName(courseData) },
        { text: '' }, // Empty line
        { text: 'Notes:', bold: true },
        { text: '' } // Empty line
      ];

      for (const content of headerContent) {
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: content.text + '\n'
          }
        });

        // Apply formatting to all text - only if text is not empty
        if (content.text.length > 0) {
          requests.push({
            updateTextStyle: {
              range: {
                startIndex: insertIndex,
                endIndex: insertIndex + content.text.length
              },
              textStyle: {
                bold: content.bold || false,
                fontSize: { magnitude: 12, unit: 'PT' },
                weightedFontFamily: { fontFamily: 'Times New Roman' }
              },
              fields: 'bold,fontSize,weightedFontFamily'
            }
          });
        }

        // Apply paragraph formatting (alignment and line spacing)
        requests.push({
          updateParagraphStyle: {
            range: {
              startIndex: insertIndex,
              endIndex: insertIndex + content.text.length + 1
            },
            paragraphStyle: {
              alignment: content.alignment || 'START',
              lineSpacing: 200, // 200% = double spacing
              spaceAbove: {
                magnitude: 0,
                unit: 'PT'
              },
              spaceBelow: {
                magnitude: 0,
                unit: 'PT'
              }
            },
            fields: 'alignment,lineSpacing,spaceAbove,spaceBelow'
          }
        });

        insertIndex += content.text.length + 1;
      }

      // Apply all formatting
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId: documentId,
          resource: { requests }
        });
      }

      // Add page numbers using Apps Script (hybrid approach)
      let pageNumberResult = null;
      try {
        pageNumberResult = await appsScriptService.addPageNumbers(documentId, userName, 'MLA');
        if (pageNumberResult.success) {
          console.log('Page numbers added successfully to notes document via Apps Script');
        } else if (!pageNumberResult.skipped) {
          console.warn('Failed to add page numbers to notes document:', pageNumberResult.error);
        }
      } catch (error) {
        console.error('Error adding page numbers to notes document via Apps Script:', error);
      }

      return {
        success: true,
        documentId,
        documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
        title: docTitle,
        pageNumbers: pageNumberResult ? {
          added: pageNumberResult.success,
          error: pageNumberResult.error || null,
          skipped: pageNumberResult.skipped || false
        } : null
      };
    } catch (error) {
      console.error('Error creating class notes document:', error);
      console.error('Error type:', typeof error);
      console.error('Error constructor:', error.constructor.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      console.error('Error keys:', Object.keys(error));

      // Ensure we always throw a proper Error object
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error(`Unknown error creating notes document: ${JSON.stringify(error)}`);
      }
    }
  }

  /**
   * Create Google Doc for outline
   * @param {string} uid - User ID
   * @param {Object} outline - Outline data
   * @param {string} courseId - Course ID
   * @param {string} assignmentId - Assignment ID (optional)
   * @returns {Promise<Object>} Document creation result
   */
  async createOutlineDoc(uid, outline, courseId, assignmentId = null) {
    try {
      console.log('Google service: Creating outline doc for uid:', uid, 'courseId:', courseId, 'assignmentId:', assignmentId);

      // Get Canvas credentials from Firebase
      const canvasCredentials = await firebaseService.getCanvasCredentials(uid);
      if (!canvasCredentials) {
        throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
      }

      // Get course data from Canvas API (same as guided notes)
      const courseData = await canvasService.getCourseById(uid, courseId, {
        canvasUrl: canvasCredentials.canvasUrl,
        canvasApiKey: canvasCredentials.canvasApiKey
      });
      if (!courseData) {
        throw new Error(`Course with ID ${courseId} not found`);
      }

      console.log('Course data:', courseData);

      // Get assignment data if assignmentId is provided
      let assignmentData = null;
      if (assignmentId) {
        assignmentData = await firebaseService.getAssignmentData(uid, assignmentId);
        if (!assignmentData) {
          throw new Error(`Assignment with ID ${assignmentId} not found`);
        }
      }

      // Get or create semester folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }
      console.log('Using semester:', semester);

      // Save to class notes folder (same as guided notes)
      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title
      let docTitle;
      if (assignmentId && assignmentData) {
        docTitle = `${assignmentData.name} - Outline`;
      } else {
        docTitle = `${courseData.name} - ${outline.title} - Outline`;
      }

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to appropriate folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Build document content
      const requests = [];

      // Set document margins
      requests.push({
        updateDocumentStyle: {
          documentStyle: {
            marginTop: { magnitude: 72, unit: 'PT' },
            marginBottom: { magnitude: 72, unit: 'PT' },
            marginLeft: { magnitude: 72, unit: 'PT' },
            marginRight: { magnitude: 72, unit: 'PT' }
          },
          fields: 'marginTop,marginBottom,marginLeft,marginRight'
        }
      });

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Create content array
      const content = [];

      // Get professor name
      const professorName = this.getProfessorName(courseData);

      // User name header
      if (userName) {
        content.push({ text: userName, bold: true, fontSize: 12 });
      }

      // Professor name header
      if (professorName && professorName !== 'Professor Name') {
        content.push({ text: professorName, bold: true, fontSize: 12 });
      }

      // Title
      content.push({ text: outline.title, bold: true, fontSize: 16, alignment: 'CENTER' });
      content.push({ text: '' }); // Empty line

      // Course and assignment info
      if (assignmentId && assignmentData) {
        content.push({ text: `Assignment: ${assignmentData.name}`, bold: true });
      }
      content.push({ text: `Course: ${courseData.name}`, bold: true });
      content.push({ text: `Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}` });
      content.push({ text: '' }); // Empty line

      // Introduction
      if (outline.introduction && outline.introduction.trim()) {
        content.push({ text: 'I. Introduction', bold: true });
        content.push({ text: outline.introduction });
        content.push({ text: '' }); // Empty line
      }

      // Thesis Statement
      if (outline.thesis && outline.thesis.trim()) {
        content.push({ text: 'II. Thesis Statement', bold: true });
        content.push({ text: outline.thesis });
        content.push({ text: '' }); // Empty line
      }

      // Main Points
      if (outline.points && outline.points.length > 0) {
        content.push({ text: 'III. Main Points', bold: true });
        content.push({ text: '' }); // Empty line

        outline.points.forEach((point, index) => {
          if (point.text && point.text.trim()) {
            // Main point
            content.push({ text: `${index + 1}. ${point.text}`, bold: true });

            // Subpoints
            if (point.subpoints && point.subpoints.length > 0) {
              point.subpoints.forEach((subpoint, subIndex) => {
                if (subpoint.text && subpoint.text.trim()) {
                  content.push({ text: `   ${String.fromCharCode(97 + subIndex)}. ${subpoint.text}` });
                }
              });
            }
            content.push({ text: '' }); // Empty line after each main point
          }
        });
      }

      // Conclusion
      if (outline.conclusion && outline.conclusion.trim()) {
        content.push({ text: 'IV. Conclusion', bold: true });
        content.push({ text: outline.conclusion });
      }

      // Insert content
      let insertIndex = 1;
      for (const item of content) {
        // Insert text
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: item.text + '\n'
          }
        });

        // Apply text formatting
        if (item.bold || item.fontSize) {
          const textStyle = {};
          if (item.bold) textStyle.bold = true;
          if (item.fontSize) textStyle.fontSize = { magnitude: item.fontSize, unit: 'PT' };

          requests.push({
            updateTextStyle: {
              range: {
                startIndex: insertIndex,
                endIndex: insertIndex + item.text.length
              },
              textStyle,
              fields: Object.keys(textStyle).join(',')
            }
          });
        }

        // Apply paragraph formatting
        const paragraphStyle = {
          alignment: item.alignment || 'START',
          lineSpacing: 200, // 200% = double spacing
          spaceAbove: { magnitude: 0, unit: 'PT' },
          spaceBelow: { magnitude: 0, unit: 'PT' }
        };

        requests.push({
          updateParagraphStyle: {
            range: {
              startIndex: insertIndex,
              endIndex: insertIndex + item.text.length + 1
            },
            paragraphStyle,
            fields: 'alignment,lineSpacing,spaceAbove,spaceBelow'
          }
        });

        insertIndex += item.text.length + 1;
      }

      // Apply all formatting
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId: documentId,
          resource: { requests }
        });
      }

      return {
        success: true,
        documentId,
        documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
        title: docTitle
      };
    } catch (error) {
      console.error('Error creating outline document:', error);
      throw error;
    }
  }

  /**
   * Create guided notes document and save to Google Drive
   * @param {string} uid - User ID
   * @param {Object} notesData - Guided notes data
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Document creation result
   */
  async createGuidedNotesDoc(uid, notesData, courseId) {
    try {
      console.log('Creating guided notes document for user:', uid, 'course:', courseId);

      // Get Canvas credentials from Firebase
      const canvasCredentials = await firebaseService.getCanvasCredentials(uid);
      if (!canvasCredentials) {
        throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
      }

      // Get course data
      const courseData = await canvasService.getCourseById(uid, courseId, {
        canvasUrl: canvasCredentials.canvasUrl,
        canvasApiKey: canvasCredentials.canvasApiKey
      });
      if (!courseData) {
        throw new Error(`Course with ID ${courseId} not found`);
      }

      console.log('Course data:', courseData);

      // Get or create class notes folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }
      console.log('Using semester:', semester);

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title using the provided title or fallback
      const docTitle = notesData.title || `${courseData.name} - ${notesData.template} Notes - ${new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with guided notes content
      await this.formatGuidedNotesDocument(docs, documentId, notesData, courseData.name, uid, courseData);

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Guided notes document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Guided notes document created successfully'
      };
    } catch (error) {
      console.error('Error creating guided notes document:', error);
      throw error;
    }
  }

  /**
   * Create math notes document with LaTeX support and save to Google Drive
   * @param {string} uid - User ID
   * @param {Object} notesData - Math notes data
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Document creation result
   */
  async createMathNotesDoc(uid, notesData, courseId) {
    try {
      console.log('Creating math notes document for user:', uid, 'course:', courseId);

      // Get Canvas credentials from Firebase
      const canvasCredentials = await firebaseService.getCanvasCredentials(uid);
      if (!canvasCredentials) {
        throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
      }

      // Get course data
      const courseData = await canvasService.getCourseById(uid, courseId, {
        canvasUrl: canvasCredentials.canvasUrl,
        canvasApiKey: canvasCredentials.canvasApiKey
      });
      if (!courseData) {
        throw new Error(`Course with ID ${courseId} not found`);
      }

      console.log('Course data:', courseData);

      // Get or create class notes folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }
      console.log('Using semester:', semester);

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title using the provided title or fallback
      const docTitle = notesData.title || `${courseData.name} - ${notesData.template} - ${new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with math notes content
      await this.formatMathNotesDocument(docs, documentId, notesData, courseData.name, uid, courseData);

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Math notes document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Math notes document created successfully'
      };
    } catch (error) {
      console.error('Error creating math notes document:', error);
      throw error;
    }
  }

  /**
   * Create Google Doc for timeline
   * @param {string} uid - User ID
   * @param {Object} timeline - Timeline data
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Document creation result
   */
  async createTimelineDoc(uid, timeline, courseId) {
    try {
      console.log('Google service: Creating timeline doc for uid:', uid, 'courseId:', courseId);

      // Get user data from Firebase
      const userData = await firebaseService.getUserData(uid);
      if (!userData) {
        throw new Error('User not found');
      }

      // Get course data
      const courseData = await firebaseService.getCourseData(uid, courseId);
      if (!courseData) {
        throw new Error('Course not found');
      }

      console.log('Course data:', courseData);

      // Get or create class notes folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title
      const docTitle = `${courseData.name} - ${timeline.title} - Timeline`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Build document content
      const requests = [];

      // Set document margins
      requests.push({
        updateDocumentStyle: {
          documentStyle: {
            marginTop: { magnitude: 72, unit: 'PT' },
            marginBottom: { magnitude: 72, unit: 'PT' },
            marginLeft: { magnitude: 72, unit: 'PT' },
            marginRight: { magnitude: 72, unit: 'PT' }
          },
          fields: 'marginTop,marginBottom,marginLeft,marginRight'
        }
      });

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Get professor name
      const professorName = this.getProfessorName(courseData);

      // Create content array
      const content = [];

      // User name header
      if (userName) {
        content.push({ text: userName, bold: true, fontSize: 12 });
      }

      // Professor name header
      if (professorName && professorName !== 'Professor Name') {
        content.push({ text: professorName, bold: true, fontSize: 12 });
      }

      // Title
      content.push({ text: timeline.title, bold: true, fontSize: 16, alignment: 'CENTER' });
      content.push({ text: '' }); // Empty line

      // Course info
      content.push({ text: `Course: ${courseData.name} (${courseData.code})`, bold: true });
      content.push({ text: '' }); // Empty line

      // Description if provided
      if (timeline.description && timeline.description.trim()) {
        content.push({ text: timeline.description });
        content.push({ text: '' }); // Empty line
      }

      // Timeline events
      content.push({ text: 'Timeline Events', bold: true, fontSize: 14 });
      content.push({ text: '' }); // Empty line

      // Sort events by date
      const sortedEvents = [...timeline.events].sort((a, b) => {
        if (!a.date || !b.date) return 0;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });

      sortedEvents.forEach((event, index) => {
        // Event number and title
        content.push({ text: `${index + 1}. ${event.title}`, bold: true });

        // Date
        if (event.date) {
          const formattedDate = new Date(event.date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
          content.push({ text: `Date: ${formattedDate}` });
        }

        // Location
        if (event.location && event.location.trim()) {
          content.push({ text: `Location: ${event.location}` });
        }

        // Category
        if (event.category && event.category.trim()) {
          content.push({ text: `Category: ${event.category}` });
        }

        // Description
        if (event.description && event.description.trim()) {
          content.push({ text: `Description: ${event.description}` });
        }

        content.push({ text: '' }); // Empty line between events
      });

      // Insert all content
      let insertIndex = 1;
      for (const item of content) {
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: item.text + '\n'
          }
        });

        // Apply text formatting
        if (item.bold || item.fontSize) {
          const textStyle = {};
          if (item.bold) textStyle.bold = true;
          if (item.fontSize) textStyle.fontSize = { magnitude: item.fontSize, unit: 'PT' };

          requests.push({
            updateTextStyle: {
              range: {
                startIndex: insertIndex,
                endIndex: insertIndex + item.text.length
              },
              textStyle,
              fields: Object.keys(textStyle).join(',')
            }
          });
        }

        // Apply paragraph formatting
        const paragraphStyle = {
          alignment: item.alignment || 'START',
          lineSpacing: 200, // 200% = double spacing
          spaceAbove: { magnitude: 0, unit: 'PT' },
          spaceBelow: { magnitude: 0, unit: 'PT' }
        };

        requests.push({
          updateParagraphStyle: {
            range: {
              startIndex: insertIndex,
              endIndex: insertIndex + item.text.length + 1
            },
            paragraphStyle,
            fields: 'alignment,lineSpacing,spaceAbove,spaceBelow'
          }
        });

        insertIndex += item.text.length + 1;
      }

      // Apply all formatting
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId: documentId,
          resource: { requests }
        });
      }

      return {
        success: true,
        documentId,
        documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
        title: docTitle
      };

    } catch (error) {
      console.error('Error creating timeline document:', error);
      throw error;
    }
  }

  /**
   * Create Google Doc for study guide
   * @param {string} uid - User ID
   * @param {Object} studyGuide - Study guide data
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Document creation result
   */
  async createStudyGuideDoc(uid, studyGuide, courseId) {
    try {
      console.log('Google service: Creating study guide doc for uid:', uid, 'courseId:', courseId);

      // Get Canvas credentials from Firebase
      const canvasCredentials = await firebaseService.getCanvasCredentials(uid);
      if (!canvasCredentials) {
        throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
      }

      // Get course data from Canvas API (same as guided notes)
      const courseData = await canvasService.getCourseById(uid, courseId, {
        canvasUrl: canvasCredentials.canvasUrl,
        canvasApiKey: canvasCredentials.canvasApiKey
      });
      if (!courseData) {
        throw new Error(`Course with ID ${courseId} not found`);
      }

      console.log('Course data:', courseData);

      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      console.log('Using semester:', semester);

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title
      const docTitle = `${courseData.name} - ${studyGuide.title} - Study Guide`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with study guide content
      await this.formatStudyGuideDocument(docs, documentId, studyGuide, courseData.name, uid, courseData);

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Study guide document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Study guide document created successfully'
      };

    } catch (error) {
      console.error('Error creating study guide document:', error);
      throw error;
    }
  }

  /**
   * Format guided notes document with structured content
   * @param {Object} docs - Google Docs API client
   * @param {string} documentId - Document ID
   * @param {Object} notesData - Notes data with template and content
   * @param {string} courseName - Course name
   * @param {string} uid - User ID for retrieving user name
   * @param {Object} courseData - Course data for professor name
   */
  async formatGuidedNotesDocument(docs, documentId, notesData, courseName, uid, courseData = null) {
    try {
      const requests = [];

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Get professor name
      const professorName = courseData ? this.getProfessorName(courseData) : null;

      // Add header with user name, professor name, and title
      let headerText = '';
      let currentIndex = 1;

      if (userName) {
        headerText += `${userName}\n`;
      }
      if (professorName && professorName !== 'Professor Name') {
        headerText += `${professorName}\n`;
      }

      // Define the title text (course name and topic)
      const titleText = notesData.topic ? `${courseName} - ${notesData.topic}` : courseName;
      headerText += `${titleText}\n\n`;

      requests.push({
        insertText: {
          location: { index: 1 },
          text: headerText
        }
      });

      // Format user name if present
      if (userName) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + userName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += userName.length + 1; // +1 for newline
      }

      // Format professor name if present
      if (professorName && professorName !== 'Professor Name') {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + professorName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += professorName.length + 1; // +1 for newline
      }

      // Format title (course name and topic)
      requests.push({
        updateTextStyle: {
          range: { startIndex: currentIndex, endIndex: currentIndex + titleText.length },
          textStyle: {
            bold: true,
            fontSize: { magnitude: 16, unit: 'PT' }
          },
          fields: 'bold,fontSize'
        }
      });

      // Start content right after title
      let contentIndex = currentIndex + titleText.length + 2; // +2 for the two newlines after title

      // New dynamic block structure
      if (notesData.blocks && notesData.blocks.length > 0) {
        // Sort blocks by order
        const sortedBlocks = notesData.blocks.sort((a, b) => (a.order || 0) - (b.order || 0));

        for (const block of sortedBlocks) {
          // Add block type indicator and title
          const icon = this.getGuidedNoteBlockTypeIcon(block.type);
          const blockHeader = icon ? `${icon} ${block.title}\n` : `${block.title}\n`;
          requests.push({
            insertText: {
              location: { index: contentIndex },
              text: blockHeader
            }
          });

          // Format block header as bold with color
          const blockColor = this.getGuidedNoteBlockTypeColor(block.type);
          requests.push({
            updateTextStyle: {
              range: { startIndex: contentIndex, endIndex: contentIndex + blockHeader.length - 1 },
              textStyle: {
                bold: true,
                fontSize: { magnitude: 14, unit: 'PT' },
                foregroundColor: { color: { rgbColor: blockColor } }
              },
              fields: 'bold,fontSize,foregroundColor'
            }
          });

          contentIndex += blockHeader.length;

          // Add block content
          if (block.content && block.content.trim()) {
            const content = block.content + '\n\n';
            requests.push({
              insertText: {
                location: { index: contentIndex },
                text: content
              }
            });

            contentIndex += content.length;
          } else {
            // Add placeholder text for empty blocks
            const placeholder = `[Enter ${block.type} content here]\n\n`;
            requests.push({
              insertText: {
                location: { index: contentIndex },
                text: placeholder
              }
            });

            // Style placeholder text
            requests.push({
              updateTextStyle: {
                range: { startIndex: contentIndex, endIndex: contentIndex + placeholder.length - 2 },
                textStyle: {
                  italic: true,
                  foregroundColor: { color: { rgbColor: { red: 0.6, green: 0.6, blue: 0.6 } } }
                },
                fields: 'italic,foregroundColor'
              }
            });

            contentIndex += placeholder.length;
          }
        }
      } else {
        // Backward compatibility: old template-based structure
        if (notesData.template === 'Cornell Notes') {
          contentIndex = await this.addCornellNotesFormat(requests, contentIndex, notesData);
        } else if (notesData.template === 'Outline Format') {
          contentIndex = await this.addOutlineFormat(requests, contentIndex, notesData);
        } else if (notesData.template === 'Topic-Based') {
          contentIndex = await this.addTopicBasedFormat(requests, contentIndex, notesData);
        } else if (notesData.template === 'Q&A Format') {
          contentIndex = await this.addQAFormat(requests, contentIndex, notesData);
        }
      }

      // Execute all formatting requests
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId,
          resource: { requests }
        });
      }
    } catch (error) {
      console.error('Error formatting guided notes document:', error);
      throw error;
    }
  }

  /**
   * Format math notes document with LaTeX-friendly content
   * @param {Object} docs - Google Docs API client
   * @param {string} documentId - Document ID
   * @param {Object} notesData - Math notes data with template and content
   * @param {string} courseName - Course name
   * @param {string} uid - User ID for file uploads and user name retrieval
   * @param {Object} courseData - Course data for professor name
   */
  async formatMathNotesDocument(docs, documentId, notesData, courseName, uid, courseData = null) {
    try {
      const requests = [];

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Get professor name
      const professorName = courseData ? this.getProfessorName(courseData) : null;

      // Add header with user name, professor name, and title
      let headerText = '';
      let currentIndex = 1;

      if (userName) {
        headerText += `${userName}\n`;
      }
      if (professorName && professorName !== 'Professor Name') {
        headerText += `${professorName}\n`;
      }
      headerText += notesData.topic ? `${courseName} - ${notesData.topic}\n\n` : `${courseName}\n\n`;

      requests.push({
        insertText: {
          location: { index: 1 },
          text: headerText
        }
      });

      // Format user name if present
      if (userName) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + userName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += userName.length + 1; // +1 for newline
      }

      // Format professor name if present
      if (professorName && professorName !== 'Professor Name') {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + professorName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += professorName.length + 1; // +1 for newline
      }

      // Define title text for formatting and content positioning
      const titleText = notesData.topic ? `${courseName} - ${notesData.topic}` : courseName;

      // Format title (course name and topic)
      const titleStartIndex = headerText.lastIndexOf(titleText);
      if (titleStartIndex !== -1) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: titleStartIndex + 1, endIndex: titleStartIndex + 1 + titleText.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 16, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
      }

      // Start content right after header
      let contentIndex = headerText.length + 1;

      // Add blocks with their content (new dynamic block structure)
      if (notesData.blocks && notesData.blocks.length > 0) {
        // Sort blocks by order
        const sortedBlocks = notesData.blocks.sort((a, b) => (a.order || 0) - (b.order || 0));

        for (const block of sortedBlocks) {
          // Add block type indicator and title
          const icon = this.getBlockTypeIcon(block.type);
          const blockHeader = icon ? `${icon} ${block.title}\n` : `${block.title}\n`;
          requests.push({
            insertText: {
              location: { index: contentIndex },
              text: blockHeader
            }
          });

          // Format block header as bold with color
          const blockColor = this.getBlockTypeColor(block.type);
          requests.push({
            updateTextStyle: {
              range: { startIndex: contentIndex, endIndex: contentIndex + blockHeader.length - 1 },
              textStyle: {
                bold: true,
                fontSize: { magnitude: 14, unit: 'PT' },
                foregroundColor: { color: { rgbColor: blockColor } }
              },
              fields: 'bold,fontSize,foregroundColor'
            }
          });

          contentIndex += blockHeader.length;

          // Handle photo blocks specially
          if (block.type === 'photo' && block.imageUrl) {
            // Use the best URL for image insertion (directUrl for better PNG support, fallback to imageUrl)
            const imageUri = block.directUrl || block.imageUrl;

            // Insert image
            requests.push({
              insertInlineImage: {
                location: { index: contentIndex },
                uri: imageUri,
                objectSize: {
                  height: { magnitude: 300, unit: 'PT' },
                  width: { magnitude: 400, unit: 'PT' }
                }
              }
            });

            contentIndex += 1; // Images take 1 character space

            // Add description/caption if provided
            if (block.content && block.content.trim()) {
              const caption = `\n${block.content}\n\n`;
              requests.push({
                insertText: {
                  location: { index: contentIndex },
                  text: caption
                }
              });

              // Style caption as italic
              requests.push({
                updateTextStyle: {
                  range: { startIndex: contentIndex + 1, endIndex: contentIndex + caption.length - 2 },
                  textStyle: {
                    italic: true,
                    fontSize: { magnitude: 10, unit: 'PT' }
                  },
                  fields: 'italic,fontSize'
                }
              });

              contentIndex += caption.length;
            } else {
              // Add some spacing after image
              requests.push({
                insertText: {
                  location: { index: contentIndex },
                  text: '\n\n'
                }
              });
              contentIndex += 2;
            }
          } else if (block.content && block.content.trim()) {
            // Handle regular text/math blocks with LaTeX rendering
            const newIndex = await this.processMathBlockContent(block, contentIndex, requests, uid);
            contentIndex = newIndex;
          } else {
            // Add placeholder text for empty blocks
            const placeholder = `[Enter ${block.type} content here]\n\n`;
            requests.push({
              insertText: {
                location: { index: contentIndex },
                text: placeholder
              }
            });

            // Style placeholder text
            requests.push({
              updateTextStyle: {
                range: { startIndex: contentIndex, endIndex: contentIndex + placeholder.length - 2 },
                textStyle: {
                  italic: true,
                  foregroundColor: { color: { rgbColor: { red: 0.6, green: 0.6, blue: 0.6 } } }
                },
                fields: 'italic,foregroundColor'
              }
            });

            contentIndex += placeholder.length;
          }
        }
      } else if (notesData.sections && notesData.sections.length > 0) {
        // Fallback for old section-based structure
        for (const section of notesData.sections) {
          // Add section title
          requests.push({
            insertText: {
              location: { index: contentIndex },
              text: `${section.title}\n`
            }
          });

          // Format section title as bold
          requests.push({
            updateTextStyle: {
              range: { startIndex: contentIndex, endIndex: contentIndex + section.title.length },
              textStyle: { bold: true, fontSize: { magnitude: 14, unit: 'PT' } },
              fields: 'bold,fontSize'
            }
          });

          contentIndex += section.title.length + 1;

          // Add section content
          if (section.content && section.content.trim()) {
            const content = section.content + '\n\n';
            requests.push({
              insertText: {
                location: { index: contentIndex },
                text: content
              }
            });

            // For math sections, use monospace font to preserve LaTeX formatting
            if (section.type === 'math' || section.type === 'mixed') {
              requests.push({
                updateTextStyle: {
                  range: { startIndex: contentIndex, endIndex: contentIndex + content.length - 2 },
                  textStyle: {
                    fontFamily: 'Courier New',
                    fontSize: { magnitude: 11, unit: 'PT' }
                  },
                  fields: 'fontFamily,fontSize'
                }
              });
            }

            contentIndex += content.length;
          }
        }
      }



      // Execute all formatting requests
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId,
          resource: { requests }
        });
      }
    } catch (error) {
      console.error('Error formatting math notes document:', error);
      throw error;
    }
  }

  /**
   * Process math block content with LaTeX rendering
   * @param {Object} block - Math block object
   * @param {number} contentIndex - Current content index
   * @param {Array} requests - Array of document requests
   * @param {string} uid - User ID
   * @returns {Promise<number>} New content index
   */
  async processMathBlockContent(block, contentIndex, requests, uid) {
    try {
      // Import LaTeX rendering service
      const LaTeXRenderService = require('./latexRenderService');
      const latexService = new LaTeXRenderService();

      // Process the content to extract and render LaTeX expressions
      const { processedContent, mathImages } = await latexService.processMathContent(block.content);

      let currentIndex = contentIndex;

      // Split content by math image placeholders and insert text/images alternately
      const parts = processedContent.split(/(\[MATH_IMAGE_\d+\])/);

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];

        if (part.match(/\[MATH_IMAGE_(\d+)\]/)) {
          // This is a math image placeholder
          const imageIndex = parseInt(part.match(/\[MATH_IMAGE_(\d+)\]/)[1]);
          const mathImage = mathImages[imageIndex];

          if (mathImage && mathImage.imageBuffer) {
            try {
              // Upload the math image to Google Drive
              const imageUrl = await latexService.uploadMathImage(
                mathImage.imageBuffer,
                mathImage.latex,
                this,
                uid
              );

              // Insert the image into the document
              requests.push({
                insertInlineImage: {
                  location: { index: currentIndex },
                  uri: imageUrl,
                  objectSize: {
                    height: { magnitude: mathImage.display ? 60 : 30, unit: 'PT' },
                    width: { magnitude: mathImage.display ? 200 : 100, unit: 'PT' }
                  }
                }
              });

              // Images don't add to text length, but we need to account for the insertion
              currentIndex += 1; // Google Docs counts inline objects as 1 character
            } catch (imageError) {
              console.error('Error inserting math image:', imageError);
              // Fallback: insert the original LaTeX text
              const fallbackText = mathImage.originalText;
              requests.push({
                insertText: {
                  location: { index: currentIndex },
                  text: fallbackText
                }
              });
              currentIndex += fallbackText.length;
            }
          }
        } else if (part.trim()) {
          // This is regular text content
          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: part
            }
          });
          currentIndex += part.length;
        }
      }

      // Add spacing after the block
      const spacing = '\n\n';
      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: spacing
        }
      });
      currentIndex += spacing.length;

      // Clean up the LaTeX service
      await latexService.closeBrowser();

      return currentIndex;

    } catch (error) {
      console.error('Error processing math block content:', error);

      // Fallback: insert raw content
      const blockContent = `${block.content}\n\n`;
      requests.push({
        insertText: {
          location: { index: contentIndex },
          text: blockContent
        }
      });
      return contentIndex + blockContent.length;
    }
  }

  /**
   * Get block type icon for display
   * @param {string} blockType - Block type
   * @returns {string} Icon character (empty string - no icons)
   */
  getBlockTypeIcon(blockType) {
    // Return empty string to remove all emojis from section headers
    return '';
  }

  /**
   * Get block type color for formatting
   * @param {string} blockType - Block type
   * @returns {Object} RGB color object
   */
  getBlockTypeColor(blockType) {
    const colors = {
      'definition': { red: 0.23, green: 0.51, blue: 0.96 }, // #3b82f6
      'equation': { red: 0.06, green: 0.73, blue: 0.51 },   // #10b981
      'text': { red: 0.42, green: 0.45, blue: 0.50 },       // #6b7280
      'concept': { red: 0.96, green: 0.61, blue: 0.07 },    // #f59e0b
      'example': { red: 0.55, green: 0.35, blue: 0.96 },    // #8b5cf6
      'proof': { red: 0.94, green: 0.27, blue: 0.27 },      // #ef4444
      'photo': { red: 0.02, green: 0.71, blue: 0.83 }       // #06b6d4
    };
    return colors[blockType] || { red: 0.42, green: 0.45, blue: 0.50 };
  }

  /**
   * Get guided note block type icon for display
   * @param {string} blockType - Block type
   * @returns {string} Icon character (empty string - no icons)
   */
  getGuidedNoteBlockTypeIcon(blockType) {
    // Return empty string to remove all emojis from section headers
    return '';
  }

  /**
   * Get guided note block type color for formatting
   * @param {string} blockType - Block type
   * @returns {Object} RGB color object
   */
  getGuidedNoteBlockTypeColor(blockType) {
    const colors = {
      'definition': { red: 0.23, green: 0.51, blue: 0.96 }, // #3b82f6
      'text': { red: 0.42, green: 0.45, blue: 0.50 },       // #6b7280
      'concept': { red: 0.96, green: 0.61, blue: 0.07 },    // #f59e0b
      'example': { red: 0.55, green: 0.35, blue: 0.96 },    // #8b5cf6
      'keypoints': { red: 0.06, green: 0.73, blue: 0.51 },  // #10b981
      'summary': { red: 0.94, green: 0.27, blue: 0.27 }     // #ef4444
    };
    return colors[blockType] || { red: 0.42, green: 0.45, blue: 0.50 };
  }

  /**
   * Add Cornell Notes format to document
   */
  async addCornellNotesFormat(requests, startIndex, notesData) {
    const sections = [
      "NOTES SECTION\n",
      "Write your main notes here during class or while studying.\n\n",
      "CUE COLUMN\n",
      "Write questions, keywords, and main ideas here.\n\n",
      "SUMMARY SECTION\n",
      "Summarize the main points and key takeaways here.\n\n"
    ];

    let currentIndex = startIndex;
    for (const section of sections) {
      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: section
        }
      });

      // Bold the section headers
      if (section.includes('SECTION') || section.includes('COLUMN')) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + section.indexOf('\n') },
            textStyle: { bold: true },
            fields: 'bold'
          }
        });
      }

      currentIndex += section.length;
    }

    return currentIndex;
  }

  /**
   * Add Outline format to document
   */
  async addOutlineFormat(requests, startIndex, notesData) {
    const content = [
      "I. Main Topic 1\n",
      "   A. Subtopic 1\n",
      "      1. Detail 1\n",
      "      2. Detail 2\n",
      "   B. Subtopic 2\n\n",
      "II. Main Topic 2\n",
      "   A. Subtopic 1\n",
      "   B. Subtopic 2\n\n",
      "III. Main Topic 3\n\n"
    ];

    let currentIndex = startIndex;
    for (const line of content) {
      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: line
        }
      });
      currentIndex += line.length;
    }

    return currentIndex;
  }

  /**
   * Add Topic-Based format to document
   */
  async addTopicBasedFormat(requests, startIndex, notesData) {
    const sections = [
      "KEY CONCEPTS\n",
      "• \n• \n• \n\n",
      "IMPORTANT DETAILS\n",
      "• \n• \n• \n\n",
      "EXAMPLES\n",
      "• \n• \n\n",
      "QUESTIONS/CLARIFICATIONS NEEDED\n",
      "• \n• \n\n"
    ];

    let currentIndex = startIndex;
    for (let i = 0; i < sections.length; i += 2) {
      const header = sections[i];
      const content = sections[i + 1];

      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: header
        }
      });

      // Bold the headers
      requests.push({
        updateTextStyle: {
          range: { startIndex: currentIndex, endIndex: currentIndex + header.length - 1 },
          textStyle: { bold: true },
          fields: 'bold'
        }
      });

      currentIndex += header.length;

      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: content
        }
      });

      currentIndex += content.length;
    }

    return currentIndex;
  }

  /**
   * Add Q&A format to document
   */
  async addQAFormat(requests, startIndex, notesData) {
    const content = [
      "QUESTIONS & ANSWERS\n\n",
      "Q: \n",
      "A: \n\n",
      "Q: \n",
      "A: \n\n",
      "Q: \n",
      "A: \n\n",
      "ADDITIONAL NOTES\n",
      "\n\n"
    ];

    let currentIndex = startIndex;
    for (const section of content) {
      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: section
        }
      });

      // Bold the main headers
      if (section === "QUESTIONS & ANSWERS\n\n" || section === "ADDITIONAL NOTES\n") {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + section.indexOf('\n') },
            textStyle: { bold: true },
            fields: 'bold'
          }
        });
      }

      currentIndex += section.length;
    }

    return currentIndex;
  }

  /**
   * Create Google Doc for OCR extracted text
   * @param {string} uid - User ID
   * @param {Object} ocrData - OCR extracted data
   * @param {string} courseId - Course ID
   * @param {Object} courseData - Course data
   * @returns {Promise<Object>} Document creation result
   */
  async createOCRDocument(uid, ocrData, courseId, courseData) {
    try {
      console.log('Google service: Creating OCR document for uid:', uid, 'courseId:', courseId);

      // Get or create class notes folder
      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document title with current date and original filename
      const currentDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const baseTitle = ocrData.originalFileName
        ? ocrData.originalFileName.replace(/\.[^/.]+$/, '') // Remove file extension
        : 'OCR Notes';

      const docTitle = `${courseData.name} - ${baseTitle} - OCR Notes - ${currentDate}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with OCR content
      await this.formatOCRDocument(docs, documentId, ocrData, courseData);

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('OCR document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'OCR document created successfully'
      };
    } catch (error) {
      console.error('Error creating OCR document:', error);
      throw error;
    }
  }

  /**
   * Format OCR document with extracted text and metadata
   * @param {Object} docs - Google Docs API client
   * @param {string} documentId - Document ID
   * @param {Object} ocrData - OCR extracted data
   * @param {Object} courseData - Course data
   */
  async formatOCRDocument(docs, documentId, ocrData, courseData) {
    try {
      const requests = [];

      // Set document margins
      requests.push({
        updateDocumentStyle: {
          documentStyle: {
            marginTop: { magnitude: 72, unit: 'PT' },
            marginBottom: { magnitude: 72, unit: 'PT' },
            marginLeft: { magnitude: 72, unit: 'PT' },
            marginRight: { magnitude: 72, unit: 'PT' }
          },
          fields: 'marginTop,marginBottom,marginLeft,marginRight'
        }
      });

      // Build content
      const content = [];

      // Title
      content.push({
        text: `OCR Extracted Notes - ${courseData.name}`,
        bold: true,
        fontSize: 16,
        alignment: 'CENTER'
      });
      content.push({ text: '' }); // Empty line

      // Metadata section
      content.push({ text: 'Document Information:', bold: true, fontSize: 12 });

      if (ocrData.originalFileName) {
        content.push({ text: `Original File: ${ocrData.originalFileName}` });
      }

      content.push({ text: `Extracted: ${new Date(ocrData.extractedAt).toLocaleString()}` });

      if (ocrData.confidence) {
        content.push({ text: `OCR Confidence: ${ocrData.confidence.toFixed(1)}%` });
      }

      content.push({ text: '' }); // Empty line
      content.push({ text: '─'.repeat(50) }); // Separator
      content.push({ text: '' }); // Empty line

      // Main content header
      content.push({ text: 'Extracted Text:', bold: true, fontSize: 14 });
      content.push({ text: '' }); // Empty line

      // OCR extracted text
      content.push({ text: ocrData.text });

      // Add content to document
      let currentIndex = 1;
      for (const item of content) {
        // Insert text
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: item.text + '\n'
          }
        });

        const textLength = item.text.length + 1; // +1 for newline

        // Apply formatting if specified
        if (item.bold || item.fontSize || item.alignment) {
          const formatRequest = {
            updateTextStyle: {
              range: {
                startIndex: currentIndex,
                endIndex: currentIndex + item.text.length
              },
              textStyle: {}
            }
          };

          if (item.bold) {
            formatRequest.updateTextStyle.textStyle.bold = true;
          }

          if (item.fontSize) {
            formatRequest.updateTextStyle.textStyle.fontSize = {
              magnitude: item.fontSize,
              unit: 'PT'
            };
          }

          formatRequest.updateTextStyle.fields = Object.keys(formatRequest.updateTextStyle.textStyle).join(',');
          requests.push(formatRequest);

          // Handle alignment separately
          if (item.alignment) {
            requests.push({
              updateParagraphStyle: {
                range: {
                  startIndex: currentIndex,
                  endIndex: currentIndex + textLength
                },
                paragraphStyle: {
                  alignment: item.alignment
                },
                fields: 'alignment'
              }
            });
          }
        }

        currentIndex += textLength;
      }

      // Execute all formatting requests
      if (requests.length > 0) {
        await docs.documents.batchUpdate({
          documentId: documentId,
          resource: { requests: requests }
        });
      }

      console.log('OCR document formatting completed');
    } catch (error) {
      console.error('Error formatting OCR document:', error);
      throw error;
    }
  }

  /**
   * Format study guide document with structured content
   * @param {Object} docs - Google Docs API client
   * @param {string} documentId - Document ID
   * @param {Object} studyGuide - Study guide data
   * @param {string} courseName - Course name
   * @param {string} uid - User ID for retrieving user name
   * @param {Object} courseData - Course data for professor name
   */
  async formatStudyGuideDocument(docs, documentId, studyGuide, courseName, uid, courseData = null) {
    try {
      const requests = [];

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Get professor name
      const professorName = courseData ? this.getProfessorName(courseData) : null;

      // Add header with user name, professor name, and title
      let headerText = '';
      let currentIndex = 1;

      if (userName) {
        headerText += `${userName}\n`;
      }
      if (professorName && professorName !== 'Professor Name') {
        headerText += `${professorName}\n`;
      }

      // Add course name and study guide title
      headerText += `${courseName}\n`;
      headerText += `${studyGuide.title}\n\n`;

      requests.push({
        insertText: {
          location: { index: 1 },
          text: headerText
        }
      });

      // Format user name if present
      if (userName) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + userName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += userName.length + 1;
      }

      // Format professor name if present
      if (professorName && professorName !== 'Professor Name') {
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + professorName.length },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += professorName.length + 1;
      }

      // Format course name
      requests.push({
        updateTextStyle: {
          range: { startIndex: currentIndex, endIndex: currentIndex + courseName.length },
          textStyle: {
            bold: true,
            fontSize: { magnitude: 14, unit: 'PT' }
          },
          fields: 'bold,fontSize'
        }
      });
      currentIndex += courseName.length + 1;

      // Format study guide title
      requests.push({
        updateTextStyle: {
          range: { startIndex: currentIndex, endIndex: currentIndex + studyGuide.title.length },
          textStyle: {
            bold: true,
            fontSize: { magnitude: 16, unit: 'PT' }
          },
          fields: 'bold,fontSize'
        }
      });
      currentIndex += studyGuide.title.length + 2; // +2 for two newlines

      // Add summary if present
      if (studyGuide.summary) {
        const summaryText = `Summary:\n${studyGuide.summary}\n\n`;
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: summaryText
          }
        });
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + 8 }, // "Summary:"
            textStyle: {
              bold: true,
              fontSize: { magnitude: 14, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += summaryText.length;
      }

      // Add sections
      if (studyGuide.sections && studyGuide.sections.length > 0) {
        for (const section of studyGuide.sections) {
          const sectionTitle = `${section.title}\n`;
          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: sectionTitle
            }
          });
          requests.push({
            updateTextStyle: {
              range: { startIndex: currentIndex, endIndex: currentIndex + sectionTitle.length - 1 },
              textStyle: {
                bold: true,
                fontSize: { magnitude: 14, unit: 'PT' }
              },
              fields: 'bold,fontSize'
            }
          });
          currentIndex += sectionTitle.length;

          if (section.content) {
            const contentText = `${section.content}\n\n`;
            requests.push({
              insertText: {
                location: { index: currentIndex },
                text: contentText
              }
            });
            currentIndex += contentText.length;
          }

          // Add subsections if present
          if (section.subsections && section.subsections.length > 0) {
            for (const subsection of section.subsections) {
              const subsectionTitle = `  ${subsection.title}\n`;
              requests.push({
                insertText: {
                  location: { index: currentIndex },
                  text: subsectionTitle
                }
              });
              requests.push({
                updateTextStyle: {
                  range: { startIndex: currentIndex, endIndex: currentIndex + subsectionTitle.length - 1 },
                  textStyle: {
                    bold: true,
                    fontSize: { magnitude: 12, unit: 'PT' }
                  },
                  fields: 'bold,fontSize'
                }
              });
              currentIndex += subsectionTitle.length;

              if (subsection.content) {
                const subsectionContent = `  ${subsection.content}\n\n`;
                requests.push({
                  insertText: {
                    location: { index: currentIndex },
                    text: subsectionContent
                  }
                });
                currentIndex += subsectionContent.length;
              }
            }
          }
        }
      }

      // Add key terms section
      if (studyGuide.keyTerms && studyGuide.keyTerms.length > 0) {
        const keyTermsHeader = `Key Terms\n`;
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: keyTermsHeader
          }
        });
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + keyTermsHeader.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 14, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += keyTermsHeader.length;

        for (const keyTerm of studyGuide.keyTerms) {
          const termText = `${keyTerm.term}: `;
          const definitionText = `${keyTerm.definition}\n`;
          const fullText = termText + definitionText;

          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: fullText
            }
          });

          // Make the term bold
          requests.push({
            updateTextStyle: {
              range: { startIndex: currentIndex, endIndex: currentIndex + termText.length },
              textStyle: {
                bold: true
              },
              fields: 'bold'
            }
          });

          currentIndex += fullText.length;
        }

        // Add extra newline after key terms section
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: '\n'
          }
        });
        currentIndex += 1;
      }

      // Add study tips section
      if (studyGuide.studyTips && studyGuide.studyTips.length > 0) {
        const studyTipsHeader = `Study Tips\n`;
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: studyTipsHeader
          }
        });
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + studyTipsHeader.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 14, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += studyTipsHeader.length;

        for (let i = 0; i < studyGuide.studyTips.length; i++) {
          const tipText = `${i + 1}. ${studyGuide.studyTips[i]}\n`;
          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: tipText
            }
          });
          currentIndex += tipText.length;
        }

        // Add extra newline after study tips section
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: '\n'
          }
        });
        currentIndex += 1;
      }

      // Add practice questions section
      if (studyGuide.practiceQuestions && studyGuide.practiceQuestions.length > 0) {
        const practiceQuestionsHeader = `Practice Questions\n`;
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: practiceQuestionsHeader
          }
        });
        requests.push({
          updateTextStyle: {
            range: { startIndex: currentIndex, endIndex: currentIndex + practiceQuestionsHeader.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 14, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });
        currentIndex += practiceQuestionsHeader.length;

        for (let i = 0; i < studyGuide.practiceQuestions.length; i++) {
          const question = studyGuide.practiceQuestions[i];
          const questionText = `Q${i + 1}: ${question.question}\n`;
          const answerText = `A${i + 1}: ${question.answer}\n\n`;

          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: questionText
            }
          });

          // Make the question label bold
          requests.push({
            updateTextStyle: {
              range: { startIndex: currentIndex, endIndex: currentIndex + 3 + i.toString().length }, // "Q1: " or "Q10: "
              textStyle: {
                bold: true
              },
              fields: 'bold'
            }
          });

          currentIndex += questionText.length;

          requests.push({
            insertText: {
              location: { index: currentIndex },
              text: answerText
            }
          });

          // Make the answer label bold
          requests.push({
            updateTextStyle: {
              range: { startIndex: currentIndex, endIndex: currentIndex + 3 + i.toString().length }, // "A1: " or "A10: "
              textStyle: {
                bold: true
              },
              fields: 'bold'
            }
          });

          currentIndex += answerText.length;
        }
      }

      // Execute all formatting requests in batches
      if (requests.length > 0) {
        // Split into batches of 100 requests to avoid API limits
        const batchSize = 100;
        for (let i = 0; i < requests.length; i += batchSize) {
          const batch = requests.slice(i, i + batchSize);
          await docs.documents.batchUpdate({
            documentId,
            resource: { requests: batch }
          });
        }
      }

      console.log('Study guide document formatting completed');
    } catch (error) {
      console.error('Error formatting study guide document:', error);
      throw error;
    }
  }

  /**
   * Create Google Doc for lecture notes (Canvas-integrated version)
   * @param {string} uid - User ID
   * @param {Object} lectureNotes - Lecture notes data
   * @param {string} courseId - Course ID
   * @param {string} courseName - Course name
   * @returns {Promise<Object>} Document creation result
   */
  async createLectureNotesDoc(uid, lectureNotes, courseId, courseName) {
    try {
      console.log('Google service: Creating lecture notes doc for uid:', uid, 'courseId:', courseId);

      // Get Canvas credentials from Firebase
      const canvasCredentials = await firebaseService.getCanvasCredentials(uid);
      if (!canvasCredentials) {
        throw new Error('Canvas credentials not found. Please set up your Canvas credentials.');
      }

      // Get course data from Canvas using the canvas service
      const courseData = await canvasService.getCourseById(uid, courseId, {
        canvasUrl: canvasCredentials.canvas_url,
        canvasApiKey: canvasCredentials.api_key
      });

      if (!courseData) {
        throw new Error('Course not found');
      }

      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      console.log('Using semester:', semester);

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Use only the lecture notes title
      const docTitle = lectureNotes.title || `Lecture Notes - ${lectureNotes.date}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with lecture notes content
      await this.formatLectureNotesDocument(docs, documentId, lectureNotes, courseData.name, uid, courseData);

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Lecture notes document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Lecture notes document created successfully'
      };
    } catch (error) {
      console.error('Error creating lecture notes document:', error);
      throw error;
    }
  }

  /**
   * Create Google Doc for lecture notes (standalone version for lecture notetaker)
   * @param {string} uid - User ID
   * @param {Object} lectureNotes - Lecture notes data
   * @param {string} courseId - Course ID (can be any identifier)
   * @param {string} courseName - Course name
   * @returns {Promise<Object>} Document creation result
   */
  async createStandaloneLectureNotesDoc(uid, lectureNotes, courseId, courseName) {
    try {
      console.log('Google service: Creating standalone lecture notes doc for uid:', uid, 'courseId:', courseId);

      // Use fallback semester for standalone lecture notes
      const semester = 'Current Semester';

      console.log('Using semester:', semester);

      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseName, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Use only the lecture notes title
      const docTitle = lectureNotes.title || `Lecture Notes - ${new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}`;

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      // Format the document with lecture notes content
      await this.formatLectureNotesDocument(docs, documentId, lectureNotes, courseName, uid, { name: courseName });

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Standalone lecture notes document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Lecture notes document created successfully'
      };
    } catch (error) {
      console.error('Error creating standalone lecture notes document:', error);
      throw error;
    }
  }

  /**
   * Upload file for math notes to Google Drive
   * @param {string} uid - User ID
   * @param {Object} fileData - File data object with buffer, originalname, mimetype, size
   * @returns {Promise<Object>} Upload result with file URL and metadata
   */
  async uploadMathNotesFile(uid, fileData) {
    try {
      console.log('Uploading math notes file:', fileData.originalname);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create file metadata
      const fileMetadata = {
        name: fileData.originalname,
        parents: [] // Will be uploaded to root, can be moved later if needed
      };

      // Create media object
      const media = {
        mimeType: fileData.mimetype,
        body: require('stream').Readable.from(fileData.buffer)
      };

      // Upload file to Google Drive
      const file = await drive.files.create({
        resource: fileMetadata,
        media: media,
        fields: 'id, name, mimeType, size, webViewLink, webContentLink'
      });

      const fileId = file.data.id;

      // Make file publicly viewable
      await drive.permissions.create({
        fileId: fileId,
        resource: {
          role: 'reader',
          type: 'anyone'
        }
      });

      // Get public URL
      const publicUrl = `https://drive.google.com/file/d/${fileId}/view`;
      const directUrl = `https://drive.google.com/uc?id=${fileId}`;

      console.log('Math notes file uploaded successfully:', fileId);

      return {
        success: true,
        fileId: fileId,
        fileName: file.data.name,
        mimeType: file.data.mimeType,
        size: file.data.size,
        publicUrl: publicUrl,
        directUrl: directUrl,
        webViewLink: file.data.webViewLink,
        webContentLink: file.data.webContentLink
      };

    } catch (error) {
      console.error('Error uploading math notes file:', error);
      throw error;
    }
  }

  /**
   * Upload file to course materials folder in Google Drive
   * @param {string} uid - User ID
   * @param {Object} fileData - File data object with buffer, originalname, mimetype, size
   * @param {string} courseId - Course ID
   * @param {Object} courseData - Course data object with name
   * @returns {Promise<Object>} Upload result with file URL and metadata
   */
  async uploadFileToCourseMaterials(uid, fileData, courseId, courseData) {
    try {
      console.log('Uploading file to course materials:', {
        fileName: fileData.originalname,
        courseId,
        courseName: courseData.name
      });

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Get or create course materials folder
      // Use the same folder structure as class notes
      const semester = courseData.term || 'Current Semester';
      const courseIdStr = courseId.toString();
      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Create file metadata
      const fileMetadata = {
        name: fileData.originalname,
        parents: [folderId] // Upload to course folder
      };

      // Create media object
      const media = {
        mimeType: fileData.mimetype,
        body: require('stream').Readable.from(fileData.buffer)
      };

      // Upload file to Google Drive
      const file = await drive.files.create({
        resource: fileMetadata,
        media: media,
        fields: 'id, name, mimeType, size, webViewLink, webContentLink'
      });

      const fileId = file.data.id;

      // Make file publicly viewable (optional - you may want to keep it private)
      await drive.permissions.create({
        fileId: fileId,
        resource: {
          role: 'reader',
          type: 'anyone'
        }
      });

      // Get public URL
      const publicUrl = `https://drive.google.com/file/d/${fileId}/view`;
      const directUrl = `https://drive.google.com/uc?id=${fileId}`;

      console.log('File uploaded successfully to course materials:', fileId);

      return {
        success: true,
        fileId: fileId,
        fileName: file.data.name,
        mimeType: file.data.mimeType,
        size: file.data.size,
        publicUrl: publicUrl,
        directUrl: directUrl,
        webViewLink: file.data.webViewLink,
        webContentLink: file.data.webContentLink
      };

    } catch (error) {
      console.error('Error uploading file to course materials:', error);

      if (error.message && error.message.includes('invalid_grant')) {
        throw new Error('GOOGLE_AUTH_EXPIRED');
      }

      return {
        success: false,
        error: error.message || 'Failed to upload file'
      };
    }
  }

  /**
   * Format lecture notes document with structured content
   * @param {Object} docs - Google Docs API client
   * @param {string} documentId - Document ID
   * @param {Object} lectureNotes - Lecture notes data
   * @param {string} courseName - Course name
   * @param {string} uid - User ID for retrieving user name
   * @param {Object} courseData - Course data for professor name
   */
  async formatLectureNotesDocument(docs, documentId, lectureNotes, courseName, uid, courseData = null) {
    try {
      const requests = [];
      let insertIndex = 1;

      // Get user name for document header
      const userName = await firebaseService.getValidUserName(uid);

      // Get professor name
      const professorName = courseData ? this.getProfessorName(courseData) : null;

      // Add header with user name if available
      if (userName) {
        const userNameText = `${userName}\n`;
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: userNameText
          }
        });

        // Format user name
        requests.push({
          updateTextStyle: {
            range: { startIndex: insertIndex, endIndex: insertIndex + userNameText.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });

        insertIndex += userNameText.length;
      }

      // Add professor name if available
      if (professorName && professorName !== 'Professor Name') {
        const professorNameText = `${professorName}\n`;
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: professorNameText
          }
        });

        // Format professor name
        requests.push({
          updateTextStyle: {
            range: { startIndex: insertIndex, endIndex: insertIndex + professorNameText.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });

        insertIndex += professorNameText.length;
      }

      // Add title
      const titleText = `${lectureNotes.title}\n`;
      requests.push({
        insertText: {
          location: { index: insertIndex },
          text: titleText
        }
      });

      // Format title
      requests.push({
        updateTextStyle: {
          range: { startIndex: insertIndex, endIndex: insertIndex + titleText.length - 1 },
          textStyle: {
            bold: true,
            fontSize: { magnitude: 18, unit: 'PT' }
          },
          fields: 'bold,fontSize'
        }
      });

      insertIndex += titleText.length;

      // Add metadata section
      let metadataText = `Date: ${lectureNotes.date || 'N/A'}\nTime: ${lectureNotes.time || 'N/A'}\nCourse: ${courseName}\n`;
      if (lectureNotes.metadata && lectureNotes.metadata.duration) {
        metadataText += `Duration: ${Math.round(lectureNotes.metadata.duration / 60)} minutes\n`;
      }
      if (lectureNotes.metadata && lectureNotes.metadata.language) {
        metadataText += `Language: ${lectureNotes.metadata.language}\n`;
      }
      metadataText += '\n';

      requests.push({
        insertText: {
          location: { index: insertIndex },
          text: metadataText
        }
      });

      // Format metadata as italic
      requests.push({
        updateTextStyle: {
          range: { startIndex: insertIndex, endIndex: insertIndex + metadataText.length - 2 },
          textStyle: {
            italic: true,
            fontSize: { magnitude: 11, unit: 'PT' }
          },
          fields: 'italic,fontSize'
        }
      });

      insertIndex += metadataText.length;

      // Add summary section
      const summaryHeaderText = 'LECTURE SUMMARY\n';
      requests.push({
        insertText: {
          location: { index: insertIndex },
          text: summaryHeaderText
        }
      });

      // Format summary header
      requests.push({
        updateTextStyle: {
          range: { startIndex: insertIndex, endIndex: insertIndex + summaryHeaderText.length - 1 },
          textStyle: {
            bold: true,
            fontSize: { magnitude: 14, unit: 'PT' }
          },
          fields: 'bold,fontSize'
        }
      });

      insertIndex += summaryHeaderText.length;

      // Add summary content
      const summaryText = `${lectureNotes.summary}\n\n`;
      requests.push({
        insertText: {
          location: { index: insertIndex },
          text: summaryText
        }
      });

      insertIndex += summaryText.length;

      // Add full transcript section if available
      if (lectureNotes.fullTranscript) {
        const transcriptHeaderText = 'FULL TRANSCRIPT\n';
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: transcriptHeaderText
          }
        });

        // Format transcript header
        requests.push({
          updateTextStyle: {
            range: { startIndex: insertIndex, endIndex: insertIndex + transcriptHeaderText.length - 1 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 14, unit: 'PT' }
            },
            fields: 'bold,fontSize'
          }
        });

        insertIndex += transcriptHeaderText.length;

        // Add transcript content
        const transcriptText = `${lectureNotes.fullTranscript}\n`;
        requests.push({
          insertText: {
            location: { index: insertIndex },
            text: transcriptText
          }
        });

        // Format transcript as smaller font
        requests.push({
          updateTextStyle: {
            range: { startIndex: insertIndex, endIndex: insertIndex + transcriptText.length - 1 },
            textStyle: {
              fontSize: { magnitude: 10, unit: 'PT' }
            },
            fields: 'fontSize'
          }
        });
      }

      // Execute all formatting requests in batches
      const batchSize = 100; // Google Docs API limit
      for (let i = 0; i < requests.length; i += batchSize) {
        const batch = requests.slice(i, i + batchSize);
        if (batch.length > 0) {
          await docs.documents.batchUpdate({
            documentId: documentId,
            resource: { requests: batch }
          });
        }
      }

      console.log('Lecture notes document formatting completed');
    } catch (error) {
      console.error('Error formatting lecture notes document:', error);
      throw error;
    }
  }

  /**
   * Check if a Google Document still exists
   * @param {string} uid - User ID
   * @param {string} documentId - Document ID to check
   * @returns {Promise<boolean>} True if document exists, false otherwise
   */
  async checkDocumentExists(uid, documentId) {
    try {
      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Try to get the document metadata
      const response = await drive.files.get({
        fileId: documentId,
        fields: 'id, name, trashed'
      });

      // Document exists if we get a response and it's not trashed
      return response.data && !response.data.trashed;

    } catch (error) {
      // If we get a 404, the document doesn't exist
      if (error.code === 404 || error.status === 404) {
        console.log(`Document ${documentId} not found (404)`);
        return false;
      }

      // If we get a 403, it might be a permissions issue
      if (error.code === 403 || error.status === 403) {
        console.warn(`Permission denied for document ${documentId} (403)`);
        return false;
      }

      // For other errors, log and assume document exists to be safe
      console.warn(`Error checking document ${documentId}:`, error.message);
      return true;
    }
  }

  /**
   * Create a generic document for a course
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {string} title - Document title
   * @returns {Promise<Object>} Document creation result
   */
  async createGenericDocument(uid, courseId, title) {
    try {
      console.log('Creating generic document for course:', courseId, 'title:', title);

      // Get course data from Firebase instead of Canvas API
      const { db } = require('../config/firebase');
      const courseIdStr = courseId.toString();
      const courseDoc = await db.collection('users').doc(uid).collection('courses').doc(courseIdStr).get();

      if (!courseDoc.exists) {
        throw new Error('Course not found');
      }

      const courseData = courseDoc.data();
      console.log('Course data found:', courseData?.name || 'No name');

      // Extract semester name from term object or use fallback
      let semester = 'Current Semester';
      if (courseData.term && courseData.term.name) {
        semester = courseData.term.name;
      } else if (courseData.term && typeof courseData.term === 'string') {
        semester = courseData.term;
      }

      // Ensure semester name is valid and not empty
      if (!semester || typeof semester !== 'string' || semester.trim() === '') {
        semester = 'Current Semester';
      }

      console.log('Using semester:', semester);

      const folderId = await this.createOrGetClassNotesFolder(uid, courseIdStr, courseData.name, semester);

      // Refresh token if needed
      await this.refreshTokenIfNeeded(uid);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      // Create document with provided title
      const docTitle = title.trim();

      const doc = await docs.documents.create({
        resource: {
          title: docTitle
        }
      });

      const documentId = doc.data.documentId;

      // Move document to class notes folder
      await drive.files.update({
        fileId: documentId,
        addParents: folderId,
        fields: 'id, parents'
      });

      const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

      console.log('Generic document created successfully:', documentId);

      return {
        success: true,
        documentId,
        documentUrl,
        title: docTitle,
        message: 'Document created successfully'
      };
    } catch (error) {
      console.error('Error creating generic document:', error);
      throw error;
    }
  }

  /**
   * Add page numbers to a Google Doc using Google Docs API
   * @param {string} documentId - Document ID
   * @param {string} userName - User's full name (optional, for last name in header)
   * @param {string} format - Format type (MLA, APA, Chicago)
   * @returns {Promise<Object>} Result of the operation
   */
  async addPageNumbers(documentId, userName = null, format = 'MLA') {
    try {
      console.log(`Adding page numbers via API: ${documentId}, format: ${format}`);

      const docs = google.docs({ version: 'v1', auth: this.oauth2Client });

      // Get the document to check if it exists and get header info
      const doc = await docs.documents.get({ documentId });

      // Determine header content based on format
      const lastName = userName ? userName.split(' ').pop() : null;

      // Check if header already exists
      const hasHeader = doc.data.headers && Object.keys(doc.data.headers).length > 0;

      let headerId;
      let headerStartIndex;

      if (!hasHeader) {
        // Create a new header
        await docs.documents.batchUpdate({
          documentId,
          resource: {
            requests: [{
              createHeader: {
                type: 'DEFAULT'
              }
            }]
          }
        });

        // Get the updated document to find the header ID
        const updatedDoc = await docs.documents.get({ documentId });
        headerId = updatedDoc.data.headers['DEFAULT'].headerId;
        headerStartIndex = updatedDoc.data.headers['DEFAULT'].content[0].startIndex;
      } else {
        headerId = doc.data.headers['DEFAULT'].headerId;
        headerStartIndex = doc.data.headers['DEFAULT'].content[0].startIndex;
      }

      // Build the header content requests
      const headerRequests = [];
      let currentIndex = headerStartIndex;

      // For MLA and Chicago: add last name + space
      if ((format === 'MLA' || format === 'Chicago') && lastName) {
        headerRequests.push({
          insertText: {
            location: { index: currentIndex, segmentId: headerId },
            text: lastName + ' '
          }
        });

        // Format the name text
        headerRequests.push({
          updateTextStyle: {
            range: {
              startIndex: currentIndex,
              endIndex: currentIndex + lastName.length + 1,
              segmentId: headerId
            },
            textStyle: {
              weightedFontFamily: { fontFamily: 'Times New Roman' },
              fontSize: { magnitude: 12, unit: 'PT' }
            },
            fields: 'weightedFontFamily,fontSize'
          }
        });

        currentIndex += lastName.length + 1;
      }

      // Insert page number using insertInlineImage with CURRENT_PAGE_NUMBER type
      headerRequests.push({
        insertInlineImage: {
          location: { index: currentIndex, segmentId: headerId },
          uri: 'https://www.gstatic.com/images/branding/product/1x/docs_48dp.png', // Placeholder
          objectSize: {
            height: { magnitude: 12, unit: 'PT' },
            width: { magnitude: 12, unit: 'PT' }
          }
        }
      });

      // Actually, let's use a different approach - insert a placeholder and format it
      // Google Docs API v1 doesn't directly support page number insertion
      // We need to use Apps Script or accept this limitation

      // Alternative: Just set up the header with right alignment
      // Clear and use simpler approach with tab stops
      headerRequests.length = 0;

      // Create tab stop at right margin
      const tabStopRequests = [{
        createParagraphBullets: {
          range: {
            startIndex: headerStartIndex,
            endIndex: headerStartIndex + 1,
            segmentId: headerId
          },
          bulletPreset: 'BULLET_DISC_CIRCLE_SQUARE' // This is wrong, just using as example
        }
      }];

      // Let me use the correct approach with tab stops
      let insertText = '';
      if ((format === 'MLA' || format === 'Chicago') && lastName) {
        insertText = lastName + ' ';
      }
      insertText += '\t[PAGE #]'; // Placeholder for page number

      headerRequests.push({
        insertText: {
          location: { index: headerStartIndex, segmentId: headerId },
          text: insertText
        }
      });

      // Add tab stop at right margin (6.5 inches for standard page)
      headerRequests.push({
        updateParagraphStyle: {
          range: {
            startIndex: headerStartIndex,
            endIndex: headerStartIndex + insertText.length,
            segmentId: headerId
          },
          paragraphStyle: {
            tabStops: [{
              offset: { magnitude: 468, unit: 'PT' }, // 6.5 inches = 468 points
              alignment: 'END'
            }]
          },
          fields: 'tabStops'
        }
      });

      // Format text style
      headerRequests.push({
        updateTextStyle: {
          range: {
            startIndex: headerStartIndex,
            endIndex: headerStartIndex + insertText.length,
            segmentId: headerId
          },
          textStyle: {
            weightedFontFamily: { fontFamily: 'Times New Roman' },
            fontSize: { magnitude: 12, unit: 'PT' }
          },
          fields: 'weightedFontFamily,fontSize'
        }
      });

      // Execute all header requests
      if (headerRequests.length > 0) {
        await docs.documents.batchUpdate({
          documentId,
          resource: { requests: headerRequests }
        });
      }

      console.log('Page numbers setup completed via API (manual number entry required)');

      return {
        success: true,
        message: `${format} header format added successfully. Note: Page number placeholder added - actual dynamic page numbers require manual setup or Apps Script`,
        documentId: documentId,
        requiresManualSetup: true
      };

    } catch (error) {
      console.error('Error adding page numbers via API:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new GoogleService();
