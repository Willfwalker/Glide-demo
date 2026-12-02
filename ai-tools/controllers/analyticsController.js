const firebaseService = require('../services/firebase');
const academicAnalyticsService = require('../services/academicAnalyticsService');

const analyticsController = {
  /**
   * Generate comprehensive academic analytics for a user
   */
  generateAnalytics: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Generating academic analytics for user:', uid);

      // Collect performance data from Firebase
      const performanceData = await collectPerformanceData(uid);

      if (!performanceData) {
        return res.status(404).json({
          success: false,
          error: 'No academic data found for analysis'
        });
      }

      console.log('Performance data collected:', {
        assignmentCount: performanceData.assignments?.length || 0,
        submissionCount: performanceData.submissions?.length || 0,
        gradeCount: performanceData.grades?.length || 0,
        quizCount: performanceData.quizzes?.length || 0
      });

      // Generate AI analysis using Gemini
      const analytics = await academicAnalyticsService.generateAcademicAnalytics(performanceData);

      // Store analytics results in Firebase
      await firebaseService.storeAnalytics(uid, analytics);

      console.log('Analytics generated and stored successfully');

      res.json({
        success: true,
        analytics
      });
    } catch (error) {
      console.error('Error generating analytics:', error);
      res.status(500).json({
        success: false,
        error: `Failed to generate analytics: ${error.message}`
      });
    }
  },

  /**
   * Get the latest analytics for a user
   */
  getLatestAnalytics: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting latest analytics for user:', uid);

      const analytics = await firebaseService.getLatestAnalytics(uid);

      if (!analytics) {
        return res.json({
          success: true,
          analytics: null,
          message: 'No analytics found'
        });
      }

      res.json({
        success: true,
        analytics
      });
    } catch (error) {
      console.error('Error getting latest analytics:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get analytics: ${error.message}`
      });
    }
  },

  /**
   * Get analytics history for a user
   */
  getAnalyticsHistory: async (req, res) => {
    try {
      const { uid } = req.user;
      const { limit = 10 } = req.query;

      console.log('Getting analytics history for user:', uid, 'limit:', limit);

      const history = await firebaseService.getAnalyticsHistory(uid, parseInt(limit));

      res.json({
        success: true,
        history
      });
    } catch (error) {
      console.error('Error getting analytics history:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get analytics history: ${error.message}`
      });
    }
  }
};

/**
 * Collect comprehensive performance data from Firebase
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Performance data object
 */
async function collectPerformanceData(uid) {
  try {
    console.log('Collecting performance data for user:', uid);

    // Get user's courses with enrollment data (needed for letter grades)
    const courses = await firebaseService.getUserCourses(uid);
    if (!courses || courses.length === 0) {
      console.log('No courses found for user');
      return null;
    }

    const currentDate = new Date();
    const currentSemesterStart = new Date(currentDate.getFullYear(), currentDate.getMonth() >= 8 ? 8 : 0, 1); // Aug 1 or Jan 1

    // Collect data from all courses
    let allAssignments = [];
    let allSubmissions = [];
    let allGrades = [];
    let allQuizzes = [];
    let allQuizSubmissions = [];
    let courseGrades = []; // New: collect course-level letter grades

    for (const course of courses) {
      const courseId = course.id.toString();

      try {
        // Get assignments
        const assignments = await firebaseService.getCourseAssignments(uid, courseId);
        if (assignments && assignments.length > 0) {
          allAssignments.push(...assignments.map(a => ({ ...a, course_id: parseInt(courseId), course_name: course.name })));
        }

        // Get submissions
        const submissions = await firebaseService.getCourseSubmissions(uid, courseId);
        if (submissions && submissions.length > 0) {
          allSubmissions.push(...submissions.map(s => ({ ...s, course_id: parseInt(courseId), course_name: course.name })));
        }

        // Get assignment-level grades - extract from course grades and submissions
        const courseGradeData = await firebaseService.getCourseGrades(uid, courseId);
        const assignmentGrades = await extractAssignmentGrades(courseGradeData, assignments, submissions, courseId, course.name);
        if (assignmentGrades && assignmentGrades.length > 0) {
          allGrades.push(...assignmentGrades);
        }

        // Extract course-level letter grade from enrollment data (following dashboard pattern)
        const enrollment = course.enrollments ?
          course.enrollments.find(e => e.type === 'student') : null;

        if (enrollment) {
          const hasGrade = enrollment &&
                          (enrollment.computed_current_score !== undefined ||
                           enrollment.computed_final_score !== undefined);

          const gradeLetter = hasGrade ?
            (enrollment.computed_current_grade !== undefined ?
              enrollment.computed_current_grade :
              enrollment.computed_final_grade) : null;

          const gradeScore = hasGrade ?
            (enrollment.computed_current_score !== undefined ?
              enrollment.computed_current_score :
              enrollment.computed_final_score) : null;

          if (gradeLetter) {
            courseGrades.push({
              course_id: parseInt(courseId),
              course_name: course.name,
              grade: gradeLetter,
              score: gradeScore,
              enrollment_type: enrollment.type
            });
          }
        }

        // Get quizzes
        const quizzes = await firebaseService.getCourseQuizzes(uid, courseId);
        if (quizzes && quizzes.length > 0) {
          allQuizzes.push(...quizzes.map(q => ({ ...q, course_id: parseInt(courseId), course_name: course.name })));
        }

        // Get quiz submissions
        const quizSubmissions = await firebaseService.getCourseQuizSubmissions(uid, courseId);
        if (quizSubmissions && quizSubmissions.length > 0) {
          allQuizSubmissions.push(...quizSubmissions.map(qs => ({ ...qs, course_id: parseInt(courseId), course_name: course.name })));
        }
      } catch (courseError) {
        console.warn(`Error collecting data for course ${courseId}:`, courseError.message);
        // Continue with other courses
      }
    }

    // Filter to current semester assignments only
    const currentAssignments = allAssignments.filter(a => {
      if (!a.due_at) return false;
      const dueDate = new Date(a.due_at);
      return dueDate >= currentSemesterStart;
    });

    // Only include submissions that have actual submission data and match current assignments
    const validSubmissions = allSubmissions.filter(s => {
      // Must have assignment_id to match
      if (!s.assignment_id) return false;

      // Must match an assignment from current semester
      const matchingAssignment = currentAssignments.find(a =>
        a.id === s.assignment_id && a.course_id === s.course_id
      );

      return !!matchingAssignment;
    });

    // Only include assignment-level grades that match current assignments
    const currentGrades = allGrades.filter(g => {
      if (!g.assignment_id) return false;

      // Must match an assignment from current semester
      const matchingAssignment = currentAssignments.find(a =>
        a.id === g.assignment_id && a.course_id === g.course_id
      );

      return !!matchingAssignment;
    });

    // Filter course-level grades to current semester courses
    const currentCourseGrades = courseGrades.filter(cg => {
      return courses.some(c => c.id === cg.course_id);
    });

    // Filter quizzes to current semester
    const currentQuizzes = allQuizzes.filter(q => {
      if (!q.due_at) return false;
      const dueDate = new Date(q.due_at);
      return dueDate >= currentSemesterStart;
    });

    // Only include quiz submissions that match current quizzes
    const validQuizSubmissions = allQuizSubmissions.filter(qs => {
      if (!qs.finished_at || !qs.quiz_id) return false;

      const finishedDate = new Date(qs.finished_at);
      if (finishedDate < currentSemesterStart) return false;

      // Must match a quiz from current semester
      const matchingQuiz = currentQuizzes.find(q =>
        q.id === qs.quiz_id && q.course_id === qs.course_id
      );

      return !!matchingQuiz;
    });

    // Get study habits data (Google Docs usage, study tool usage)
    const studyHabits = await collectStudyHabitsData(uid);

    // Get historical data for trend analysis
    const historicalData = await collectHistoricalData(uid, currentSemesterStart);

    const performanceData = {
      userId: uid,
      courses: courses,
      assignments: currentAssignments,
      submissions: validSubmissions,
      grades: currentGrades,
      courseGrades: currentCourseGrades, // New: course-level letter grades
      quizzes: currentQuizzes,
      quizSubmissions: validQuizSubmissions,
      studyHabits: studyHabits,
      historicalData: historicalData, // New: historical trends
      collectedAt: new Date().toISOString(),
      dataRange: {
        from: currentSemesterStart.toISOString(),
        to: currentDate.toISOString()
      }
    };

    console.log('Performance data collection complete:', {
      courses: courses.length,
      assignments: currentAssignments.length,
      submissions: validSubmissions.length,
      assignmentGrades: currentGrades.length,
      courseGrades: currentCourseGrades.length,
      quizzes: currentQuizzes.length,
      quizSubmissions: validQuizSubmissions.length
    });

    return performanceData;
  } catch (error) {
    console.error('Error collecting performance data:', error);
    throw error;
  }
}

/**
 * Collect study habits data
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Study habits data
 */
async function collectStudyHabitsData(uid) {
  try {
    // Get Google Docs created (notes)
    const googleDocs = await firebaseService.getUserGoogleDocs(uid);

    // Get study tool usage (this would need to be tracked in Firebase)
    // For now, we'll use a placeholder structure
    const studyHabits = {
      noteTakingFrequency: googleDocs ? googleDocs.length : 0,
      studyToolUsage: {
        flashcards: 0, // Would be tracked from flashcard maker usage
        studyGuides: 0, // Would be tracked from study guide maker usage
        practiceQuizzes: 0, // Would be tracked from practice quiz usage
        documentAnalysis: 0 // Would be tracked from document analyzer usage
      },
      lastNoteDate: googleDocs && googleDocs.length > 0 ?
        Math.max(...googleDocs.map(doc => new Date(doc.createdAt || doc.updatedAt).getTime())) : null
    };

    return studyHabits;
  } catch (error) {
    console.error('Error collecting study habits data:', error);
    return {
      noteTakingFrequency: 0,
      studyToolUsage: {
        flashcards: 0,
        studyGuides: 0,
        practiceQuizzes: 0,
        documentAnalysis: 0
      },
      lastNoteDate: null
    };
  }
}

/**
 * Extract individual assignment grades from course grade data and submissions
 * @param {Array} courseGradeData - Course-level grade documents from Firebase
 * @param {Array} assignments - Course assignments
 * @param {Array} submissions - Course submissions
 * @param {string} courseId - Course ID
 * @param {string} courseName - Course name
 * @returns {Array} Individual assignment grades
 */
async function extractAssignmentGrades(courseGradeData, assignments, submissions, courseId, courseName) {
  try {
    const assignmentGrades = [];

    // Process course-level grade data
    for (const courseGrade of courseGradeData) {
      if (courseGrade.assignment_grades && Array.isArray(courseGrade.assignment_grades)) {
        // Extract individual assignment grades from the assignment_grades array
        for (const assignmentGrade of courseGrade.assignment_grades) {
          if (assignmentGrade.assignment_id && assignmentGrade.score !== null && assignmentGrade.score !== undefined) {
            assignmentGrades.push({
              assignment_id: assignmentGrade.assignment_id,
              course_id: parseInt(courseId),
              course_name: courseName,
              score: assignmentGrade.score,
              points_possible: assignmentGrade.points_possible || null,
              grade: assignmentGrade.grade || null,
              graded_at: assignmentGrade.graded_at || null,
              dataSource: 'firebase_course_grades'
            });
          }
        }
      }
    }

    // Also extract grades from submissions (Canvas stores grades in submissions too)
    for (const submission of submissions) {
      if (submission.assignment_id && submission.score !== null && submission.score !== undefined) {
        // Check if we already have this grade from course data
        const existingGrade = assignmentGrades.find(g =>
          g.assignment_id === submission.assignment_id && g.course_id === parseInt(courseId)
        );

        if (!existingGrade) {
          // Find the assignment to get points_possible
          const assignment = assignments.find(a => a.id === submission.assignment_id);

          assignmentGrades.push({
            assignment_id: submission.assignment_id,
            course_id: parseInt(courseId),
            course_name: courseName,
            score: submission.score,
            points_possible: assignment?.points_possible || null,
            grade: submission.grade || null,
            graded_at: submission.graded_at || null,
            dataSource: 'firebase_submissions'
          });
        }
      }
    }

    console.log(`Extracted ${assignmentGrades.length} assignment grades for course ${courseId}`);
    return assignmentGrades;
  } catch (error) {
    console.error('Error extracting assignment grades:', error);
    return [];
  }
}

/**
 * Collect historical performance data for trend analysis
 * @param {string} uid - User ID
 * @param {Date} currentSemesterStart - Start of current semester
 * @returns {Promise<Object>} Historical performance data
 */
async function collectHistoricalData(uid, currentSemesterStart) {
  try {
    console.log('Collecting historical data for trend analysis...');

    // Get data from previous semester (6 months back)
    const sixMonthsAgo = new Date(currentSemesterStart);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // Get historical assignments and submissions
    const historicalAssignments = [];
    const historicalSubmissions = [];
    const historicalGrades = [];

    // Get user's courses (including past courses)
    const allCourses = await firebaseService.getUserCourses(uid);

    for (const course of allCourses) {
      const courseId = course.id.toString();

      try {
        // Get assignments from the past 6 months
        const assignments = await firebaseService.getCourseAssignments(uid, courseId);
        const pastAssignments = assignments.filter(a => {
          if (!a.due_at) return false;
          const dueDate = new Date(a.due_at);
          return dueDate >= sixMonthsAgo && dueDate < currentSemesterStart;
        });

        if (pastAssignments.length > 0) {
          historicalAssignments.push(...pastAssignments.map(a => ({
            ...a,
            course_id: parseInt(courseId),
            course_name: course.name
          })));
        }

        // Get historical submissions
        const submissions = await firebaseService.getCourseSubmissions(uid, courseId);
        const pastSubmissions = submissions.filter(s => {
          if (!s.submitted_at) return false;
          const submittedDate = new Date(s.submitted_at);
          return submittedDate >= sixMonthsAgo && submittedDate < currentSemesterStart;
        });

        if (pastSubmissions.length > 0) {
          historicalSubmissions.push(...pastSubmissions.map(s => ({
            ...s,
            course_id: parseInt(courseId),
            course_name: course.name
          })));
        }

        // Get historical grades
        const courseGradeData = await firebaseService.getCourseGrades(uid, courseId);
        const pastGrades = await extractAssignmentGrades(courseGradeData, pastAssignments, pastSubmissions, courseId, course.name);

        if (pastGrades.length > 0) {
          historicalGrades.push(...pastGrades);
        }

      } catch (courseError) {
        console.warn(`Error collecting historical data for course ${courseId}:`, courseError.message);
      }
    }

    // Calculate historical trends
    const trends = calculatePerformanceTrends(historicalAssignments, historicalSubmissions, historicalGrades);

    console.log(`Collected historical data: ${historicalAssignments.length} assignments, ${historicalSubmissions.length} submissions, ${historicalGrades.length} grades`);

    return {
      assignments: historicalAssignments,
      submissions: historicalSubmissions,
      grades: historicalGrades,
      trends: trends,
      dataRange: {
        from: sixMonthsAgo.toISOString(),
        to: currentSemesterStart.toISOString()
      }
    };
  } catch (error) {
    console.error('Error collecting historical data:', error);
    return {
      assignments: [],
      submissions: [],
      grades: [],
      trends: {},
      dataRange: null
    };
  }
}

/**
 * Calculate performance trends from historical data
 * @param {Array} assignments - Historical assignments
 * @param {Array} submissions - Historical submissions
 * @param {Array} grades - Historical grades
 * @returns {Object} Performance trends
 */
function calculatePerformanceTrends(assignments, submissions, grades) {
  try {
    const trends = {};

    // Calculate submission rate trend
    const submittedAssignments = assignments.filter(a => {
      return submissions.some(s => s.assignment_id === a.id && s.course_id === a.course_id);
    });

    trends.submissionRate = assignments.length > 0 ?
      (submittedAssignments.length / assignments.length) * 100 : 0;

    // Calculate late submission trend
    const lateSubmissions = submissions.filter(s => s.late === true);
    trends.lateSubmissionRate = submissions.length > 0 ?
      (lateSubmissions.length / submissions.length) * 100 : 0;

    // Calculate grade trend
    const validGrades = grades.filter(g =>
      g.score !== null && g.score !== undefined &&
      g.points_possible !== null && g.points_possible > 0
    );

    if (validGrades.length > 0) {
      const gradePercentages = validGrades.map(g => (g.score / g.points_possible) * 100);
      trends.averageGrade = gradePercentages.reduce((sum, grade) => sum + grade, 0) / gradePercentages.length;

      // Calculate grade consistency (standard deviation)
      const mean = trends.averageGrade;
      const variance = gradePercentages.reduce((sum, grade) => sum + Math.pow(grade - mean, 2), 0) / gradePercentages.length;
      trends.gradeConsistency = Math.sqrt(variance);
    } else {
      trends.averageGrade = 0;
      trends.gradeConsistency = 0;
    }

    // Calculate improvement patterns
    trends.improvementAreas = [];

    if (trends.submissionRate < 90) {
      trends.improvementAreas.push({
        area: 'Assignment Submission',
        currentRate: trends.submissionRate,
        priority: 'high'
      });
    }

    if (trends.lateSubmissionRate > 20) {
      trends.improvementAreas.push({
        area: 'Deadline Management',
        currentRate: trends.lateSubmissionRate,
        priority: 'high'
      });
    }

    if (trends.averageGrade < 75) {
      trends.improvementAreas.push({
        area: 'Academic Performance',
        currentRate: trends.averageGrade,
        priority: 'medium'
      });
    }

    return trends;
  } catch (error) {
    console.error('Error calculating performance trends:', error);
    return {};
  }
}

module.exports = analyticsController;
