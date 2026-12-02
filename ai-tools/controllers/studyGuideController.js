const firebaseService = require('../services/firebase');
const studyGuideService = require('../services/studyGuideService');
const documentSelectionService = require('../services/documentSelectionService');
const documentReaderService = require('../services/documentReaderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { getCurrentSemesterCourses } = require('../services/documentSelectionService');
const { normalizeTermName } = require('../utils/textNormalization');
const { AI_TOOL_NAMES } = require('../utils/constants');

// Helper function to check if a course is from current semester
function isCurrentSemesterCourse(course, allCourses) {
  const currentSemesterCourses = getCurrentSemesterCourses(allCourses);
  return currentSemesterCourses.some(c => c.id === course.id);
}

const studyGuideController = {
  /**
   * Get available courses grouped by semester for study guide generation
   */
  getAvailableDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available documents for study guide generation, user:', uid);

      const result = await documentSelectionService.getAvailableDocuments(uid);
      res.json(result);
    } catch (error) {
      console.error('Error getting available documents for study guide generation:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available documents for study guide generation',
        details: error.message
      });
    }
  },

  /**
   * Get available courses and their documents for study guide generation (legacy method)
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

      console.log('Getting available courses and documents for study guide generation, user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Get Google Docs for each course
      const coursesWithDocuments = [];

      for (const course of currentSemesterCourses) {
        try {
          // Get Google Docs (all note types) for this course
          const googleDocs = await firebaseService.getCourseGoogleDocs(uid, course.id.toString(), 'note');
          const lectureNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id.toString(), 'lecture_notes');
          const guidedNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id.toString(), 'guided_notes');
          const mathNoteDocs = await firebaseService.getCourseGoogleDocs(uid, course.id.toString(), 'math_notes');

          // Get materials from Canvas via Express backend
          console.log(`[DEBUG] About to fetch materials for course ${course.id} in getAvailableCourses`);
          let materials = [];
          try {
            const materialsResponse = await firebaseService.getClassMaterials(uid, course.id.toString());
            materials = materialsResponse || [];
            console.log(`[DEBUG] Retrieved ${materials.length} materials for course ${course.id} in getAvailableCourses`);
          } catch (materialsError) {
            console.warn(`[DEBUG] Error fetching materials for course ${course.id} in getAvailableCourses:`, materialsError.message);
            // Continue without materials if there's an error
            materials = [];
          }

          // Format documents
          const notes = googleDocs.map(doc => ({
            id: doc.documentId,
            name: doc.title,
            type: 'note',
            courseId: course.id.toString(),
            courseName: course.name,
            createdDate: doc.createdAt
          }));

          // Format materials
          const formattedMaterials = materials.map(material => ({
            id: material.id.toString(),
            name: material.name || material.filename || 'Untitled Material',
            type: 'material',
            courseId: course.id.toString(),
            courseName: course.name,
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

          // Format lecture notes documents
          const formattedLectureNotes = lectureNoteDocs.map(doc => ({
            id: doc.documentId || doc.id,
            name: doc.title || 'Untitled Lecture Notes',
            type: 'lecture_notes',
            courseId: course.id.toString(),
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
            courseId: course.id.toString(),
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
            courseId: course.id.toString(),
            courseName: course.name,
            content: doc.content || doc.title,
            createdDate: doc.createdAt,
            documentUrl: doc.documentUrl || doc.url
          }));

          const allNotes = [...notes, ...formattedLectureNotes, ...formattedGuidedNotes, ...formattedMathNotes];

          if (allNotes.length > 0 || formattedMaterials.length > 0) {
            coursesWithDocuments.push({
              id: course.id.toString(),
              name: course.name,
              code: course.course_code,
              term: course.term || 'Current',
              isCurrent: isCurrentSemesterCourse(course, courses),
              materials: formattedMaterials,
              notes: allNotes,
              totalDocuments: allNotes.length + formattedMaterials.length
            });
          }
        } catch (courseError) {
          console.warn(`Error processing course ${course.id}:`, courseError);
          // Continue with other courses
        }
      }

      // Sort courses: current first, then by name
      coursesWithDocuments.sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1;
        if (!a.isCurrent && b.isCurrent) return 1;
        return a.name.localeCompare(b.name);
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
   * Get available courses (without documents) for study guide generation
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting available courses for study guide generation, user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      // Filter courses to only include current semester courses
      const currentSemesterCourses = getCurrentSemesterCourses(courses);

      console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);

      // Transform courses into semester-based structure
      const coursesData = currentSemesterCourses.map(course => ({
        id: course.id.toString(),
        name: course.name,
        code: course.course_code,
        term: course.term || 'Current',
        isCurrent: isCurrentSemesterCourse(course, courses)
      }));

      // Group courses by semester/term
      const semesterMap = new Map();

      coursesData.forEach(course => {
        const semesterName = course.term || 'Current';
        if (!semesterMap.has(semesterName)) {
          semesterMap.set(semesterName, {
            name: semesterName,
            isCurrent: course.isCurrent,
            courses: []
          });
        }
        semesterMap.get(semesterName).courses.push(course);
      });

      // Convert to array and sort
      const semesters = Array.from(semesterMap.values());

      // Sort semesters: current first, then by name
      semesters.sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1;
        if (!a.isCurrent && b.isCurrent) return 1;
        return a.name.localeCompare(b.name);
      });

      // Sort courses within each semester
      semesters.forEach(semester => {
        semester.courses.sort((a, b) => a.name.localeCompare(b.name));
      });

      console.log(`Found ${coursesData.length} courses in ${semesters.length} semesters`);

      res.json({
        success: true,
        semesters: semesters
      });
    } catch (error) {
      console.error('Error getting available courses:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available courses'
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

      // Get Google Docs (all note types) for this course
      const googleDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'note');
      const lectureNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'lecture_notes');
      const guidedNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'guided_notes');
      const mathNoteDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'math_notes');

      // Get materials from Canvas via Express backend
      console.log(`[DEBUG] About to fetch materials for course ${courseId}`);
      let materials = [];
      try {
        const materialsResponse = await firebaseService.getClassMaterials(uid, courseId);
        materials = materialsResponse || [];
        console.log(`[DEBUG] Retrieved ${materials.length} materials for course ${courseId}`);
      } catch (materialsError) {
        console.warn(`[DEBUG] Error fetching materials for course ${courseId}:`, materialsError.message);
        // Continue without materials if there's an error
        materials = [];
      }

      // Format documents
      const notes = googleDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title,
        type: 'note',
        courseId: courseId,
        courseName: doc.courseName || `Course ${courseId}`,
        createdDate: doc.createdAt
      }));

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

      // Format lecture notes
      const formattedLectureNotes = lectureNoteDocs.map(doc => ({
        id: doc.documentId || doc.id,
        name: doc.title || 'Untitled Lecture Notes',
        type: 'lecture_notes',
        courseId: courseId,
        courseName: `Course ${courseId}`,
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
        courseName: `Course ${courseId}`,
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
        courseName: `Course ${courseId}`,
        content: doc.content || doc.title,
        createdDate: doc.createdAt,
        documentUrl: doc.documentUrl || doc.url
      }));

      const allNotes = [...notes, ...formattedLectureNotes, ...formattedGuidedNotes, ...formattedMathNotes];

      const documents = {
        notes: allNotes, // Combine all note types
        materials: formattedMaterials
      };

      const totalDocuments = allNotes.length + formattedMaterials.length;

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
        error: 'Failed to get course documents'
      });
    }
  },

  /**
   * Validate that selected documents exist and are accessible
   */
  validateDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { documentIds } = req.body;

      console.log('🔍 [StudyGuideController] Validating documents:', {
        uid,
        documentCount: documentIds?.length,
        documentIds: documentIds
      });

      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      // Validate documents using centralized document reader service
      const validation = await documentReaderService.validateDocumentsExist(uid, documentIds);

      console.log('🔍 [StudyGuideController] Validation result:', {
        validCount: validation.valid.length,
        invalidCount: validation.invalid.length,
        allValid: validation.allValid
      });

      res.json({
        success: true,
        validation: {
          allValid: validation.allValid,
          validDocuments: validation.valid,
          invalidDocuments: validation.invalid,
          totalValid: validation.valid.length,
          totalInvalid: validation.invalid.length
        }
      });
    } catch (error) {
      console.error('Error validating documents:', error);
      res.status(500).json({
        success: false,
        error: `Failed to validate documents: ${error.message}`
      });
    }
  },

  /**
   * Generate study guide from selected documents
   */
  generateStudyGuide: async (req, res) => {
    const startTime = Date.now();
    const uid = req.user?.uid;

    try {
      const { documentIds, studyGuideType, customPrompt, promptOnly, additionalContext, inlineDocuments } = req.body;

      console.log('🔍 [StudyGuideController] Generating study guide:', {
        uid,
        documentCount: documentIds?.length,
        documentIds: documentIds,
        studyGuideType,
        hasCustomPrompt: !!customPrompt,
        promptOnly,
        hasAdditionalContext: !!additionalContext,
        inlineDocumentCount: inlineDocuments?.length || 0
      });

      const hasInlineDocs = Array.isArray(inlineDocuments) && inlineDocuments.length > 0;
      const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

      if (!promptOnly && !hasDocumentIds && !hasInlineDocs) {
        return res.status(400).json({
          success: false,
          error: 'Document IDs are required'
        });
      }

      if (!studyGuideType) {
        return res.status(400).json({
          success: false,
          error: 'Study guide type is required'
        });
      }

      let documentContents;

      if (promptOnly) {
        // Prompt-only mode: use the user's prompt as content
        console.log(`🔍 [StudyGuideController] Prompt-only mode — using user prompt as content`);
        documentContents = [{
          id: 'prompt',
          name: 'User Prompt',
          content: additionalContext || 'Generate a comprehensive study guide.',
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

          console.log(`🔍 [StudyGuideController] Reading documents using centralized service`);
          console.log(`🔍 [StudyGuideController] Document IDs: ${JSON.stringify(documentIds)}`);

          try {
            documentContents = await documentReaderService.readDocuments(uid, documentIds, authToken);
          } catch (error) {
            console.error('🔍 [StudyGuideController] Error reading documents:', error.message);
            return res.status(400).json({
              success: false,
              error: error.message
            });
          }
        }

        // Merge in any inline documents (e.g. from OCR scan)
        if (hasInlineDocs) {
          console.log(`🔍 [StudyGuideController] Adding ${inlineDocuments.length} inline document(s)`);
          documentContents = [...documentContents, ...inlineDocuments];
        }
      }

      // Generate study guide using Gemini
      console.log('🔍 [StudyGuideController] Calling studyGuideService.generateStudyGuide...');
      const studyGuide = await studyGuideService.generateStudyGuide(documentContents, studyGuideType, customPrompt, uid, promptOnly ? null : additionalContext);
      console.log('🔍 [StudyGuideController] Study guide generated successfully:', !!studyGuide);

      console.log('Generated study guide successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.STUDY_GUIDE,
        {
          success: true,
          duration,
          metadata: {
            studyGuideType,
            hasCustomPrompt: !!customPrompt,
            documentCount: documentIds.length
          }
        }
      ).catch(err => console.error('[StudyGuideController] Analytics tracking error:', err));

      res.json({
        success: true,
        studyGuide
      });
    } catch (error) {
      console.error('Error generating study guide:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.STUDY_GUIDE,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[StudyGuideController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate study guide: ${error.message}`
      });
    }
  },

  /**
   * Save study guide to Firebase
   */
  saveStudyGuide: async (req, res) => {
    try {
      const { uid } = req.user;
      const { studyGuide } = req.body;

      console.log('Saving study guide:', {
        uid,
        hasStudyGuide: !!studyGuide
      });

      if (!studyGuide) {
        return res.status(400).json({
          success: false,
          error: 'Study guide is required'
        });
      }

      // Save study guide to Firebase
      const result = await firebaseService.saveStudyGuide(uid, studyGuide);

      console.log('Study guide saved successfully:', result);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error saving study guide:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save study guide: ${error.message}`
      });
    }
  },

  /**
   * Get saved study guides
   */
  getSavedStudyGuides: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting saved study guides for user:', uid);

      const studyGuides = await firebaseService.getSavedStudyGuides(uid);

      console.log(`Retrieved ${studyGuides.length} saved study guides`);

      // Organize by class
      const studyGuidesByClass = {};
      studyGuides.forEach(guide => {
        const classId = guide.courseId || 'unknown';
        if (!studyGuidesByClass[classId]) {
          studyGuidesByClass[classId] = {
            courseId: classId,
            courseName: guide.courseName || `Course ${classId}`,
            studyGuides: []
          };
        }
        studyGuidesByClass[classId].studyGuides.push(guide);
      });

      res.json({
        success: true,
        studyGuidesByClass,
        totalCount: studyGuides.length
      });
    } catch (error) {
      console.error('Error getting saved study guides:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get saved study guides'
      });
    }
  }
};

module.exports = studyGuideController;
