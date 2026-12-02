const firebaseService = require('../services/firebase');
const gradeImprovementService = require('../services/gradeImprovementService');
const gradeCalculationService = require('../services/gradeCalculationService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const canvasService = require('../services/canvasService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const gradeImprovementController = {
  /**
   * Get available courses for grade improvement analysis
   */
  getAvailableCourses: async (req, res) => {
    try {
      const { uid } = req.user;

      console.log('Getting available courses for grade improvement analysis for user:', uid);

      // Get user's courses
      const courses = await firebaseService.getUserCourses(uid);

      if (!courses || courses.length === 0) {
        return res.json({
          success: true,
          courses: [],
          message: 'No courses found'
        });
      }

      // Filter for current courses and format for selection
      const currentCourses = courses
        .filter(course => {
          // Include courses that are currently active or recently ended
          const now = new Date();
          const endDate = course.end_at ? new Date(course.end_at) : null;
          const startDate = course.start_at ? new Date(course.start_at) : null;
          
          // Include if no end date, or if ended within last 30 days, or currently active
          return !endDate || endDate > new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) || 
                 (startDate && startDate <= now && (!endDate || endDate >= now));
        })
        .map(course => ({
          id: course.id,
          name: course.name,
          code: course.course_code,
          term: course.enrollment_term_id,
          startDate: course.start_at,
          endDate: course.end_at
        }));

      console.log(`Found ${currentCourses.length} current courses for grade improvement analysis`);

      res.json({
        success: true,
        courses: currentCourses
      });
    } catch (error) {
      console.error('Error getting available courses for grade improvement:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get courses: ${error.message}`
      });
    }
  },

  /**
   * Calculate grade targets - what scores are needed to achieve A, B, or C
   * This is the NEW implementation that replaces AI-based grade improvement
   */
  calculateGradeTargets: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      console.log(`[Grade Targets] Calculating grade targets for course ${courseId}, user: ${uid}`);

      // Get all user courses and find the specific one
      const courses = await firebaseService.getUserCourses(uid);
      const course = courses.find(c => c.id === courseId || c.id === parseInt(courseId));

      if (!course) {
        return res.status(404).json({
          success: false,
          error: 'Course not found'
        });
      }

      // Extract current grade from course enrollment data
      let currentGrade = null;
      if (course.enrollments && course.enrollments.length > 0) {
        const studentEnrollment = course.enrollments.find(e => e.type === 'student');
        if (studentEnrollment) {
          currentGrade = studentEnrollment.computed_current_score !== undefined ?
            studentEnrollment.computed_current_score :
            studentEnrollment.computed_final_score;
        }
      }

      console.log(`[Grade Targets] Current grade for course ${courseId}: ${currentGrade}%`);

      if (currentGrade === null || currentGrade === undefined) {
        return res.status(400).json({
          success: false,
          error: 'No current grade available for this course'
        });
      }

      // Get assignments and submissions
      const assignments = await firebaseService.getCourseAssignments(uid, courseId);
      const submissions = await firebaseService.getCourseSubmissions(uid, courseId);

      // Merge submissions with assignments
      const submissionMap = new Map();
      if (submissions && submissions.length > 0) {
        submissions.forEach(submission => {
          submissionMap.set(submission.assignment_id, submission);
        });
      }

      if (assignments && assignments.length > 0) {
        assignments.forEach(assignment => {
          const submission = submissionMap.get(assignment.id);
          if (submission) {
            assignment.submission = submission;
          }
        });
      }

      // Categorize assignments
      const now = new Date();
      const pastAssignments = [];
      const upcomingAssignments = [];
      const pastQuizzes = [];
      const upcomingQuizzes = [];

      if (assignments && assignments.length > 0) {
        assignments.forEach(assignment => {
          const dueDate = assignment.due_at ? new Date(assignment.due_at) : null;
          const isQuiz = assignment.is_quiz_assignment ||
            (assignment.submission_types && assignment.submission_types.includes('online_quiz'));

          const assignmentData = {
            id: assignment.id,
            name: assignment.name,
            dueDate: assignment.due_at,
            pointsPossible: assignment.points_possible,
            score: assignment.submission?.score || null,
            grade: assignment.submission?.grade || null,
            graded: assignment.submission?.workflow_state === 'graded' ||
              (assignment.submission?.score !== null && assignment.submission?.score !== undefined)
          };

          if (dueDate) {
            if (dueDate < now) {
              if (isQuiz) {
                pastQuizzes.push({ ...assignmentData, title: assignmentData.name });
              } else {
                pastAssignments.push(assignmentData);
              }
            } else {
              if (isQuiz) {
                upcomingQuizzes.push({ ...assignmentData, title: assignmentData.name });
              } else {
                upcomingAssignments.push(assignmentData);
              }
            }
          }
        });
      }

      const performanceData = {
        courseId,
        pastAssignments,
        upcomingAssignments,
        pastQuizzes,
        upcomingQuizzes
      };

      // Calculate grade targets using the new service
      const gradeTargets = gradeCalculationService.calculateGradeTargets(performanceData, currentGrade);

      // Calculate maximum achievable grade
      const maxAchievable = gradeCalculationService.calculateMaximumAchievableGrade(performanceData, currentGrade);

      console.log(`[Grade Targets] Calculation complete:`, gradeTargets);
      console.log(`[Grade Targets] Max achievable grade:`, maxAchievable);

      // Get upcoming assignments with formatted data
      const upcomingWork = [
        ...(performanceData.upcomingAssignments || []),
        ...(performanceData.upcomingQuizzes || [])
      ].map(assignment => ({
        id: assignment.id,
        name: assignment.name || assignment.title,
        dueDate: assignment.dueDate,
        pointsPossible: assignment.pointsPossible || assignment.points_possible || 0
      }));

      res.json({
        success: true,
        currentGrade: currentGrade,
        courseName: course.name,
        courseCode: course.course_code,
        gradeTargets: gradeTargets,
        upcomingAssignments: upcomingWork,
        maxAchievableGrade: maxAchievable.maxGrade
      });

    } catch (error) {
      console.error('[Grade Targets] Error calculating grade targets:', error);
      res.status(500).json({
        success: false,
        error: `Failed to calculate grade targets: ${error.message}`
      });
    }
  },

  /**
   * Get comprehensive course performance data for analysis
   */
  getCoursePerformanceData: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId } = req.params;

      console.log(`[GRADE IMPROVEMENT DEBUG] Getting performance data for course ${courseId}, user: ${uid}`);

      // Get assignments with grades and submission data
      const assignments = await firebaseService.getCourseAssignments(uid, courseId);
      console.log(`[GRADE IMPROVEMENT DEBUG] Raw assignments from Firebase:`, {
        courseId,
        assignmentCount: assignments?.length || 0,
        assignments: assignments?.map(a => ({
          id: a.id,
          name: a.name,
          is_quiz_assignment: a.is_quiz_assignment,
          submission_types: a.submission_types,
          due_at: a.due_at,
          points_possible: a.points_possible
        })) || []
      });

      // Get submissions separately and merge with assignments
      const submissions = await firebaseService.getCourseSubmissions(uid, courseId);
      console.log(`[GRADE IMPROVEMENT DEBUG] Found ${assignments?.length || 0} assignments and ${submissions?.length || 0} submissions`);

      // Create a map of submissions by assignment_id for easy lookup
      const submissionMap = new Map();
      if (submissions && submissions.length > 0) {
        submissions.forEach(submission => {
          submissionMap.set(submission.assignment_id, submission);
        });
      }

      // Merge submission data with assignments
      if (assignments && assignments.length > 0) {
        assignments.forEach(assignment => {
          const submission = submissionMap.get(assignment.id);
          if (submission) {
            assignment.submission = submission;
            console.log(`[Grade Improvement] Merged submission data for assignment ${assignment.id}: score=${submission.score}, grade=${submission.grade}`);
          } else {
            console.log(`[Grade Improvement] No submission found for assignment ${assignment.id}`);
          }
        });
      }

      // Separate quiz assignments from regular assignments
      // In Canvas, quizzes are stored as assignments with special properties
      const regularAssignments = [];
      const quizAssignments = [];

      if (assignments && assignments.length > 0) {
        console.log(`[GRADE IMPROVEMENT DEBUG] Processing ${assignments.length} assignments for quiz identification`);
        assignments.forEach(assignment => {
          const isQuiz = assignment.is_quiz_assignment ||
                        (assignment.submission_types && assignment.submission_types.includes('online_quiz'));

          console.log(`[GRADE IMPROVEMENT DEBUG] Assignment "${assignment.name}":`, {
            id: assignment.id,
            is_quiz_assignment: assignment.is_quiz_assignment,
            submission_types: assignment.submission_types,
            isQuiz: isQuiz,
            due_at: assignment.due_at,
            points_possible: assignment.points_possible
          });

          if (isQuiz) {
            quizAssignments.push(assignment);
            console.log(`[GRADE IMPROVEMENT DEBUG] ✓ Added "${assignment.name}" to quiz assignments`);
          } else {
            regularAssignments.push(assignment);
            console.log(`[GRADE IMPROVEMENT DEBUG] ✓ Added "${assignment.name}" to regular assignments`);
          }
        });
      } else {
        console.log(`[GRADE IMPROVEMENT DEBUG] ⚠️ No assignments found for course ${courseId}`);
      }

      console.log(`[GRADE IMPROVEMENT DEBUG] Final counts: ${regularAssignments.length} regular assignments, ${quizAssignments.length} quiz assignments`);

      const grades = null; // await firebaseService.getCourseGrades(uid, courseId);
      const materials = []; // await firebaseService.getCourseMaterials(uid, courseId);

      // Process and categorize the data
      const now = new Date();
      console.log(`[Grade Improvement] Current date: ${now.toISOString()}`);
      const pastAssignments = [];
      const upcomingAssignments = [];
      const pastQuizzes = [];
      const upcomingQuizzes = [];

      // Process regular assignments
      if (regularAssignments && regularAssignments.length > 0) {
        console.log(`[Grade Improvement] Processing ${regularAssignments.length} regular assignments`);
        regularAssignments.forEach(assignment => {
          const dueDate = assignment.due_at ? new Date(assignment.due_at) : null;
          console.log(`[Grade Improvement] Assignment "${assignment.name}": due_at=${assignment.due_at}, parsed_date=${dueDate?.toISOString()}, is_past=${dueDate && dueDate < now}`);
          console.log(`[Grade Improvement] Assignment submission data:`, JSON.stringify(assignment.submission, null, 2));

          const assignmentData = {
            id: assignment.id,
            name: assignment.name,
            dueDate: assignment.due_at,
            pointsPossible: assignment.points_possible,
            submissionTypes: assignment.submission_types,
            // Extract grade information from submission data
            score: assignment.submission?.score || null,
            grade: assignment.submission?.grade || null,
            submittedAt: assignment.submission?.submitted_at || null,
            late: assignment.submission?.late || false,
            missing: assignment.submission?.missing || false,
            graded: assignment.submission?.workflow_state === 'graded',
            percentage: assignment.submission?.score && assignment.points_possible ?
              (assignment.submission.score / assignment.points_possible * 100).toFixed(1) : null
          };

          console.log(`[Grade Improvement] Processed assignment data:`, JSON.stringify(assignmentData, null, 2));

          if (dueDate && dueDate < now) {
            console.log(`[Grade Improvement] Adding "${assignment.name}" to past assignments`);
            pastAssignments.push(assignmentData);
          } else if (dueDate) {
            console.log(`[Grade Improvement] Adding "${assignment.name}" to upcoming assignments`);
            upcomingAssignments.push(assignmentData);
          } else {
            console.log(`[Grade Improvement] Assignment "${assignment.name}" has no due date, skipping`);
          }
        });
      }

      // Process quiz assignments
      if (quizAssignments && quizAssignments.length > 0) {
        console.log(`[GRADE IMPROVEMENT DEBUG] Processing ${quizAssignments.length} quiz assignments`);
        quizAssignments.forEach(quiz => {
          const dueDate = quiz.due_at ? new Date(quiz.due_at) : null;
          console.log(`[GRADE IMPROVEMENT DEBUG] Processing quiz "${quiz.name}":`, {
            id: quiz.id,
            due_at: quiz.due_at,
            parsed_date: dueDate?.toISOString(),
            is_past: dueDate && dueDate < now,
            points_possible: quiz.points_possible,
            submission_data: quiz.submission
          });

          const quizData = {
            id: quiz.id,
            title: quiz.name,
            dueDate: quiz.due_at,
            pointsPossible: quiz.points_possible,
            submissionTypes: quiz.submission_types,
            // Extract grade information from submission data (same as assignments)
            score: quiz.submission?.score || null,
            grade: quiz.submission?.grade || null,
            submittedAt: quiz.submission?.submitted_at || null,
            late: quiz.submission?.late || false,
            missing: quiz.submission?.missing || false,
            graded: quiz.submission?.workflow_state === 'graded',
            attempt: quiz.submission?.attempt || 0,
            percentage: quiz.submission?.score && quiz.points_possible ?
              (quiz.submission.score / quiz.points_possible * 100).toFixed(1) : null
          };

          console.log(`[GRADE IMPROVEMENT DEBUG] Processed quiz data for "${quiz.name}":`, JSON.stringify(quizData, null, 2));

          if (dueDate && dueDate < now) {
            console.log(`[GRADE IMPROVEMENT DEBUG] ✓ Adding "${quiz.name}" to past quizzes (due: ${dueDate.toISOString()})`);
            pastQuizzes.push(quizData);
          } else if (dueDate) {
            console.log(`[GRADE IMPROVEMENT DEBUG] ✓ Adding "${quiz.name}" to upcoming quizzes (due: ${dueDate.toISOString()})`);
            upcomingQuizzes.push(quizData);
          } else {
            console.log(`[GRADE IMPROVEMENT DEBUG] ⚠️ Quiz "${quiz.name}" has no due date, skipping`);
          }
        });
      } else {
        console.log(`[GRADE IMPROVEMENT DEBUG] ⚠️ No quiz assignments found for course ${courseId}`);
      }

      // Log final categorization results
      console.log(`[GRADE IMPROVEMENT DEBUG] Final categorization results for course ${courseId}:`, {
        pastAssignments: pastAssignments.length,
        upcomingAssignments: upcomingAssignments.length,
        pastQuizzes: pastQuizzes.length,
        upcomingQuizzes: upcomingQuizzes.length,
        pastQuizTitles: pastQuizzes.map(q => q.title),
        upcomingQuizTitles: upcomingQuizzes.map(q => q.title)
      });

      // Calculate performance metrics
      const totalPastAssignments = pastAssignments.length;
      const gradedAssignments = pastAssignments.filter(a => a.graded && a.score !== null);
      const lateSubmissions = pastAssignments.filter(a => a.late);
      const missingAssignments = pastAssignments.filter(a => a.missing);

      const averageAssignmentScore = gradedAssignments.length > 0 ? 
        gradedAssignments.reduce((sum, a) => sum + parseFloat(a.percentage || 0), 0) / gradedAssignments.length : null;

      const totalPastQuizzes = pastQuizzes.length;
      const gradedQuizzes = pastQuizzes.filter(q => q.score !== null);
      const averageQuizScore = gradedQuizzes.length > 0 ? 
        gradedQuizzes.reduce((sum, q) => sum + parseFloat(q.percentage || 0), 0) / gradedQuizzes.length : null;

      const performanceData = {
        courseId: courseId,
        pastAssignments,
        upcomingAssignments,
        pastQuizzes,
        upcomingQuizzes,
        overallGrades: grades,
        syllabusContent: [], // TODO: Implement when materials function is available
        metrics: {
          totalPastAssignments,
          gradedAssignments: gradedAssignments.length,
          lateSubmissions: lateSubmissions.length,
          missingAssignments: missingAssignments.length,
          averageAssignmentScore: averageAssignmentScore ? averageAssignmentScore.toFixed(1) : null,
          totalPastQuizzes,
          gradedQuizzes: gradedQuizzes.length,
          averageQuizScore: averageQuizScore ? averageQuizScore.toFixed(1) : null,
          lateSubmissionRate: totalPastAssignments > 0 ? 
            ((lateSubmissions.length / totalPastAssignments) * 100).toFixed(1) : null,
          missingAssignmentRate: totalPastAssignments > 0 ? 
            ((missingAssignments.length / totalPastAssignments) * 100).toFixed(1) : null
        }
      };

      console.log(`Retrieved performance data for course ${courseId}: ${totalPastAssignments} past assignments, ${upcomingAssignments.length} upcoming assignments, ${totalPastQuizzes} past quizzes, ${upcomingQuizzes.length} upcoming quizzes`);

      res.json({
        success: true,
        performanceData
      });
    } catch (error) {
      console.error('Error getting course performance data:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get performance data: ${error.message}`
      });
    }
  },

  /**
   * Generate AI-powered grade improvement plan
   */
  generateImprovementPlan: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { courseId, performanceData, targetGrades } = req.body;

      console.log('Generating improvement plan:', {
        uid,
        courseId,
        hasPerformanceData: !!performanceData,
        targetGrades: targetGrades || 'not specified'
      });

      if (!performanceData) {
        return res.status(400).json({
          success: false,
          error: 'Performance data is required'
        });
      }

      // Generate improvement plan using Gemini
      const improvementPlan = await gradeImprovementService.generateGradeImprovementPlan(performanceData, targetGrades);

      console.log('Generated improvement plan successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.GRADE_IMPROVEMENT,
        {
          success: true,
          duration,
          metadata: {
            courseId,
            targetGrades,
            pastAssignmentCount: performanceData.pastAssignments?.length || 0,
            upcomingAssignmentCount: performanceData.upcomingAssignments?.length || 0
          }
        }
      ).catch(err => console.error('[GradeImprovementController] Analytics tracking error:', err));

      res.json({
        success: true,
        improvementPlan
      });
    } catch (error) {
      console.error('Error generating improvement plan:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.GRADE_IMPROVEMENT,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[GradeImprovementController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: `Failed to generate improvement plan: ${error.message}`
      });
    }
  },

  /**
   * Generate specific grade roadmap
   */
  generateSpecificGradeRoadmap: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { courseId, performanceData, targetGrade } = req.body;

      console.log('Generating specific grade roadmap:', {
        uid,
        courseId,
        targetGrade,
        hasPerformanceData: !!performanceData
      });

      if (!performanceData) {
        return res.status(400).json({
          success: false,
          error: 'Performance data is required'
        });
      }

      if (!targetGrade) {
        return res.status(400).json({
          success: false,
          error: 'Target grade is required'
        });
      }

      // Generate specific grade roadmap using Gemini
      const gradeRoadmap = await gradeImprovementService.generateSpecificGradeRoadmap(performanceData, targetGrade);

      console.log('Generated specific grade roadmap successfully');

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.GRADE_IMPROVEMENT,
        {
          success: true,
          duration,
          metadata: {
            courseId,
            targetGrade,
            roadmapType: 'specific',
            pastAssignmentCount: performanceData.pastAssignments?.length || 0,
            upcomingAssignmentCount: performanceData.upcomingAssignments?.length || 0
          }
        }
      ).catch(err => console.error('[GradeImprovementController] Analytics tracking error:', err));

      res.json({
        success: true,
        improvementPlan: gradeRoadmap
      });

    } catch (error) {
      console.error('Error generating specific grade roadmap:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.GRADE_IMPROVEMENT,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[GradeImprovementController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to generate specific grade roadmap'
      });
    }
  },

  /**
   * Debug endpoint to inspect course data for troubleshooting
   */
  debugCourseData: async (req, res) => {
    try {
      const { courseId } = req.params;
      const { uid } = req.user;

      console.log(`[DEBUG ENDPOINT] Inspecting course data for course ${courseId}, user: ${uid}`);

      // Get all data sources
      const [assignments, submissions, course] = await Promise.all([
        firebaseService.getCourseAssignments(uid, courseId),
        firebaseService.getCourseSubmissions(uid, courseId),
        firebaseService.getCourse(uid, courseId)
      ]);

      // Analyze assignments for quiz identification
      const assignmentAnalysis = assignments?.map(assignment => ({
        id: assignment.id,
        name: assignment.name,
        is_quiz_assignment: assignment.is_quiz_assignment,
        submission_types: assignment.submission_types,
        due_at: assignment.due_at,
        points_possible: assignment.points_possible,
        isQuizByFlag: assignment.is_quiz_assignment === true,
        isQuizBySubmissionType: assignment.submission_types?.includes('online_quiz'),
        isQuizOverall: assignment.is_quiz_assignment || (assignment.submission_types && assignment.submission_types.includes('online_quiz')),
        hasSubmission: !!assignment.submission,
        submissionData: assignment.submission ? {
          score: assignment.submission.score,
          grade: assignment.submission.grade,
          submitted_at: assignment.submission.submitted_at,
          workflow_state: assignment.submission.workflow_state,
          late: assignment.submission.late,
          missing: assignment.submission.missing
        } : null
      })) || [];

      const debugData = {
        courseId,
        uid,
        course: course ? {
          id: course.id,
          name: course.name,
          course_code: course.course_code
        } : null,
        rawDataCounts: {
          assignments: assignments?.length || 0,
          submissions: submissions?.length || 0
        },
        assignmentAnalysis,
        quizAssignments: assignmentAnalysis.filter(a => a.isQuizOverall),
        regularAssignments: assignmentAnalysis.filter(a => !a.isQuizOverall),
        summary: {
          totalAssignments: assignments?.length || 0,
          quizAssignments: assignmentAnalysis.filter(a => a.isQuizOverall).length,
          regularAssignments: assignmentAnalysis.filter(a => !a.isQuizOverall).length,
          assignmentsWithSubmissions: assignmentAnalysis.filter(a => a.hasSubmission).length
        }
      };

      console.log(`[DEBUG ENDPOINT] Course data summary:`, debugData.summary);

      res.json({
        success: true,
        debugData
      });

    } catch (error) {
      console.error('[DEBUG ENDPOINT] Error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        stack: error.stack
      });
    }
  }
};

module.exports = gradeImprovementController;
