const BaseGeminiService = require('./baseGeminiService');
const { findSubmittedAssignments, findUnsubmittedAssignments, shouldCountAsSubmitted } = require('../utils/assignmentUtils');

/**
 * Academic Analytics Service
 * Handles AI-powered academic performance analytics and insights
 */
class AcademicAnalyticsService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Generate comprehensive academic analytics from performance data
   * @param {Object} performanceData - Student performance data
   * @returns {Promise<Object>} Analytics results
   */
  async generateAcademicAnalytics(performanceData) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating academic analytics with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        const prompt = this.createAcademicAnalyticsPrompt(performanceData);

        console.log('Sending academic analytics request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();

        console.log('Received academic analytics response from Gemini AI');

        // Clean up the response to extract JSON
        text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

        // Find the JSON content
        let jsonText = text;
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}');

        if (jsonStart !== -1 && jsonEnd !== -1) {
          jsonText = text.substring(jsonStart, jsonEnd + 1);
        }

        try {
          const analytics = JSON.parse(jsonText);

          // Validate the analytics structure
          if (!analytics.performanceScores || !Array.isArray(analytics.performanceScores)) {
            throw new Error('Invalid analytics structure: missing performanceScores');
          }

          // Add metadata
          analytics.lastUpdated = new Date().toISOString();
          analytics.dataRange = performanceData.dataRange;
          analytics.coursesAnalyzed = performanceData.courses?.length || 0;

          console.log('Academic analytics generated successfully');
          return analytics;
        } catch (parseError) {
          console.warn(`JSON parsing failed on attempt ${attempt}:`, parseError.message);
          lastError = parseError;

          if (attempt < maxRetries) {
            console.log('Retrying with different prompt approach...');
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            continue;
          }
        }
      } catch (error) {
        console.error(`Gemini AI request failed on attempt ${attempt}:`, error);
        lastError = error;

        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
          continue;
        }
      }
    }

    // If all retries failed, provide a fallback analytics
    console.warn('All Gemini AI attempts failed, providing fallback analytics');
    return this.createFallbackAnalytics(performanceData);
  }

  /**
   * Create prompt for academic analytics generation
   * @param {Object} performanceData - Student performance data
   * @returns {string} Formatted prompt
   */
  createAcademicAnalyticsPrompt(performanceData) {
    const {
      assignments = [],
      submissions = [],
      grades = [],
      courseGrades = [], // New: course-level letter grades
      quizzes = [],
      quizSubmissions = [],
      studyHabits = {},
      courses = [],
      historicalData = {} // New: historical trends
    } = performanceData;

    // Calculate basic metrics for context
    const totalAssignments = assignments.length;
    const totalSubmissions = submissions.length;

    // Calculate submission timing metrics using Canvas late flags instead of timestamp comparison
    // Use enhanced submission detection that includes grade-based submissions
    const submittedAssignments = findSubmittedAssignments(assignments, submissions);

    // Use Canvas late flag from submissions instead of timestamp comparison
    const lateSubmissions = submissions.filter(s => {
      // Canvas provides a 'late' flag that accounts for all submission methods
      return s.late === true;
    }).length;

    const onTimeSubmissions = submissions.filter(s => {
      // On-time submissions are those that are not marked as late by Canvas
      return s.late === false || s.late === undefined;
    }).length;

    // Use enhanced unsubmitted detection that excludes assignments with grades
    const unsubmittedAssignmentsList = findUnsubmittedAssignments(assignments, submissions);
    const unsubmittedAssignments = unsubmittedAssignmentsList.length;

    // Calculate GPA from course-level letter grades (following dashboard pattern)
    const validCourseGrades = courseGrades.filter(cg =>
      cg.grade &&
      cg.grade !== 'N/A' &&
      cg.grade !== 'null' &&
      cg.grade !== '' &&
      !cg.grade.toLowerCase().includes('incomplete') &&
      !cg.grade.toLowerCase().includes('withdraw')
    );

    const gradeToGPA = (grade) => {
      const letterGrade = grade.toString().toUpperCase().replace(/[+-]/g, '');
      switch (letterGrade) {
        case 'A': return 4.0;
        case 'B': return 3.0;
        case 'C': return 2.0;
        case 'D': return 1.0;
        case 'F': return 0.0;
        default: return null;
      }
    };

    const gpaGrades = validCourseGrades.map(cg => gradeToGPA(cg.grade)).filter(gpa => gpa !== null);
    const currentGPA = gpaGrades.length > 0 ?
      gpaGrades.reduce((sum, gpa) => sum + gpa, 0) / gpaGrades.length : 0;

    // Also calculate average score for assignments with numeric scores
    const gradedAssignments = grades.filter(g => g.score !== null && g.score !== undefined && !isNaN(g.score));
    const averageScore = gradedAssignments.length > 0 ?
      gradedAssignments.reduce((sum, g) => sum + (g.score || 0), 0) / gradedAssignments.length : 0;

    const quizScores = quizSubmissions.filter(qs => qs.score !== null && qs.score !== undefined);
    const averageQuizScore = quizScores.length > 0 ?
      quizScores.reduce((sum, qs) => sum + (qs.score || 0), 0) / quizScores.length : 0;

    // Historical trend analysis
    const historicalTrends = historicalData.trends || {};
    const hasHistoricalData = historicalData.assignments && historicalData.assignments.length > 0;

    return `You are an expert academic performance analyst. Analyze the following student performance data and provide comprehensive analytics in JSON format.

CURRENT SEMESTER PERFORMANCE:
- Total Courses: ${courses.length}
- Current GPA: ${currentGPA.toFixed(2)} (based on ${gpaGrades.length} course letter grades)
- Total Assignments: ${totalAssignments}
- Submitted Assignments: ${submittedAssignments.length}
- On-Time Submissions: ${onTimeSubmissions} (based on Canvas late flags, not timestamps)
- Late Submissions: ${lateSubmissions} (Canvas-flagged late submissions)
- Unsubmitted (Past Due): ${unsubmittedAssignments}
- Submission Rate: ${totalAssignments > 0 ? ((submittedAssignments.length / totalAssignments) * 100).toFixed(1) : 0}%
- Average Assignment Score: ${averageScore.toFixed(1)}% (from ${gradedAssignments.length} graded assignments)
- Total Quizzes: ${quizzes.length}
- Quiz Submissions: ${quizSubmissions.length}
- Average Quiz Score: ${averageQuizScore.toFixed(1)}%
- Note-taking Frequency: ${studyHabits.noteTakingFrequency || 0} documents

HISTORICAL TRENDS (Previous Semester):
${hasHistoricalData ? `
- Historical Submission Rate: ${historicalTrends.submissionRate?.toFixed(1) || 'N/A'}%
- Historical Late Rate: ${historicalTrends.lateSubmissionRate?.toFixed(1) || 'N/A'}%
- Historical Average Grade: ${historicalTrends.averageGrade?.toFixed(1) || 'N/A'}%
- Grade Consistency: ${historicalTrends.gradeConsistency?.toFixed(1) || 'N/A'} (lower is more consistent)
- Improvement Areas: ${historicalTrends.improvementAreas?.map(area => `${area.area} (${area.priority} priority)`).join(', ') || 'None identified'}
` : '- No historical data available for trend analysis'}

DETAILED ASSIGNMENT DATA:
${assignments.slice(0, 20).map(a => `- ${a.name}: Due ${a.due_at}, Points: ${a.points_possible || 'N/A'}`).join('\n')}

DETAILED SUBMISSION DATA:
${submissions.slice(0, 20).map(s => {
  const assignment = assignments.find(a => a.id === s.assignment_id && a.course_id === s.course_id);
  if (!assignment) return `- Assignment ${s.assignment_id}: SUBMITTED (assignment not found)`;

  // Use Canvas late flag instead of timestamp comparison
  const isLate = s.late === true;
  const status = isLate ? 'LATE (Canvas-flagged)' : 'ON TIME';

  return `- "${assignment.name}": Submitted ${s.submitted_at || 'N/A'}, Status: ${status}`;
}).join('\n')}

UNSUBMITTED ASSIGNMENTS (Past Due):
${assignments.filter(a => {
  const now = new Date();
  const dueDate = new Date(a.due_at);
  const hasSubmission = submissions.some(s => s.assignment_id === a.id && s.course_id === a.course_id);
  return !hasSubmission && dueDate < now;
}).slice(0, 10).map(a => `- "${a.name}": Due ${a.due_at}, Points: ${a.points_possible || 'N/A'} - NOT SUBMITTED`).join('\n')}

DETAILED GRADE DATA (${grades.length} total grades):
${grades.length > 0 ? grades.slice(0, 25).map(g => {
  const percentage = g.points_possible > 0 ? ((g.score / g.points_possible) * 100).toFixed(1) : 'N/A';
  return `- Assignment ${g.assignment_id}: ${g.score}/${g.points_possible} (${percentage}%) - ${g.grade || 'No letter grade'} [${g.dataSource}]`;
}).join('\n') : '- No assignment grades available in Firebase data'}

COURSE-LEVEL GRADES:
${courseGrades.map(cg => `- ${cg.course_name}: ${cg.grade} (${cg.score || 'N/A'}%)`).join('\n')}

ANALYSIS INSTRUCTIONS:
1. For Deadline Management: Focus on submission rates and Canvas-flagged late submissions. Use the 'late' flag from Canvas submissions, NOT timestamp comparisons, as many assignments are submitted in person or through other methods outside Canvas. Compare current performance to historical trends if available.
2. For Assessment Performance: Analyze quiz scores and consistency patterns. Look for improvement or decline compared to historical data.
3. For Assignment Grades: Look at grade distribution and improvement trends. Use the detailed grade data from Firebase (both assignment-level and course-level grades). Compare current average to historical performance.
4. For Study Habits: Consider note-taking frequency and tool usage (weight this category lightly). Factor in consistency of study tool usage.
5. Provide realistic, actionable recommendations based on actual performance data and historical trends.
6. Set appropriate target GPA based on current performance and historical trajectory (don't be overly optimistic).
7. Use course-level letter grades for GPA calculations, not individual assignment grades.
8. If historical data shows improvement trends, acknowledge progress. If showing decline, identify specific areas needing attention.
9. When assignment grade data is limited, rely more heavily on course-level grades and submission patterns.

CRITICAL: Canvas late flags are authoritative for deadline management - they account for all submission methods including in-person, email, and other non-Canvas submissions.

Provide a comprehensive analysis in this EXACT JSON format:
{
  "overallGPA": ${currentGPA.toFixed(2)},
  "performanceScores": [
    {
      "category": "Deadline Management",
      "score": 8,
      "maxScore": 10,
      "reasoning": "Detailed explanation of deadline performance based on Canvas late flags and submission rates",
      "recommendations": ["Specific actionable recommendation 1", "Specific actionable recommendation 2"]
    },
    {
      "category": "Assessment Performance",
      "score": 7,
      "maxScore": 10,
      "reasoning": "Detailed explanation of test and quiz performance trends",
      "recommendations": ["Specific actionable recommendation 1", "Specific actionable recommendation 2"]
    },
    {
      "category": "Assignment Grades",
      "score": 6,
      "maxScore": 10,
      "reasoning": "Detailed explanation of assignment grade patterns and trends",
      "recommendations": ["Specific actionable recommendation 1", "Specific actionable recommendation 2"]
    },
    {
      "category": "Study Habits",
      "score": 5,
      "maxScore": 10,
      "reasoning": "Detailed explanation of study tool usage and note-taking patterns (lightly weighted)",
      "recommendations": ["Specific actionable recommendation 1", "Specific actionable recommendation 2"]
    }
  ],
  "improvementStrategies": [
    "Broad personalized recommendation for academic enhancement 1",
    "Broad personalized recommendation for academic enhancement 2",
    "Broad personalized recommendation for academic enhancement 3"
  ],
  "gpaRoadmap": {
    "currentGPA": 3.5,
    "targetGPA": 3.8,
    "timeframe": "2 semesters",
    "steps": [
      "Specific step-by-step action 1",
      "Specific step-by-step action 2",
      "Specific step-by-step action 3"
    ]
  },
  "gradeAccuracyAssessment": {
    "inflationLevel": "Moderate",
    "accuracyScore": 8,
    "explanation": "Detailed analysis of whether current grades accurately reflect knowledge level"
  }
}

IMPORTANT REQUIREMENTS:
1. Scores must be integers between 1-10
2. Provide specific, actionable recommendations
3. Base analysis on actual data patterns
4. Consider submission timing for deadline management
5. Analyze grade trends and consistency
6. Assess study habits lightly (lower weight than academic performance)
7. Provide realistic GPA improvement targets
8. Return ONLY valid JSON, no additional text`;
  }

  /**
   * Create fallback analytics when AI generation fails
   * @param {Object} performanceData - Student performance data
   * @returns {Object} Fallback analytics
   */
  createFallbackAnalytics(performanceData) {
    const {
      assignments = [],
      submissions = [],
      grades = [],
      courseGrades = [], // Use course-level grades
      studyHabits = {},
      historicalData = {}
    } = performanceData;

    // Calculate basic metrics using enhanced submission detection
    const submittedAssignments = findSubmittedAssignments(assignments, submissions);

    // Use Canvas late flags instead of timestamp comparison
    const lateSubmissions = submissions.filter(s => s.late === true).length;

    const submissionRate = assignments.length > 0 ? (submittedAssignments.length / assignments.length) * 100 : 100;
    const lateRate = submissions.length > 0 ? (lateSubmissions / submissions.length) * 100 : 0;

    // Calculate GPA from course-level letter grades
    const validCourseGrades = courseGrades.filter(cg =>
      cg.grade &&
      cg.grade !== 'N/A' &&
      cg.grade !== 'null' &&
      cg.grade !== '' &&
      !cg.grade.toLowerCase().includes('incomplete') &&
      !cg.grade.toLowerCase().includes('withdraw')
    );

    const gradeToGPA = (grade) => {
      const letterGrade = grade.toString().toUpperCase().replace(/[+-]/g, '');
      switch (letterGrade) {
        case 'A': return 4.0;
        case 'B': return 3.0;
        case 'C': return 2.0;
        case 'D': return 1.0;
        case 'F': return 0.0;
        default: return null;
      }
    };

    const gpaGrades = validCourseGrades.map(cg => gradeToGPA(cg.grade)).filter(gpa => gpa !== null);
    const currentGPA = gpaGrades.length > 0 ?
      gpaGrades.reduce((sum, gpa) => sum + gpa, 0) / gpaGrades.length : 3.0; // Default to 3.0 if no grades

    const gradedAssignments = grades.filter(g => g.score !== null && !isNaN(g.score));
    const averageScore = gradedAssignments.length > 0 ?
      gradedAssignments.reduce((sum, g) => sum + (g.score || 0), 0) / gradedAssignments.length : 75;

    return {
      overallGPA: currentGPA,
      performanceScores: [
        {
          category: "Deadline Management",
          score: Math.max(1, Math.min(10, Math.round((submissionRate / 12) - (lateRate / 15)))),
          maxScore: 10,
          reasoning: `Current: ${submissionRate.toFixed(1)}% submission rate, ${lateRate.toFixed(1)}% late rate. ${historicalData.trends?.submissionRate ? `Historical: ${historicalData.trends.submissionRate.toFixed(1)}% submission rate (${submissionRate > historicalData.trends.submissionRate ? 'improving' : 'declining'}).` : ''} Missing ${assignments.length - submittedAssignments.length} assignments impacts performance.`,
          recommendations: submissionRate < 80 ?
            ["Submit all assignments even if late to avoid zeros", "Set up calendar reminders for due dates", "Create a weekly assignment review schedule"] :
            ["Set up calendar reminders for due dates", "Start assignments earlier to avoid last-minute rushes"]
        },
        {
          category: "Assessment Performance",
          score: Math.max(1, Math.min(10, Math.round(averageScore / 10))),
          maxScore: 10,
          reasoning: `Based on average score of ${averageScore.toFixed(1)}% from available grades.`,
          recommendations: ["Review study methods for better retention", "Seek help during office hours for challenging topics"]
        },
        {
          category: "Assignment Grades",
          score: Math.max(1, Math.min(10, Math.round(averageScore / 10))),
          maxScore: 10,
          reasoning: `Current average: ${averageScore.toFixed(1)}% from ${gradedAssignments.length} graded assignments. ${historicalData.trends?.averageGrade ? `Historical average: ${historicalData.trends.averageGrade.toFixed(1)}% (${averageScore > historicalData.trends.averageGrade ? 'improving' : 'declining'}).` : ''} ${grades.length === 0 ? 'Limited assignment grade data available - analysis based on course-level grades and submissions.' : ''}`,
          recommendations: averageScore < 75 ?
            ["Review study methods and seek additional help", "Focus on understanding assignment requirements", "Start assignments earlier for better quality"] :
            ["Maintain current study habits", "Focus on consistency across all assignments"]
        },
        {
          category: "Study Habits",
          score: Math.max(1, Math.min(10, Math.min(8, (studyHabits.noteTakingFrequency || 0) / 5))),
          maxScore: 10,
          reasoning: `Based on note-taking frequency and study tool usage patterns.`,
          recommendations: ["Increase regular note-taking during lectures", "Use active study techniques like flashcards"]
        }
      ],
      improvementStrategies: [
        "Develop a consistent study schedule with dedicated time blocks for each course",
        "Implement active learning techniques such as summarizing and self-testing",
        "Seek feedback from instructors to identify areas for improvement"
      ],
      gpaRoadmap: {
        currentGPA: currentGPA,
        targetGPA: Math.min(4.0, currentGPA + 0.3),
        timeframe: "2 semesters",
        steps: [
          "Focus on improving assignment quality and submission timing",
          "Develop better study habits and time management skills",
          "Seek academic support resources when needed"
        ]
      },
      gradeAccuracyAssessment: {
        inflationLevel: "Moderate",
        accuracyScore: 7,
        explanation: "Grades appear to reflect reasonable academic performance based on available data."
      },
      lastUpdated: new Date().toISOString(),
      dataRange: performanceData.dataRange,
      coursesAnalyzed: performanceData.courses?.length || 0
    };
  }
}

module.exports = new AcademicAnalyticsService();
