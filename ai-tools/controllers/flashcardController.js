const firebaseService = require('../services/firebase');
const flashcardService = require('../services/flashcardService');
const documentSelectionService = require('../services/documentSelectionService');
const documentReaderService = require('../services/documentReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { normalizeTermName } = require('../utils/textNormalization');
const { getCurrentSemesterCourses } = require('../../expressjs-backend/utils/semesterFilters');
const { AI_TOOL_NAMES } = require('../utils/constants');

const flashcardController = {
  /**
   * Get available courses grouped by semester for flashcard generation
   * Uses unified document selection service
   */
  getAvailableDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available documents for flashcard generation, user:', uid);

      const result = await documentSelectionService.getAvailableDocuments(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available documents for flashcard generation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents for flashcard generation',
        details: error.message
      });
    }
  },

  /**
   * Get available courses and their documents for flashcard generation (legacy method)
   * @deprecated This method is deprecated and will be removed in a future version.
   * Use the documentSelectionService instead.
   */
  getAvailableDocumentsLegacy: async (req, res) => {
    try {
      const { uid } = req.user;

      // DEPRECATION WARNING
      console.warn('⚠️  DEPRECATION WARNING: getAvailableDocumentsLegacy is deprecated and will be removed in v2.0');
      console.warn('⚠️  Please update to use the new document selection endpoints');
      console.warn(`⚠️  Called by user: ${uid} at ${new Date().toISOString()}`);

      console.log('Getting available courses and documents for flashcard generation, user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Get Google Docs for each course
      const coursesWithDocuments = [];

      for (const course of currentSemesterCourses) {
        try {
          // Get Google Docs created for this course (all note types)
          const noteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'note');
          const lectureNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'lecture_notes');
          const guidedNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'guided_notes');
          const mathNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id, 'math_notes');

          // Get materials from Canvas via Express backend
          let materials = [];
          try {
            const materialsResponse = await firebaseService.getClassMaterials(uid, course.id.toString());
            materials = materialsResponse || [];
            console.log(`Retrieved ${materials.length} materials for course ${course.id}`);
          } catch (materialsError) {
            console.warn(`Error fetching materials for course ${course.id}:`, materialsError.message);
            // Continue without materials if there's an error
            materials = [];
          }

          // Format materials
          const formattedMaterials = materials.map(material => ({
            id: material.id.toString(),
            name: material.name || material.filename || 'Untitled Material',
            type: 'material',
            courseId: course.id,
            courseName: course.name,
            content: material.name || 'Material content',
            createdDate: material.created_at,
            size: material.size,
            contentType: material.content_type,
            url: material.url,
            filename: material.filename,
            mimeClass: material.mime_class,
            folderId: material.folder_id,
            locked: material.locked,
            hidden: material.hidden,
            thumbnailUrl: material.thumbnail_url
          }));

          // Format note documents
          const formattedNotes = noteDocs.map(doc => ({
            id: doc.documentId,
            name: doc.title || doc.name || 'Untitled Note',
            type: 'note',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title || doc.name,
            createdDate: doc.createdAt || doc.created_at,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format lecture notes documents
          const formattedLectureNotes = lectureNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Lecture Notes',
            type: 'lecture_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format guided notes documents
          const formattedGuidedNotes = guidedNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Guided Notes',
            type: 'guided_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Format math notes documents
          const formattedMathNotes = mathNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Math Notes',
            type: 'math_notes',
            courseId: course.id,
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          // Filter out any documents with invalid names
          const cleanMaterials = formattedMaterials.filter(doc =>
            doc.name && doc.name.trim().length > 0
          );

          const cleanNotes = formattedNotes.filter(doc =>
            doc.name &&
            !doc.name.includes('فصل دراسي افتراضي') &&
            !doc.name.includes('السؤال') &&
            doc.name.trim().length > 0
          );

          const cleanLectureNotes = formattedLectureNotes.filter(doc =>
            doc.name && doc.name.trim().length > 0
          );

          const cleanGuidedNotes = formattedGuidedNotes.filter(doc =>
            doc.name && doc.name.trim().length > 0
          );

          const cleanMathNotes = formattedMathNotes.filter(doc =>
            doc.name && doc.name.trim().length > 0
          );

          const allCleanNotes = [...cleanNotes, ...cleanLectureNotes, ...cleanGuidedNotes, ...cleanMathNotes];

          if (cleanMaterials.length > 0 || allCleanNotes.length > 0) {
            coursesWithDocuments.push({
              id: course.id,
              name: course.name,
              code: course.course_code,
              term: course.term,
              isCurrent: course.workflow_state === 'available',
              materials: cleanMaterials,
              notes: allCleanNotes, // Combine all note types
              totalDocuments: cleanMaterials.length + allCleanNotes.length
            });
          }
        } catch (courseError) {
          console.warn(`Error getting documents for course ${course.id}:`, courseError.message);
          // Still add the course but with empty documents
          coursesWithDocuments.push({
            id: course.id,
            name: course.name,
            code: course.course_code,
            term: course.term,
            isCurrent: course.workflow_state === 'available',
            assignments: [],
            notes: [],
            totalDocuments: 0
          });
        }
      }

      // Sort courses: current first, then by term
      coursesWithDocuments.sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1;
        if (!a.isCurrent && b.isCurrent) return 1;
        return (b.term || '').localeCompare(a.term || '');
      });

      console.log(`Found ${coursesWithDocuments.length} courses with documents`);

      res.json({
        success: true,
        courses: coursesWithDocuments
      });
    } catch (error) {
      console.error('Error getting available documents:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents'
      });
    }
  },

  /**
   * Get available courses (without documents) for flashcard generation
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for flashcard generation, user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Return courses without documents for initial load
      const coursesData = currentSemesterCourses.map(course => ({
        id: course.id,
        name: course.name,
        code: course.course_code,
        term: course.term,
        isCurrent: course.workflow_state === 'available'
      }));

      // Sort courses: current first, then by term
      coursesData.sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1;
        if (!a.isCurrent && b.isCurrent) return 1;
        return (b.term || '').localeCompare(a.term || '');
      });

      console.log(`Found ${coursesData.length} courses`);

      res.json({
        success: true,
        courses: coursesData
      });
    } catch (error) {
      console.error('Error getting available courses:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get available courses: ${error.message}`
      });
    }
  },

  /**
   * Get documents for a specific course
   */
  getCourseDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      console.log(`Getting documents for course ${courseId}, user: ${uid}`);

      // Get Google Docs created for this course (all note types)
      const noteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'note');
      const lectureNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'lecture_notes');
      const guidedNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'guided_notes');
      const mathNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'math_notes');

      // Get materials from Canvas via Express backend
      let materials = [];
      try {
        const materialsResponse = await firebaseService.getClassMaterials(uid, courseId);
        materials = materialsResponse || [];
        console.log(`Retrieved ${materials.length} materials for course ${courseId}`);
      } catch (materialsError) {
        console.warn(`Error fetching materials for course ${courseId}:`, materialsError.message);
        // Continue without materials if there's an error
        materials = [];
      }

      // Format materials
      const formattedMaterials = materials.map(material => ({
        id: material.id.toString(),
        name: material.name || material.filename || 'Untitled Material',
        type: 'material',
        courseId: courseId,
        courseName: `Course ${courseId}`,
        createdDate: material.created_at,
        size: material.size,
        contentType: material.content_type,
        url: material.url,
        filename: material.filename,
        mimeClass: material.mime_class,
        folderId: material.folder_id,
        locked: material.locked,
        hidden: material.hidden,
        thumbnailUrl: material.thumbnail_url
      }));

      // Get course information to use proper course name
      const course = await firebaseService.getCourseById(uid, courseId);
      const courseName = course?.name || `Course ${courseId}`;

      // Format note documents
      const formattedNotes = noteDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title || doc.name || 'Untitled Note',
        type: 'note',
        courseId: courseId,
        courseName: doc.courseName || courseName,
        content: doc.content || doc.title || doc.name,
        createdDate: doc.createdAt || doc.created_at,
        documentUrl: doc.documentUrl || doc.url
      }));

      // Format lecture notes documents
      const formattedLectureNotes = lectureNoteDocs.map(doc => ({
        id: doc.documentId || doc.id,
        name: doc.title || 'Untitled Lecture Notes',
        type: 'lecture_notes',
        courseId: courseId,
        courseName: courseName,
        content: doc.content || doc.title,
        createdDate: doc.createdAt,
        documentUrl: doc.documentUrl || doc.url
      }));

      // Format guided notes documents
      const formattedGuidedNotes = guidedNoteDocs.map(doc => ({
        id: doc.documentId || doc.id,
        name: doc.title || 'Untitled Guided Notes',
        type: 'guided_notes',
        courseId: courseId,
        courseName: courseName,
        content: doc.content || doc.title,
        createdDate: doc.createdAt,
        documentUrl: doc.documentUrl || doc.url
      }));

      // Format math notes documents
      const formattedMathNotes = mathNoteDocs.map(doc => ({
        id: doc.documentId || doc.id,
        name: doc.title || 'Untitled Math Notes',
        type: 'math_notes',
        courseId: courseId,
        courseName: courseName,
        content: doc.content || doc.title,
        createdDate: doc.createdAt,
        documentUrl: doc.documentUrl || doc.url
      }));

      // Filter out any documents with invalid names
      const cleanMaterials = formattedMaterials.filter(doc =>
        doc.name && doc.name.trim().length > 0
      );

      const cleanNotes = formattedNotes.filter(doc =>
        doc.name &&
        !doc.name.includes('فصل دراسي افتراضي') &&
        !doc.name.includes('السؤال') &&
        doc.name.trim().length > 0
      );

      const cleanLectureNotes = formattedLectureNotes.filter(doc =>
        doc.name && doc.name.trim().length > 0
      );

      const cleanGuidedNotes = formattedGuidedNotes.filter(doc =>
        doc.name && doc.name.trim().length > 0
      );

      const cleanMathNotes = formattedMathNotes.filter(doc =>
        doc.name && doc.name.trim().length > 0
      );

      const allCleanNotes = [...cleanNotes, ...cleanLectureNotes, ...cleanGuidedNotes, ...cleanMathNotes];

      const documents = {
        notes: allCleanNotes, // Combine all note types
        materials: cleanMaterials
      };

      const totalDocuments = allCleanNotes.length + cleanMaterials.length;

      console.log(`Found ${totalDocuments} documents for course ${courseId}`);

      res.json({
        success: true,
        documents,
        totalDocuments
      });
    } catch (error) {
      console.error(`Error getting documents for course ${courseId}:`, error);
      res.status(500).json({
        success: false,
        error: `Failed to get course documents: ${error.message}`
      });
    }
  },

  /**
   * Generate flashcards from selected documents using Gemini AI
   */
  generateFlashcards: async (req, res) => {
    const { uid } = req.user;
    const startTime = Date.now();

    try {
      const { documentIds, flashcardType, count = 10, promptOnly, additionalContext, inlineDocuments } = req.body;

      const hasInlineDocs = Array.isArray(inlineDocuments) && inlineDocuments.length > 0;
      const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

      console.log('🔍 [FlashcardController] Generating flashcards:', {
        uid,
        documentIds,
        flashcardType,
        count,
        promptOnly,
        hasAdditionalContext: !!additionalContext,
        documentCount: documentIds?.length,
        inlineDocumentCount: inlineDocuments?.length || 0
      });

      if (!promptOnly && !hasDocumentIds && !hasInlineDocs) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      if (!flashcardType) {
        return res.status(400).json({
          success: false,
          error: 'Flashcard type is required'
        });
      }

      // Validate count parameter
      const flashcardCount = Math.min(Math.max(parseInt(count) || 10, 1), 100);

      let documentContents;

      if (promptOnly) {
        // Prompt-only mode: use the user's prompt as content
        console.log(`🔍 [FlashcardController] Prompt-only mode — using user prompt as content`);
        documentContents = [{
          id: 'prompt',
          name: 'User Prompt',
          content: additionalContext || 'Generate flashcards on general topics.',
          type: 'prompt'
        }];
      } else {
        documentContents = [];

        // Read Google Drive documents if any regular document IDs provided
        if (hasDocumentIds) {
          const authToken = req.headers.authorization?.split(' ')[1];

          if (!authToken) {
            return res.status(401).json({
              success: false,
              error: 'Authentication token is required to fetch document content'
            });
          }

          console.log(`🔍 [FlashcardController] Reading documents using centralized service`);
          console.log(`🔍 [FlashcardController] Document IDs: ${JSON.stringify(documentIds)}`);

          try {
            documentContents = await documentReaderService.readDocuments(uid, documentIds, authToken);
          } catch (error) {
            console.error('🔍 [FlashcardController] Error reading documents:', error.message);
            return res.status(400).json({
              success: false,
              error: error.message
            });
          }
        }

        // Merge in any inline documents (e.g. from OCR scan)
        if (hasInlineDocs) {
          console.log(`🔍 [FlashcardController] Adding ${inlineDocuments.length} inline document(s)`);
          documentContents = [...documentContents, ...inlineDocuments];
        }
      }

      // Generate flashcards using Gemini
      console.log('🔍 [FlashcardController] Calling flashcardService.generateFlashcards...');

      const flashcards = await flashcardService.generateFlashcards(documentContents, flashcardType, uid, flashcardCount, promptOnly ? null : additionalContext);
      console.log('🔍 [FlashcardController] Flashcards generated successfully:', flashcards?.length || 0);

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.FLASHCARDS,
        {
          success: true,
          duration,
          metadata: {
            flashcardCount: flashcards.length,
            flashcardType,
            documentCount: documentIds.length
          }
        }
      );

      console.log(`Generated ${flashcards.length} flashcards`);

      res.json({
        success: true,
        flashcards
      });
    } catch (error) {
      console.error('Error generating flashcards:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.FLASHCARDS,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[FlashcardController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate flashcards: ${error.message}`
      });
    }
  },

  /**
   * Save starred flashcards to Firebase
   */
  saveFlashcards: async (req, res) => {
    try {
      const { uid } = req.user;
      const { flashcards } = req.body;

      console.log('Saving flashcards:', {
        uid,
        flashcardCount: flashcards?.length
      });

      if (!flashcards || !Array.isArray(flashcards) || flashcards.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Flashcards are required'
        });
      }

      // Save flashcards to Firebase
      const result = await firebaseService.saveFlashcards(uid, flashcards);

      console.log('Flashcards saved successfully:', result);

      res.json({
        success: true,
        savedCount: flashcards.length,
        result
      });
    } catch (error) {
      console.error('Error saving flashcards:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save flashcards: ${error.message}`
      });
    }
  },

  /**
   * Create manual flashcards
   */
  createManualFlashcards: async (req, res) => {
    try {
      const { uid } = req.user;
      const { flashcards, courseId, courseName } = req.body;

      console.log('Creating manual flashcards:', {
        uid,
        flashcardCount: flashcards?.length,
        courseId,
        courseName
      });

      if (!flashcards || !Array.isArray(flashcards) || flashcards.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Flashcards are required'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      // Format flashcards with proper structure
      const formattedFlashcards = flashcards.map((card, index) => ({
        id: `manual_${Date.now()}_${index}`,
        front: card.front.trim(),
        back: card.back.trim(),
        starred: false,
        courseId: courseId,
        courseName: courseName || `Course ${courseId}`,
        createdAt: new Date().toISOString(),
        source: 'manual'
      }));

      // Save flashcards to Firebase
      const result = await firebaseService.saveFlashcards(uid, formattedFlashcards);

      console.log('Manual flashcards created successfully:', result);

      res.json({
        success: true,
        savedCount: formattedFlashcards.length,
        flashcards: formattedFlashcards,
        result
      });
    } catch (error) {
      console.error('Error creating manual flashcards:', error);
      res.status(500).json({
        success: false,
        error: `Failed to create manual flashcards: ${error.message}`
      });
    }
  },

  /**
   * Get saved flashcards organized by class
   */
  getSavedFlashcards: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting saved flashcards for user:', uid);

      const flashcards = await firebaseService.getSavedFlashcards(uid);

      console.log(`Retrieved ${flashcards.length} saved flashcards`);

      // Organize by class
      const flashcardsByClass = {};
      flashcards.forEach(card => {
        const classId = card.courseId || 'unknown';
        if (!flashcardsByClass[classId]) {
          flashcardsByClass[classId] = {
            courseId: classId,
            courseName: card.courseName || `Course ${classId}`,
            flashcards: []
          };
        }
        flashcardsByClass[classId].flashcards.push(card);
      });

      res.json({
        success: true,
        flashcardsByClass,
        totalCount: flashcards.length
      });
    } catch (error) {
      console.error('Error getting saved flashcards:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get saved flashcards'
      });
    }
  },

  /**
   * Get flashcards by specific class
   */
  getFlashcardsByClass: async (req, res) => {
    try {
      const { uid } = req.user;
      const { classId } = req.params;

      console.log('Getting flashcards for class:', classId, 'user:', uid);

      const flashcards = await firebaseService.getFlashcardsByClass(uid, classId);

      console.log(`Retrieved ${flashcards.length} flashcards for class ${classId}`);

      res.json({
        success: true,
        flashcards,
        classId
      });
    } catch (error) {
      console.error('Error getting flashcards by class:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get flashcards for class'
      });
    }
  },

  /**
   * Update a flashcard (star/unstar, edit content)
   */
  updateFlashcard: async (req, res) => {
    try {
      const { uid } = req.user;
      const { flashcardId } = req.params;
      const updates = req.body;

      console.log('Updating flashcard:', flashcardId, 'updates:', updates);

      const result = await firebaseService.updateFlashcard(uid, flashcardId, updates);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error updating flashcard:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update flashcard'
      });
    }
  },

  /**
   * Delete a flashcard
   */
  deleteFlashcard: async (req, res) => {
    try {
      const { uid } = req.user;
      const { flashcardId } = req.params;

      console.log('Deleting flashcard:', flashcardId, 'user:', uid);

      const result = await firebaseService.deleteFlashcard(uid, flashcardId);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error deleting flashcard:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete flashcard'
      });
    }
  },

  /**
   * Create a custom flashcard list
   */
  createFlashcardList: async (req, res) => {
    try {
      const { uid } = req.user;
      const { name, description, courseId } = req.body;

      console.log('Creating flashcard list:', { name, courseId, uid });

      const result = await firebaseService.createFlashcardList(uid, { name, description, courseId });

      res.json({
        success: true,
        listId: result.id,
        result
      });
    } catch (error) {
      console.error('Error creating flashcard list:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create flashcard list'
      });
    }
  },

  /**
   * Get flashcard lists
   */
  getFlashcardLists: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting flashcard lists for user:', uid);

      const lists = await firebaseService.getFlashcardLists(uid);

      res.json({
        success: true,
        lists
      });
    } catch (error) {
      console.error('Error getting flashcard lists:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get flashcard lists'
      });
    }
  },

  /**
   * Add flashcard to list
   */
  addCardToList: async (req, res) => {
    try {
      const { uid } = req.user;
      const { listId } = req.params;
      const { flashcardId } = req.body;

      console.log('Adding flashcard to list:', { listId, flashcardId, uid });

      const result = await firebaseService.addCardToList(uid, listId, flashcardId);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error adding card to list:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to add card to list'
      });
    }
  },

  /**
   * Remove flashcard from list
   */
  removeCardFromList: async (req, res) => {
    try {
      const { uid } = req.user;
      const { listId, cardId } = req.params;

      console.log('Removing flashcard from list:', { listId, cardId, uid });

      const result = await firebaseService.removeCardFromList(uid, listId, cardId);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error removing card from list:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to remove card from list'
      });
    }
  },

  /**
   * Debug endpoint to check what documents are found
   */
  debugDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Debug: Getting documents for user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);
      console.log('Debug: Found courses:', courses.length);

      // Get Google Docs collection
      const allGoogleDocs = await firebaseService.getAllGoogleDocs(uid);
      console.log('Debug: Found Google Docs:', allGoogleDocs.length);

      // Get assignments
      const allAssignments = await firebaseService.getAllUserAssignments(uid);
      console.log('Debug: Found assignments:', allAssignments.length);

      res.json({
        success: true,
        debug: {
          coursesCount: courses.length,
          googleDocsCount: allGoogleDocs.length,
          assignmentsCount: allAssignments.length,
          courses: courses.map(c => ({ id: c.id, name: c.name, code: c.course_code })),
          googleDocs: allGoogleDocs.map(d => ({
            id: d.id,
            title: d.title,
            type: d.type,
            courseId: d.courseId,
            assignmentId: d.assignmentId
          })),
          sampleAssignments: allAssignments.slice(0, 3).map(a => ({
            id: a.id,
            name: a.name,
            course_id: a.course_id
          }))
        }
      });
    } catch (error) {
      console.error('Error in debug endpoint:', error);
      res.status(500).json({
        success: false,
        error: 'Debug failed'
      });
    }
  }
};

module.exports = flashcardController;
