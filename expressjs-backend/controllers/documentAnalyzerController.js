const firebaseService = require('../services/firebaseService');
const googleService = require('../services/googleService');
const documentAnalysisService = require('../services/documentAnalysisService');
const { normalizeTermName } = require('../utils/textNormalization');

const documentAnalyzerController = {
  /**
   * Get available courses for document analysis grouped by semester
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting available courses for document analysis for user:', uid);

      // Get user's courses (same as study guide and flashcard makers)
      const courses = await firebaseService.getUserCourses(uid);

      if (!courses || courses.length === 0) {
        return res.json({
          success: true,
          semesters: [],
          message: 'No courses found'
        });
      }

      // Transform courses and group by semester
      const coursesBySemester = {};

      courses.forEach(course => {
        const normalizedTerm = normalizeTermName(course.term || 'Unknown Term');

        if (!coursesBySemester[normalizedTerm]) {
          coursesBySemester[normalizedTerm] = [];
        }

        coursesBySemester[normalizedTerm].push({
          id: course.id.toString(),
          name: course.name,
          code: course.course_code,
          term: normalizedTerm,
          isCurrent: course.workflow_state === 'available',
          isExpanded: false,
          isLoading: false
        });
      });

      // Helper function to get term priority (same as frontend)
      const getTermPriority = (term) => {
        if (term.includes('2025')) {
          if (term.includes('Spring')) return 20;
          if (term.includes('Winter')) return 19;
          return 18;
        }
        if (term.includes('2024')) {
          if (term.includes('Fall')) return 17;
          if (term.includes('Summer')) return 16;
          if (term.includes('Spring')) return 15;
          if (term.includes('Winter')) return 14;
          return 13;
        }
        if (term.includes('2023')) {
          if (term.includes('Fall')) return 12;
          if (term.includes('Summer')) return 11;
          if (term.includes('Spring')) return 10;
          if (term.includes('Winter')) return 9;
          return 8;
        }
        return 0;
      };

      // Sort semesters by priority (most recent first)
      const sortedSemesters = Object.keys(coursesBySemester).sort((a, b) => {
        return getTermPriority(b) - getTermPriority(a);
      });

      // Create semester objects with courses
      const semesters = sortedSemesters.map(semesterName => {
        const semesterCourses = coursesBySemester[semesterName];

        // Sort courses within semester by name
        semesterCourses.sort((a, b) => a.name.localeCompare(b.name));

        // Determine if this is the current semester
        const isCurrent = getTermPriority(semesterName) >= 17; // 2024 Fall or newer

        return {
          name: semesterName,
          isCurrent: isCurrent,
          courseCount: semesterCourses.length,
          courses: semesterCourses
        };
      });

      console.log(`Found ${courses.length} courses across ${semesters.length} semesters for document analysis`);

      res.json({
        success: true,
        semesters: semesters
      });
    } catch (error) {
      console.error('Error getting courses for document analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get courses for document analysis'
      });
    }
  },

  /**
   * Get documents for a specific course for document analysis
   */
  getCourseDocuments: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      console.log(`Getting documents for course ${courseId}, user: ${uid}`);

      // Get Google Docs (notes and assignments) for this course (same as study guide maker)
      const googleDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'note');
      const assignmentDocs = await firebaseService.getCourseGoogleDocs(uid, courseId, 'assignment');

      // Get assignments from Firebase (same as study guide maker)
      const assignments = await firebaseService.getCourseAssignments(uid, courseId);

      // Format documents (same structure as study guide maker)
      const notes = googleDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title,
        type: 'note',
        courseId: courseId,
        courseName: `Course ${courseId}`,
        createdDate: doc.createdAt
      }));

      const assignmentDetails = assignments.map(assignment => ({
        id: assignment.id.toString(),
        name: assignment.name,
        type: 'assignment_detail',
        courseId: courseId,
        courseName: `Course ${courseId}`,
        description: assignment.description,
        dueDate: assignment.due_at,
        points: assignment.points_possible,
        createdDate: assignment.created_at
      }));

      const assignmentDocuments = assignmentDocs.map(doc => ({
        id: doc.documentId,
        name: doc.title,
        type: 'assignment_doc',
        courseId: courseId,
        courseName: `Course ${courseId}`,
        createdDate: doc.createdAt
      }));

      const totalDocuments = notes.length + assignmentDetails.length + assignmentDocuments.length;

      console.log(`Found ${totalDocuments} documents for course ${courseId}: ${notes.length} notes, ${assignmentDetails.length} assignment details, ${assignmentDocuments.length} assignment docs`);

      res.json({
        success: true,
        documents: {
          notes: notes,
          assignmentDetails: assignmentDetails,
          assignmentDocs: assignmentDocuments
        },
        totalDocuments: totalDocuments
      });
    } catch (error) {
      console.error('Error getting course documents for document analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get course documents for document analysis'
      });
    }
  },

  /**
   * Get content for a specific document
   */
  getDocumentContent: async (req, res) => {
    try {
      const { uid } = req.user;
      const { documentId } = req.params;

      console.log('Getting content for document:', documentId, 'user:', uid);

      let content = '';
      let documentName = '';

      try {
        // Try to get Google Doc content first (use getGoogleDocById for full content)
        const googleDoc = await firebaseService.getGoogleDocById(uid, documentId);

        if (googleDoc) {
          documentName = googleDoc.title;

          // If content is missing or just metadata, fetch from Google Docs API
          if (!googleDoc.content || googleDoc.content.trim() === '' || googleDoc.content.startsWith('Document:')) {
            try {
              console.log(`[DocumentAnalyzer] Content missing for document ${documentId}, fetching from Google Docs API`);
              console.log(`[DocumentAnalyzer] Current content: "${googleDoc.content}"`);
              console.log(`[DocumentAnalyzer] About to call googleService.getDocumentContent with uid: ${uid}, documentId: ${documentId}`);
              content = await googleService.getDocumentContent(uid, documentId);
              console.log(`[DocumentAnalyzer] Successfully fetched ${content.length} characters from Google Docs API`);
              console.log(`[DocumentAnalyzer] Content preview: "${content.substring(0, 200)}..."`);
            } catch (googleError) {
              console.error(`[DocumentAnalyzer] Failed to fetch from Google Docs API for ${documentId}:`, googleError.message);
              console.error(`[DocumentAnalyzer] Full error:`, googleError);

              // Check if this is an authentication error
              if (googleError.message === 'GOOGLE_AUTH_EXPIRED' || googleError.message.includes('Google tokens not found')) {
                console.log(`[DocumentAnalyzer] Google authentication required for user ${uid}`);
                return res.status(401).json({
                  success: false,
                  error: 'Google OAuth required. Please authenticate with Google first.',
                  requiresAuth: true
                });
              }

              // Log detailed error and throw explicit error instead of using fallback
              console.error(`[DocumentAnalyzer] Failed to retrieve content for document: ${documentId}`, {
                documentId: documentId,
                documentType: googleDoc.type || 'unknown',
                documentTitle: googleDoc.title || 'Untitled Document',
                reason: 'Google Docs API error'
              });

              throw new Error(`Unable to read content from document "${googleDoc.title || documentId}": Google Docs API error`);
            }
          } else {
            // Use existing content from Firebase
            content = googleDoc.content;
            console.log(`[DocumentAnalyzer] Using existing content from Firebase: ${content.length} characters`);
          }
        } else {
          // Try to get assignment content
          const assignment = await firebaseService.getAssignmentById(uid, documentId);
          
          if (assignment) {
            content = `Assignment: ${assignment.name}\n\nDescription:\n${assignment.description || 'No description available'}\n\nPoints: ${assignment.points_possible || 'N/A'}`;
            documentName = assignment.name;
          } else {
            // Try to get note content
            const note = await firebaseService.getNoteById(uid, documentId);
            
            if (note) {
              content = note.content || note.description || 'No content available';
              documentName = note.title || note.name;
            }
          }
        }
      } catch (docError) {
        console.warn(`Error getting content for document ${documentId}:`, docError);
      }

      if (!content) {
        return res.status(404).json({
          success: false,
          error: 'Document not found or has no content'
        });
      }

      console.log(`Retrieved content for document ${documentId}: ${content.length} characters`);

      res.json({
        success: true,
        content: content,
        documentName: documentName
      });
    } catch (error) {
      console.error('Error getting document content:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get document content'
      });
    }
  },

  /**
   * Analyze document content for structure, gaps, and flow
   */
  analyzeDocument: async (req, res) => {
    try {
      const { uid } = req.user;
      const { documentId, content } = req.body;

      console.log('Analyzing document for user:', uid, 'document:', documentId);

      if (!content || content.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Document content is required for analysis'
        });
      }

      // Use Gemini service to analyze the document
      const analysis = await documentAnalysisService.analyzeDocumentContent(content);

      console.log('Document analysis completed for document:', documentId);

      res.json({
        success: true,
        analysis: analysis
      });
    } catch (error) {
      console.error('Error analyzing document:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to analyze document content'
      });
    }
  }
};

module.exports = documentAnalyzerController;
