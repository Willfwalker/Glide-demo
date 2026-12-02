const firebaseService = require('../services/firebase');
const { getCurrentSemesterCourses } = require('../services/documentSelectionService');

/**
 * Notes Controller
 * Handles API endpoints for aggregating different types of notes
 */
const notesController = {
  /**
   * Get all notes for a specific course
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCourseNotes: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      console.log('Getting course notes for user:', uid, 'courseId:', courseId);

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required'
        });
      }

      // First check if this course is from the current semester
      const allCourses = await firebaseService.getUserCourses(uid);
      const currentSemesterCourses = getCurrentSemesterCourses(allCourses);
      const targetCourse = currentSemesterCourses.find(course => course.id.toString() === courseId.toString());

      if (!targetCourse) {
        console.log(`Course ${courseId} is not from current semester, returning empty results`);
        return res.json({
          success: true,
          notes: [],
          count: 0,
          message: 'Only current semester courses are shown'
        });
      }

      // Get all types of documents for this course (same as document selection service)
      const [rawNoteDocs, rawLectureNoteDocs, rawGuidedNoteDocs, rawMathNoteDocs] = await Promise.all([
        firebaseService.getCourseGoogleDocs(uid, courseId, 'note'),
        firebaseService.getCourseGoogleDocs(uid, courseId, 'lecture_notes'),
        firebaseService.getCourseGoogleDocs(uid, courseId, 'guided_notes'),
        firebaseService.getCourseGoogleDocs(uid, courseId, 'math_notes')
      ]);

      // Ensure all results are arrays
      const noteDocs = Array.isArray(rawNoteDocs) ? rawNoteDocs : [];
      const lectureNoteDocs = Array.isArray(rawLectureNoteDocs) ? rawLectureNoteDocs : [];
      const guidedNoteDocs = Array.isArray(rawGuidedNoteDocs) ? rawGuidedNoteDocs : [];
      const mathNoteDocs = Array.isArray(rawMathNoteDocs) ? rawMathNoteDocs : [];

      console.log(`Found documents for course ${courseId}:`, {
        notes: noteDocs.length,
        lectureNotes: lectureNoteDocs.length,
        guidedNotes: guidedNoteDocs.length,
        mathNotes: mathNoteDocs.length
      });

      // Transform all document types to match expected format
      const transformedNotes = [];

      // Regular notes
      noteDocs.forEach(doc => {
        if (doc.documentId && doc.documentUrl) {
          transformedNotes.push({
            documentId: doc.documentId,
            title: doc.title || doc.name || 'Untitled Note',
            createdAt: doc.createdAt || doc.created_at,
            documentUrl: doc.documentUrl || doc.url,
            type: 'note',
            courseId: courseId,
            courseName: doc.courseName
          });
        }
      });

      // Lecture notes
      lectureNoteDocs.forEach(doc => {
        if (doc.documentId && doc.documentUrl) {
          transformedNotes.push({
            documentId: doc.documentId,
            title: doc.title || doc.name || 'Lecture Notes',
            createdAt: doc.createdAt || doc.created_at,
            documentUrl: doc.documentUrl || doc.url,
            type: 'lecture_notes',
            courseId: courseId,
            courseName: doc.courseName
          });
        }
      });

      // Guided notes
      guidedNoteDocs.forEach(doc => {
        if (doc.documentId && doc.documentUrl) {
          transformedNotes.push({
            documentId: doc.documentId,
            title: doc.title || doc.name || 'Guided Notes',
            createdAt: doc.createdAt || doc.created_at,
            documentUrl: doc.documentUrl || doc.url,
            type: 'guided_notes',
            courseId: courseId,
            courseName: doc.courseName
          });
        }
      });

      // Math notes
      mathNoteDocs.forEach(doc => {
        if (doc.documentId && doc.documentUrl) {
          transformedNotes.push({
            documentId: doc.documentId,
            title: doc.title || doc.name || 'Math Notes',
            createdAt: doc.createdAt || doc.created_at,
            documentUrl: doc.documentUrl || doc.url,
            type: 'math_notes',
            courseId: courseId,
            courseName: doc.courseName
          });
        }
      });

      // Sort by creation date (newest first)
      transformedNotes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      console.log(`Found ${transformedNotes.length} notes for course ${courseId}`);

      res.json({
        success: true,
        notes: transformedNotes,
        count: transformedNotes.length
      });

    } catch (error) {
      console.error('Error getting course notes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get course notes',
        message: error.message
      });
    }
  },

  /**
   * Get all notes for the user across all courses
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getAllNotes: async (req, res) => {
    try {
      const { uid } = req.user;
      const { limit = 50 } = req.query;

      console.log('Getting all notes for user:', uid, 'limit:', limit);

      // Get user's courses first and filter to current semester only
      const allCourses = await firebaseService.getUserCourses(uid);
      const courses = getCurrentSemesterCourses(allCourses);
      const transformedNotes = [];

      console.log(`Filtered to ${courses.length} current semester courses out of ${allCourses.length} total courses`);

      // Get all document types for each course
      for (const course of courses) {
        try {
          const [rawNoteDocs, rawLectureNoteDocs, rawGuidedNoteDocs, rawMathNoteDocs] = await Promise.all([
            firebaseService.getCourseGoogleDocs(uid, course.id, 'note'),
            firebaseService.getCourseGoogleDocs(uid, course.id, 'lecture_notes'),
            firebaseService.getCourseGoogleDocs(uid, course.id, 'guided_notes'),
            firebaseService.getCourseGoogleDocs(uid, course.id, 'math_notes')
          ]);

          // Ensure all results are arrays
          const noteDocs = Array.isArray(rawNoteDocs) ? rawNoteDocs : [];
          const lectureNoteDocs = Array.isArray(rawLectureNoteDocs) ? rawLectureNoteDocs : [];
          const guidedNoteDocs = Array.isArray(rawGuidedNoteDocs) ? rawGuidedNoteDocs : [];
          const mathNoteDocs = Array.isArray(rawMathNoteDocs) ? rawMathNoteDocs : [];

          // Process all document types
          [...noteDocs, ...lectureNoteDocs, ...guidedNoteDocs, ...mathNoteDocs].forEach(doc => {
            if (doc.documentId && doc.documentUrl) {
              transformedNotes.push({
                documentId: doc.documentId,
                title: doc.title || doc.name || 'Untitled Note',
                createdAt: doc.createdAt || doc.created_at,
                documentUrl: doc.documentUrl || doc.url,
                type: doc.type || 'note',
                courseId: course.id.toString(),
                courseName: doc.courseName || course.name
              });
            }
          });
        } catch (error) {
          console.error(`Error getting notes for course ${course.id}:`, error);
          // Continue with other courses
        }
      }

      // Sort by creation date (newest first)
      transformedNotes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      // Apply limit
      const limitedNotes = transformedNotes.slice(0, parseInt(limit));

      console.log(`Found ${limitedNotes.length} total notes for user`);

      res.json({
        success: true,
        notes: limitedNotes,
        count: limitedNotes.length
      });

    } catch (error) {
      console.error('Error getting all notes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get notes',
        message: error.message
      });
    }
  }
};

module.exports = notesController;
