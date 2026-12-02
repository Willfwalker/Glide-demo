const firebaseService = require('./firebase');

/**
 * Unified Document Selection Service
 * Handles all document selection logic for AI tools
 * Provides consistent data structures and error handling
 */

/**
 * Get current semester courses based on semester filtering logic
 * @param {Array} courses - All user courses
 * @returns {Array} Current semester courses
 */
function getCurrentSemesterCourses(courses) {
  if (!courses || !Array.isArray(courses)) {
    return [];
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // JavaScript months are 0-indexed

  // Determine current semester
  let currentSemesterCode, currentSemesterTerm;
  if (currentMonth >= 8 && currentMonth <= 12) {
    // Fall semester (August - December)
    currentSemesterCode = `${currentYear}FA`;
    currentSemesterTerm = 'Fall';
  } else if (currentMonth >= 1 && currentMonth <= 5) {
    // Spring semester (January - May)
    currentSemesterCode = `${currentYear}SP`;
    currentSemesterTerm = 'Spring';
  } else {
    // Summer (June - July) - treat as Spring
    currentSemesterCode = `${currentYear}SP`;
    currentSemesterTerm = 'Spring';
  }

  console.log(`Filtering courses for current semester only: ${currentSemesterCode} (${currentSemesterTerm} ${currentYear})`);
  console.log(`Total courses before filtering: ${courses.length}`);

  // Log all courses with their term info for debugging
  courses.forEach(course => {
    const termInfo = course.term ? (typeof course.term === 'string' ? course.term : course.term.name) : 'No term';
    console.log(`  Course: "${course.name}" | Term: "${termInfo}" | Code: "${course.course_code || 'N/A'}"`);
  });

  const filteredCourses = courses.filter(course => {
    if (!course.name) return false;

    const courseName = course.name.toUpperCase();
    const courseCode = (course.course_code || '').toUpperCase();

    // Check for semester code in course name or code (legacy format)
    const hasCurrentSemesterCode = courseName.includes(currentSemesterCode) ||
                                   courseCode.includes(currentSemesterCode);

    // Check Canvas term format - more flexible matching
    let hasCanvasTermFormat = false;
    if (course.term) {
      const termName = typeof course.term === 'string' ? course.term : course.term.name;
      if (termName) {
        const termUpper = termName.toUpperCase();

        if (currentSemesterTerm === 'Fall') {
          // Match patterns like: "Fall 2026", "2026 Fall", "2026-2027 Fall", "Fall 2026 Traditional"
          hasCanvasTermFormat =
            termUpper.includes(`FALL ${currentYear}`) ||
            termUpper.includes(`${currentYear} FALL`) ||
            termUpper.includes(`${currentYear}-${currentYear + 1} FALL`) ||
            // Match year-only if it's the academic year (e.g., "2026" for Fall 2026 or "2026-2027")
            (termUpper.includes(`${currentYear}`) && termUpper.includes('FALL'));
        } else if (currentSemesterTerm === 'Spring') {
          // Match patterns like: "Spring 2026", "2026 Spring", "Spring 2026 Traditional"
          hasCanvasTermFormat =
            termUpper.includes(`SPRING ${currentYear}`) ||
            termUpper.includes(`${currentYear} SPRING`) ||
            // Match year-only if it's the Spring year (e.g., "2026" for Spring 2026)
            (termUpper.includes(`${currentYear}`) && termUpper.includes('SPRING'));
        }
      }
    }

    const isCurrentSemester = hasCurrentSemesterCode || hasCanvasTermFormat;

    if (isCurrentSemester) {
      console.log(`✅ Including course: ${course.name} (${currentSemesterCode})`);
    }

    return isCurrentSemester;
  });

  console.log(`Courses after filtering: ${filteredCourses.length}`);

  // If no courses match, log a warning
  if (filteredCourses.length === 0 && courses.length > 0) {
    console.warn(`⚠️ WARNING: No courses matched current semester filter (${currentSemesterCode}). This might indicate term data is missing or in an unexpected format.`);
    console.warn(`Consider refreshing Canvas courses to update term information.`);
  }

  return filteredCourses;
}

/**
 * Safely get course materials with error handling
 * @param {string} uid - User ID
 * @param {string|number} courseId - Course ID
 * @returns {Promise<Array>} Course materials array
 */
async function getCourseMaterials(uid, courseId) {
  try {
    console.log(`Getting materials for course ${courseId}, user: ${uid}`);
    const materials = await firebaseService.getClassMaterials(uid, courseId.toString());
    console.log(`Retrieved ${materials?.length || 0} materials for course ${courseId}`);
    return materials || [];
  } catch (error) {
    console.error(`Error getting materials for course ${courseId}:`, error);
    return [];
  }
}


/**
 * Get all lecture notes for a user from Firebase
 * Fetches all notes at once to avoid Firestore composite index issues
 * @param {string} uid - User ID
 * @returns {Promise<Array>} All lecture notes array
 */
async function getAllUserLectureNotes(uid) {
  try {
    console.log(`Getting all lecture notes for user: ${uid}`);
    // Fetch without courseId filter to avoid needing composite index (courseId + createdAt)
    const lectureNotes = await firebaseService.getUserLectureNotes(uid, null, 200);
    console.log(`Retrieved ${lectureNotes?.length || 0} total lecture notes for user`);
    return lectureNotes || [];
  } catch (error) {
    console.error(`Error getting lecture notes for user ${uid}:`, error);
    return [];
  }
}

/**
 * Filter lecture notes by courseId, handling type mismatches
 * @param {Array} allNotes - All user lecture notes
 * @param {string|number} courseId - Course ID to filter by
 * @returns {Array} Filtered lecture notes
 */
function filterNotesByCourseId(allNotes, courseId) {
  const courseIdStr = courseId.toString();
  return allNotes.filter(note => {
    const noteCourseId = (note.courseId || '').toString();
    return noteCourseId === courseIdStr;
  });
}

/**
 * Format course documents into consistent structure
 * @param {Object} course - Course object
 * @param {Array} materials - Course materials
 * @param {Array} lectureNotes - Lecture notes from Firebase
 * @returns {Object} Formatted course with documents
 */
function formatCourseDocuments(course, materials, lectureNotes = []) {
  // Ensure materials is an array
  const safeMaterials = Array.isArray(materials) ? materials : [];
  const safeLectureNotes = Array.isArray(lectureNotes) ? lectureNotes : [];

  // Format course materials
  const formattedMaterials = safeMaterials.map(material => ({
    id: material.id.toString(),
    name: material.name || material.filename || 'Untitled Material',
    type: 'material',
    courseId: course.id.toString(),
    courseName: course.name || `Course ${course.id}`,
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

  // Format lecture notes as documents
  const formattedNotes = safeLectureNotes.map(note => ({
    id: note.id || note.jobId || `lecture_${Date.now()}`,
    name: note.title || note.lectureTitle || 'Untitled Lecture Notes',
    type: 'lecture_notes',
    courseId: course.id.toString(),
    courseName: course.name || `Course ${course.id}`,
    createdDate: note.createdAt ? (note.createdAt.toDate ? note.createdAt.toDate().toISOString() : note.createdAt) : null,
    content: note.summary || note.detailedNotes || '',
    wordCount: note.wordCount || null,
    duration: note.duration || null
  }));

  return {
    id: course.id.toString(),
    name: course.name,
    code: course.course_code || course.code,
    term: course.term || 'Current',
    isCurrent: course.isCurrent || course.workflow_state === 'available',
    totalDocuments: formattedNotes.length + formattedMaterials.length,
    documents: {
      notes: formattedNotes,
      materials: formattedMaterials
    }
  };
}

/**
 * Get available courses grouped by semester for document selection
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Semesters with courses and documents
 */
async function getAvailableDocuments(uid) {
  try {
    console.log('Getting available courses grouped by semester for document selection:', { uid });

    // Get user's courses
    const courses = await firebaseService.getUserCourses(uid);

    if (!courses || courses.length === 0) {
      return {
        success: true,
        semesters: [],
        message: 'No courses found'
      };
    }

    // Filter to current semester courses
    const currentSemesterCourses = getCurrentSemesterCourses(courses);

    if (currentSemesterCourses.length === 0) {
      return {
        success: true,
        semesters: [],
        message: 'No current semester courses found'
      };
    }

    // Fetch all lecture notes once upfront to avoid per-course Firestore queries
    const allLectureNotes = await getAllUserLectureNotes(uid);

    // Group courses by semester and get their documents
    const semesterMap = new Map();

    for (const course of currentSemesterCourses) {
      try {
        // Get course materials
        const materials = await getCourseMaterials(uid, course.id);

        // Filter lecture notes for this course from the pre-fetched set
        const lectureNotes = filterNotesByCourseId(allLectureNotes, course.id);

        // Include courses that have materials or lecture notes
        if (materials.length > 0 || lectureNotes.length > 0) {
          const formattedCourse = formatCourseDocuments(course, materials, lectureNotes);

          // Group by semester
          const semesterName = course.term || 'Current Semester';
          if (!semesterMap.has(semesterName)) {
            semesterMap.set(semesterName, {
              name: semesterName,
              isCurrent: course.workflow_state === 'available',
              courseCount: 0,
              courses: []
            });
          }

          const semester = semesterMap.get(semesterName);
          semester.courses.push(formattedCourse);
          semester.courseCount++;
        }
      } catch (error) {
        console.error(`Error processing course ${course.id}:`, error);
        // Continue with other courses
      }
    }

    // Convert map to array and sort
    const semesters = Array.from(semesterMap.values()).sort((a, b) => {
      if (a.isCurrent && !b.isCurrent) return -1;
      if (!a.isCurrent && b.isCurrent) return 1;
      return b.name.localeCompare(a.name);
    });

    console.log(`Found ${semesters.length} semesters with materials`);

    return {
      success: true,
      semesters: semesters
    };
  } catch (error) {
    console.error('Error getting available documents:', error);
    throw error;
  }
}

/**
 * Get available courses (without documents) for quick loading
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Available courses
 */
async function getAvailableCourses(uid) {
  try {
    console.log('Getting available courses for document selection, user:', uid);

    // Get user's courses
    const courses = await firebaseService.getUserCourses(uid);

    // Filter courses to only include current semester courses
    const currentSemesterCourses = getCurrentSemesterCourses(courses);
    const coursesForSelection = currentSemesterCourses.length > 0 ? currentSemesterCourses : courses;

    console.log(`Filtered to ${currentSemesterCourses.length} current semester courses out of ${courses.length} total courses`);
    if (currentSemesterCourses.length === 0 && courses.length > 0) {
      console.warn('No courses matched current semester filter; returning all courses instead.');
    }

    // Return courses without documents for initial load
    const coursesData = coursesForSelection.map(course => ({
      id: course.id.toString(),
      name: course.name,
      code: course.course_code || course.code,
      term: course.term || 'Current',
      isCurrent: course.workflow_state === 'available'
    }));

    // Sort courses: current first, then by term
    coursesData.sort((a, b) => {
      if (a.isCurrent && !b.isCurrent) return -1;
      if (!a.isCurrent && b.isCurrent) return 1;
      return (b.term || '').localeCompare(a.term || '');
    });

    return {
      success: true,
      courses: coursesData
    };
  } catch (error) {
    console.error('Error getting available courses:', error);
    throw error;
  }
}

/**
 * Get documents for a specific course
 * @param {string} uid - User ID
 * @param {string} courseId - Course ID
 * @returns {Promise<Object>} Course documents
 */
async function getCourseDocuments(uid, courseId) {
  try {
    console.log(`Getting course documents for course ${courseId}, user: ${uid}`);

    // Get course materials and all lecture notes in parallel
    const [materials, allLectureNotes] = await Promise.all([
      getCourseMaterials(uid, courseId),
      getAllUserLectureNotes(uid)
    ]);

    // Filter lecture notes for this specific course
    const lectureNotes = filterNotesByCourseId(allLectureNotes, courseId);

    // Create a mock course object for formatting
    const course = {
      id: courseId,
      name: `Course ${courseId}`,
      course_code: '',
      term: 'Current',
      workflow_state: 'available'
    };

    const formattedCourse = formatCourseDocuments(course, materials, lectureNotes);

    console.log(`Found ${formattedCourse.totalDocuments} total documents for course ${courseId} (${lectureNotes.length} lecture notes, ${materials.length} materials)`);

    return {
      success: true,
      course: formattedCourse
    };
  } catch (error) {
    console.error(`Error getting documents for course ${courseId}:`, error);
    throw error;
  }
}

module.exports = {
  getCurrentSemesterCourses,
  getCourseMaterials,
  getAllUserLectureNotes,
  filterNotesByCourseId,
  formatCourseDocuments,
  getAvailableDocuments,
  getAvailableCourses,
  getCourseDocuments
};
