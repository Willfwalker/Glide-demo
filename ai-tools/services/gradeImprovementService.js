const BaseGeminiService = require('./baseGeminiService');

/**
 * Grade Improvement Service
 * Handles AI-powered grade improvement analysis and planning
 */
class GradeImprovementService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Generate grade improvement plan based on performance data
   * @param {Object} performanceData - Student's performance data
   * @param {Array} targetGrades - Target grades (B, B+, A-, A, A+)
   * @returns {Promise<Object>} Improvement plan
   */
  async generateGradeImprovementPlan(performanceData, targetGrades = ['B', 'B+', 'A-', 'A', 'A+']) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating grade improvement plan with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        const prompt = this.createGradeImprovementPrompt(performanceData, targetGrades);

        console.log('Sending grade improvement request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received grade improvement response from Gemini AI');

        // Parse the response into a structured improvement plan
        const improvementPlan = this.parseGradeImprovementResponse(text, performanceData, targetGrades);

        console.log('Successfully generated grade improvement plan');
        return improvementPlan;
      } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error);
        lastError = error;

        if (attempt < maxRetries) {
          console.log(`Retrying in ${attempt * 1000}ms...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
      }
    }

    // If all retries failed, provide a fallback plan
    console.warn('All Gemini AI attempts failed, providing fallback improvement plan');
    return this.createFallbackImprovementPlan(performanceData, targetGrades);
  }

  /**
   * Generate specific grade roadmap for a single target grade
   * @param {Object} performanceData - Student's performance data
   * @param {string} targetGrade - Specific target grade (A+, A, A-, B+, B)
   * @returns {Promise<Object>} Specific grade roadmap
   */
  async generateSpecificGradeRoadmap(performanceData, targetGrade) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating specific grade roadmap for ${targetGrade}... (attempt ${attempt}/${maxRetries})`);

        const prompt = this.createSpecificGradeRoadmapPrompt(performanceData, targetGrade);

        console.log('Sending specific grade roadmap request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received specific grade roadmap response from Gemini AI');

        // Parse the response into a structured roadmap
        const gradeRoadmap = this.parseGradeRoadmapResponse(text, performanceData, targetGrade);

        return gradeRoadmap;

      } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error);
        lastError = error;

        if (attempt < maxRetries) {
          console.log(`Retrying in ${attempt * 1000}ms...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
      }
    }

    // If all retries failed, provide a fallback roadmap
    console.warn('All Gemini AI attempts failed, providing fallback grade roadmap');
    return this.createFallbackGradeRoadmap(performanceData, targetGrade);
  }

  /**
   * Create prompt for grade improvement analysis
   * @param {Object} performanceData - Student's performance data
   * @param {Array} targetGrades - Target grades
   * @returns {string} Formatted prompt
   */
  createGradeImprovementPrompt(performanceData, targetGrades) {
    const { pastAssignments, upcomingAssignments, pastQuizzes, upcomingQuizzes, metrics, overallGrades } = performanceData;

    return `
You are an expert academic advisor and performance analyst. Analyze the following student performance data and create a comprehensive improvement plan to help them achieve their target grades.

STUDENT PERFORMANCE DATA:
=========================

PAST ASSIGNMENTS (${pastAssignments.length} total):
${pastAssignments.map(a => `
- ${a.name}: ${a.score || 'Not graded'}/${a.pointsPossible} points (${a.percentage || 'N/A'}%)
  Due: ${a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'No due date'}
  Status: ${a.late ? 'LATE' : a.missing ? 'MISSING' : a.graded ? 'Graded' : 'Submitted'}
`).join('')}

UPCOMING ASSIGNMENTS (${upcomingAssignments.length} total):
${upcomingAssignments.map(a => `
- ${a.name}: ${a.pointsPossible} points possible
  Due: ${a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'No due date'}
  Submission Types: ${Array.isArray(a.submissionTypes) ? a.submissionTypes.join(', ') : a.submissionTypes || 'Not specified'}
`).join('')}

PAST QUIZZES/TESTS (${pastQuizzes.length} total):
${pastQuizzes.map(q => `
- ${q.title}: ${q.score || 'Not taken'}/${q.pointsPossible} points (${q.percentage || 'N/A'}%)
  Due: ${q.dueDate ? new Date(q.dueDate).toLocaleDateString() : 'No due date'}
  Attempts: ${q.attempt || 0}/${q.allowedAttempts || 'Unlimited'}
`).join('')}

UPCOMING QUIZZES/TESTS (${upcomingQuizzes.length} total):
${upcomingQuizzes.map(q => `
- ${q.title}: ${q.pointsPossible} points possible
  Due: ${q.dueDate ? new Date(q.dueDate).toLocaleDateString() : 'No due date'}
  Time Limit: ${q.timeLimit ? `${q.timeLimit} minutes` : 'No limit'}
  Attempts Allowed: ${q.allowedAttempts || 'Unlimited'}
`).join('')}

PERFORMANCE METRICS:
- Average Assignment Score: ${metrics.averageAssignmentScore || 'N/A'}%
- Average Quiz Score: ${metrics.averageQuizScore || 'N/A'}%
- Late Submission Rate: ${metrics.lateSubmissionRate || 'N/A'}%
- Missing Assignment Rate: ${metrics.missingAssignmentRate || 'N/A'}%
- Total Graded Assignments: ${metrics.gradedAssignments}/${metrics.totalPastAssignments}
- Total Graded Quizzes: ${metrics.gradedQuizzes}/${metrics.totalPastQuizzes}

OVERALL COURSE GRADES:
${overallGrades ? `
- Current Score: ${overallGrades.current_score || 'N/A'}%
- Final Score: ${overallGrades.final_score || 'N/A'}%
- Current Grade: ${overallGrades.current_grade || 'N/A'}
- Final Grade: ${overallGrades.final_grade || 'N/A'}
` : 'No overall grade data available'}

TARGET GRADES: ${targetGrades.join(', ')}

ANALYSIS REQUIREMENTS:
======================
Please provide a comprehensive analysis and improvement plan in JSON format with the following structure:

{
  "currentPerformanceAnalysis": {
    "overallAssessment": "Brief summary of current performance",
    "strengths": ["List of identified strengths"],
    "weaknesses": ["List of areas needing improvement"],
    "patterns": {
      "lateSubmissions": "Analysis of late submission patterns",
      "performanceTrends": "Analysis of grade trends across assignment types",
      "timeManagement": "Assessment of time management issues"
    }
  },
  "targetGradeAnalysis": {
    "currentGradeEstimate": "Estimated current letter grade",
    "targetGradeOptions": [
      {
        "grade": "B",
        "requiredImprovement": "What needs to change to achieve this grade",
        "feasibility": "How realistic this target is",
        "timeframe": "Expected timeframe to achieve"
      }
      // Include analysis for each target grade
    ]
  },
  "improvementPlan": {
    "immediateActions": [
      {
        "action": "Specific action to take",
        "priority": "High/Medium/Low",
        "deadline": "When to complete this",
        "impact": "Expected impact on grade"
      }
    ],
    "studyStrategies": [
      {
        "strategy": "Course-specific study technique (NOT generic like 'active recall' or 'spaced repetition')",
        "application": "Exactly how to apply this to the specific course content and assignments",
        "schedule": "When and how often to use this strategy",
        "materials": ["Specific course materials or resources to use"],
        "expectedOutcome": "Specific, measurable improvement expected"
      }
    ],
    "timeManagement": {
      "recommendations": ["Specific time management suggestions"],
      "scheduleOptimization": "How to better organize study time",
      "deadlineStrategy": "Approach for meeting upcoming deadlines"
    },
    "upcomingOpportunities": [
      {
        "opportunity": "Specific upcoming assignment or quiz",
        "strategy": "How to maximize performance",
        "pointsImpact": "Potential points gained"
      }
    ]
  },
  "progressTracking": {
    "milestones": [
      {
        "milestone": "Specific goal to track",
        "deadline": "When to achieve this",
        "measurement": "How to measure success"
      }
    ],
    "weeklyGoals": ["Specific weekly objectives"],
    "monthlyTargets": ["Broader monthly objectives"]
  },
  "riskMitigation": {
    "identifiedRisks": ["Potential obstacles to improvement"],
    "contingencyPlans": ["Backup strategies if primary plan fails"],
    "supportResources": ["Recommended resources for additional help"]
  }
}

CRITICAL REQUIREMENTS:
1. NO GENERIC STUDY ADVICE - Avoid phrases like "active recall", "spaced repetition", "create a study schedule", "review notes regularly"
2. COURSE-SPECIFIC STRATEGIES - Base all advice on the actual assignments, course content, and submission types shown
3. ACTIONABLE SCHEDULES - Provide actual time blocks, specific dates, and concrete action items
4. ASSIGNMENT-FOCUSED - Prioritize strategies that directly relate to upcoming assignments and their point values
5. MEASURABLE OUTCOMES - Specify exactly what improvement to expect and how to measure it
6. REALISTIC TIMELINES - Consider actual due dates and time constraints

Instead of saying "Create a study schedule", provide the actual schedule.
Instead of saying "Use active recall", specify exactly what course content to recall and when.
Instead of saying "Review notes", specify which notes, when to review them, and what to look for.

Provide practical, evidence-based advice that considers the student's current performance trends and upcoming opportunities.`;
  }

  /**
   * Create prompt for specific grade roadmap generation
   * @param {Object} performanceData - Student's performance data
   * @param {string} targetGrade - Specific target grade
   * @returns {string} Formatted prompt
   */
  createSpecificGradeRoadmapPrompt(performanceData, targetGrade) {
    const { pastAssignments, upcomingAssignments, pastQuizzes, upcomingQuizzes, metrics, overallGrades } = performanceData;
    const currentDate = new Date().toLocaleDateString();

    return `
You are an expert academic advisor creating a SPECIFIC, ACTIONABLE roadmap for a student to achieve a ${targetGrade} grade. Focus on concrete steps, actual schedules, and course-specific strategies.

STUDENT PERFORMANCE DATA:
=========================

PAST ASSIGNMENTS (${pastAssignments.length} total):
${pastAssignments.map(a => `
- ${a.name}: ${a.score || 'Not graded'}/${a.pointsPossible} points (${a.percentage || 'N/A'}%)
  Due: ${a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'No due date'}
  Status: ${a.late ? 'LATE' : a.missing ? 'MISSING' : a.graded ? 'Graded' : 'Submitted'}
`).join('')}

UPCOMING ASSIGNMENTS (${upcomingAssignments.length} total) - FOCUS HERE FOR ROADMAP:
${upcomingAssignments.map(a => `
- ${a.name}: ${a.pointsPossible} points possible
  Due: ${a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'No due date'}
  Days until due: ${a.dueDate ? Math.ceil((new Date(a.dueDate) - new Date()) / (1000 * 60 * 60 * 24)) : 'Unknown'}
  Submission Types: ${Array.isArray(a.submissionTypes) ? a.submissionTypes.join(', ') : a.submissionTypes || 'Not specified'}
`).join('')}

UPCOMING QUIZZES/TESTS (${upcomingQuizzes.length} total):
${upcomingQuizzes.map(q => `
- ${q.title}: ${q.pointsPossible} points possible
  Due: ${q.dueDate ? new Date(q.dueDate).toLocaleDateString() : 'No due date'}
  Days until due: ${q.dueDate ? Math.ceil((new Date(q.dueDate) - new Date()) / (1000 * 60 * 60 * 24)) : 'Unknown'}
  Time Limit: ${q.timeLimit ? `${q.timeLimit} minutes` : 'No limit'}
  Attempts Allowed: ${q.allowedAttempts || 'Unlimited'}
`).join('')}

CURRENT PERFORMANCE METRICS:
- Average Assignment Score: ${metrics.averageAssignmentScore || 'N/A'}%
- Average Quiz Score: ${metrics.averageQuizScore || 'N/A'}%
- Late Submission Rate: ${metrics.lateSubmissionRate || 'N/A'}%
- Missing Assignment Rate: ${metrics.missingAssignmentRate || 'N/A'}%

OVERALL COURSE GRADES:
${overallGrades ? `
- Current Score: ${overallGrades.current_score || 'N/A'}%
- Current Grade: ${overallGrades.current_grade || 'N/A'}
` : 'No overall grade data available'}

TARGET GRADE: ${targetGrade}
TODAY'S DATE: ${currentDate}

ROADMAP REQUIREMENTS:
====================
Create a comprehensive, actionable roadmap in JSON format. DO NOT provide generic study advice. Instead, provide:

1. SPECIFIC schedules with actual dates and times
2. CONCRETE action items tied to actual upcoming assignments
3. COURSE-SPECIFIC strategies based on the assignment types and content
4. DETAILED weekly and daily plans
5. MEASURABLE milestones with specific deadlines

JSON Structure Required:
{
  "currentPerformanceAnalysis": {
    "overallAssessment": "Brief assessment of current standing toward ${targetGrade}",
    "strengths": ["Specific strengths to leverage"],
    "weaknesses": ["Specific areas that must improve to reach ${targetGrade}"],
    "gapAnalysis": "What specifically needs to change to reach ${targetGrade}"
  },
  "actionableRoadmap": {
    "immediateActions": [
      {
        "action": "Specific action tied to an upcoming assignment",
        "assignment": "Name of specific assignment this relates to",
        "deadline": "Specific date (YYYY-MM-DD)",
        "timeRequired": "Estimated hours needed",
        "priority": "High/Medium/Low",
        "pointsImpact": "How many points this could gain",
        "specificSteps": ["Step 1", "Step 2", "Step 3"]
      }
    ],
    "weeklySchedule": {
      "week1": {
        "focus": "Primary focus for this week",
        "dailyTasks": {
          "monday": ["Specific task 1", "Specific task 2"],
          "tuesday": ["Specific task 1", "Specific task 2"],
          "wednesday": ["Specific task 1", "Specific task 2"],
          "thursday": ["Specific task 1", "Specific task 2"],
          "friday": ["Specific task 1", "Specific task 2"],
          "saturday": ["Specific task 1", "Specific task 2"],
          "sunday": ["Specific task 1", "Specific task 2"]
        },
        "weeklyGoal": "Specific measurable goal for the week"
      },
      "week2": {
        "focus": "Primary focus for this week",
        "dailyTasks": {
          "monday": ["Specific task 1", "Specific task 2"],
          "tuesday": ["Specific task 1", "Specific task 2"],
          "wednesday": ["Specific task 1", "Specific task 2"],
          "thursday": ["Specific task 1", "Specific task 2"],
          "friday": ["Specific task 1", "Specific task 2"],
          "saturday": ["Specific task 1", "Specific task 2"],
          "sunday": ["Specific task 1", "Specific task 2"]
        },
        "weeklyGoal": "Specific measurable goal for the week"
      }
    },
    "assignmentStrategy": [
      {
        "assignmentName": "Specific upcoming assignment name",
        "pointsAvailable": "Points possible",
        "strategy": "Detailed strategy for this specific assignment",
        "timeline": "When to start, work on, and complete",
        "resources": ["Specific resources to use"],
        "successCriteria": "How to know you've done well"
      }
    ]
  },
  "studyStrategies": [
    {
      "strategy": "Course-specific study technique (NOT generic)",
      "application": "Exactly how to apply this to the course content",
      "schedule": "When and how often to use this strategy",
      "materials": ["Specific materials or resources needed"],
      "expectedOutcome": "Specific improvement expected"
    }
  ],
  "progressTracking": {
    "milestones": [
      {
        "milestone": "Specific, measurable milestone",
        "deadline": "Exact date (YYYY-MM-DD)",
        "measurement": "How to measure success",
        "pointsImpact": "Points this milestone represents"
      }
    ],
    "checkpoints": [
      {
        "date": "YYYY-MM-DD",
        "task": "What to evaluate",
        "criteria": "Success criteria"
      }
    ]
  }
}

CRITICAL REQUIREMENTS:
- NO generic advice like "create a study schedule" - CREATE the actual schedule
- NO vague suggestions like "review notes" - specify WHICH notes, WHEN, and HOW
- Focus heavily on upcoming assignments with high point values
- Provide actual dates, times, and specific action items
- Make strategies specific to the course content and assignment types shown
- Ensure the roadmap is realistic and achievable within the timeframes shown`;
  }

  /**
   * Parse grade improvement response from Gemini
   * @param {string} text - Raw response text
   * @param {Object} performanceData - Original performance data
   * @param {Array} targetGrades - Target grades
   * @returns {Object} Parsed improvement plan
   */
  parseGradeImprovementResponse(text, performanceData, targetGrades) {
    try {
      // Clean up the response to extract JSON
      let jsonText = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

      // Find the JSON content
      const jsonStart = jsonText.indexOf('{');
      const jsonEnd = jsonText.lastIndexOf('}');

      if (jsonStart !== -1 && jsonEnd !== -1) {
        jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
      }

      const parsedResponse = JSON.parse(jsonText);

      // Structure the improvement plan response
      const improvementPlan = {
        id: `improvement_plan_${Date.now()}`,
        courseId: performanceData.courseId,
        currentPerformanceAnalysis: parsedResponse.currentPerformanceAnalysis || {},
        targetGradeAnalysis: parsedResponse.targetGradeAnalysis || {},
        improvementPlan: parsedResponse.improvementPlan || {},
        progressTracking: parsedResponse.progressTracking || {},
        riskMitigation: parsedResponse.riskMitigation || {},
        performanceMetrics: performanceData.metrics,
        generatedAt: new Date().toISOString(),
        source: 'ai_generated'
      };

      return improvementPlan;
    } catch (error) {
      console.error('Error parsing grade improvement response:', error);
      console.log('Raw response text:', text);

      // Return fallback plan if parsing fails
      return this.createFallbackImprovementPlan(performanceData, targetGrades);
    }
  }

  /**
   * Parse grade roadmap response from Gemini
   * @param {string} text - Raw response text
   * @param {Object} performanceData - Original performance data
   * @param {string} targetGrade - Target grade
   * @returns {Object} Parsed grade roadmap
   */
  parseGradeRoadmapResponse(text, performanceData, targetGrade) {
    try {
      // Clean up the response to extract JSON
      let jsonText = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

      // Find the JSON content
      const jsonStart = jsonText.indexOf('{');
      const jsonEnd = jsonText.lastIndexOf('}');

      if (jsonStart !== -1 && jsonEnd !== -1) {
        jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
      }

      const parsedResponse = JSON.parse(jsonText);

      // Structure the grade roadmap response
      const gradeRoadmap = {
        id: `grade_roadmap_${targetGrade}_${Date.now()}`,
        courseId: performanceData.courseId,
        targetGrade: targetGrade,
        currentPerformanceAnalysis: parsedResponse.currentPerformanceAnalysis || {},
        actionableRoadmap: parsedResponse.actionableRoadmap || {},
        studyStrategies: parsedResponse.studyStrategies || [],
        progressTracking: parsedResponse.progressTracking || {},
        // Map to existing structure for compatibility
        improvementPlan: {
          immediateActions: parsedResponse.actionableRoadmap?.immediateActions || [],
          studyStrategies: parsedResponse.studyStrategies || [],
          weeklySchedule: parsedResponse.actionableRoadmap?.weeklySchedule || {},
          assignmentStrategy: parsedResponse.actionableRoadmap?.assignmentStrategy || []
        },
        performanceMetrics: performanceData.metrics,
        generatedAt: new Date().toISOString(),
        source: 'ai_generated_roadmap'
      };

      return gradeRoadmap;
    } catch (error) {
      console.error('Error parsing grade roadmap response:', error);
      console.log('Raw response text:', text);

      // Return fallback roadmap if parsing fails
      return this.createFallbackGradeRoadmap(performanceData, targetGrade);
    }
  }

  /**
   * Create fallback improvement plan when AI analysis fails
   * @param {Object} performanceData - Student's performance data
   * @param {Array} targetGrades - Target grades
   * @returns {Object} Fallback improvement plan
   */
  createFallbackImprovementPlan(performanceData, targetGrades) {
    const { metrics } = performanceData;

    return {
      id: `improvement_plan_fallback_${Date.now()}`,
      courseId: performanceData.courseId,
      currentPerformanceAnalysis: {
        overallAssessment: "Based on your current performance data, there are opportunities for improvement.",
        strengths: [
          metrics.gradedAssignments > 0 ? "You have completed assignments" : "You are enrolled in the course",
          "You have access to upcoming opportunities"
        ],
        weaknesses: [
          metrics.lateSubmissionRate > 20 ? "High rate of late submissions" : null,
          metrics.missingAssignmentRate > 10 ? "Some missing assignments" : null,
          metrics.averageAssignmentScore < 80 ? "Assignment scores could be improved" : null
        ].filter(Boolean),
        patterns: {
          lateSubmissions: metrics.lateSubmissionRate > 20 ? "Pattern of late submissions detected" : "Submission timing appears manageable",
          performanceTrends: "Performance analysis requires AI service",
          timeManagement: "Time management assessment needs detailed analysis"
        }
      },
      targetGradeAnalysis: {
        currentGradeEstimate: "Requires detailed analysis",
        targetGradeOptions: targetGrades.map(grade => ({
          grade,
          requiredImprovement: "Specific strategies require AI analysis",
          feasibility: "Assessment pending detailed analysis",
          timeframe: "Timeline depends on current performance"
        }))
      },
      improvementPlan: {
        immediateActions: [
          {
            action: "Complete all upcoming assignments on time",
            priority: "High",
            deadline: "Ongoing",
            impact: "Prevents further grade reduction"
          },
          {
            action: "Review and improve study habits",
            priority: "High",
            deadline: "This week",
            impact: "Better preparation for future assessments"
          }
        ],
        studyStrategies: performanceData.upcomingAssignments.slice(0, 2).map(assignment => ({
          strategy: `Focused preparation for ${assignment.name}`,
          application: `Dedicate specific time blocks to complete ${assignment.name} requirements, focusing on ${Array.isArray(assignment.submissionTypes) ? assignment.submissionTypes.join(' and ') : assignment.submissionTypes || 'the assignment requirements'}`,
          schedule: `Work on this assignment ${assignment.dueDate ? Math.ceil((new Date(assignment.dueDate) - new Date()) / (1000 * 60 * 60 * 24)) > 7 ? 'over multiple sessions' : 'intensively this week' : 'as soon as possible'}`,
          materials: ["Course syllabus", "Assignment rubric", "Related course materials"],
          expectedOutcome: `Complete ${assignment.name} with high quality to earn maximum points (${assignment.pointsPossible} points possible)`
        })),
        timeManagement: {
          recommendations: performanceData.upcomingAssignments.slice(0, 3).map(assignment =>
            `Start ${assignment.name} by ${assignment.dueDate ? new Date(new Date(assignment.dueDate).getTime() - 3 * 24 * 60 * 60 * 1000).toLocaleDateString() : 'this week'} to allow adequate completion time`
          ),
          scheduleOptimization: `Dedicate ${performanceData.upcomingAssignments.length > 3 ? '2-3 hours daily' : '1-2 hours daily'} to coursework, focusing on assignments due soonest`,
          deadlineStrategy: `Complete assignments in order of due date: ${performanceData.upcomingAssignments.slice(0, 3).map(a => a.name).join(', then ')}`
        },
        upcomingOpportunities: performanceData.upcomingAssignments.slice(0, 3).map(assignment => ({
          opportunity: assignment.name,
          strategy: "Prepare thoroughly and submit on time",
          pointsImpact: `${assignment.pointsPossible} points available`
        }))
      },
      progressTracking: {
        milestones: [
          {
            milestone: "Complete next assignment on time",
            deadline: "Next assignment due date",
            measurement: "Assignment submitted before deadline"
          }
        ],
        weeklyGoals: ["Complete all assigned work", "Review course materials daily"],
        monthlyTargets: ["Improve overall grade", "Establish consistent study routine"]
      },
      riskMitigation: {
        identifiedRisks: ["Continued late submissions", "Missing assignments", "Inadequate study time"],
        contingencyPlans: ["Seek help from instructor or tutoring services", "Adjust study schedule if needed"],
        supportResources: ["Office hours", "Study groups", "Academic support services"]
      },
      performanceMetrics: metrics,
      generatedAt: new Date().toISOString(),
      source: 'ai_fallback'
    };
  }

  /**
   * Create fallback grade roadmap when AI analysis fails
   * @param {Object} performanceData - Student's performance data
   * @param {string} targetGrade - Target grade
   * @returns {Object} Fallback grade roadmap
   */
  createFallbackGradeRoadmap(performanceData, targetGrade) {
    const { metrics, upcomingAssignments, upcomingQuizzes } = performanceData;
    const currentDate = new Date();
    const nextWeek = new Date(currentDate.getTime() + 7 * 24 * 60 * 60 * 1000);

    return {
      id: `grade_roadmap_fallback_${targetGrade}_${Date.now()}`,
      courseId: performanceData.courseId,
      targetGrade: targetGrade,
      currentPerformanceAnalysis: {
        overallAssessment: `Based on your current performance, achieving a ${targetGrade} grade will require focused effort on upcoming assignments.`,
        strengths: [
          metrics.gradedAssignments > 0 ? "You have completed assignments" : "You are enrolled in the course",
          "You have upcoming opportunities to improve your grade"
        ],
        weaknesses: [
          metrics.lateSubmissionRate > 20 ? "High rate of late submissions needs improvement" : null,
          metrics.missingAssignmentRate > 10 ? "Some missing assignments impact your grade" : null,
          metrics.averageAssignmentScore < 80 ? "Assignment scores need improvement" : null
        ].filter(Boolean),
        gapAnalysis: `To reach a ${targetGrade} grade, focus on completing all upcoming assignments with high quality and on time.`
      },
      actionableRoadmap: {
        immediateActions: upcomingAssignments.slice(0, 3).map((assignment, index) => ({
          action: `Complete ${assignment.name} with high quality`,
          assignment: assignment.name,
          deadline: assignment.dueDate || 'Check course schedule',
          timeRequired: "2-4 hours",
          priority: index === 0 ? "High" : "Medium",
          pointsImpact: `${assignment.pointsPossible} points`,
          specificSteps: [
            "Review assignment requirements carefully",
            "Create an outline or plan",
            "Complete the work with attention to detail",
            "Review before submitting"
          ]
        })),
        weeklySchedule: {
          week1: {
            focus: `Prepare for upcoming assignments to achieve ${targetGrade}`,
            dailyTasks: {
              monday: ["Review upcoming assignments", "Create study schedule"],
              tuesday: ["Work on highest priority assignment", "Review course materials"],
              wednesday: ["Continue assignment work", "Attend office hours if needed"],
              thursday: ["Complete assignment drafts", "Review and revise work"],
              friday: ["Submit completed assignments", "Prepare for next week"],
              saturday: ["Review course materials", "Catch up on any missed work"],
              sunday: ["Plan for upcoming week", "Rest and prepare"]
            },
            weeklyGoal: "Complete all assignments on time with quality work"
          }
        },
        assignmentStrategy: upcomingAssignments.slice(0, 2).map(assignment => ({
          assignmentName: assignment.name,
          pointsAvailable: `${assignment.pointsPossible} points`,
          strategy: "Focus on meeting all requirements and submitting high-quality work on time",
          timeline: "Start early, work consistently, submit before deadline",
          resources: ["Course materials", "Office hours", "Study groups"],
          successCriteria: "Complete all requirements and submit on time"
        }))
      },
      studyStrategies: [
        {
          strategy: "Consistent daily study sessions",
          application: "Set aside dedicated time each day for course work",
          schedule: "Daily 1-2 hour focused study sessions",
          materials: ["Course textbook", "Lecture notes", "Assignment materials"],
          expectedOutcome: "Improved understanding and better assignment quality"
        }
      ],
      progressTracking: {
        milestones: [
          {
            milestone: "Complete next assignment with high quality",
            deadline: upcomingAssignments[0]?.dueDate || nextWeek.toISOString().split('T')[0],
            measurement: "Assignment submitted on time with all requirements met",
            pointsImpact: `${upcomingAssignments[0]?.pointsPossible || 'TBD'} points`
          }
        ],
        checkpoints: [
          {
            date: nextWeek.toISOString().split('T')[0],
            task: "Review progress on assignments and study plan",
            criteria: "All planned tasks completed, assignments on track"
          }
        ]
      },
      improvementPlan: {
        immediateActions: upcomingAssignments.slice(0, 3).map((assignment, index) => ({
          action: `Complete ${assignment.name} with high quality`,
          priority: index === 0 ? "High" : "Medium",
          deadline: assignment.dueDate || 'Check course schedule',
          impact: `${assignment.pointsPossible} points toward ${targetGrade} grade`
        })),
        studyStrategies: [
          {
            strategy: "Consistent daily study sessions",
            application: "Set aside dedicated time each day for course work",
            expectedOutcome: "Improved understanding and better assignment quality"
          }
        ]
      },
      performanceMetrics: metrics,
      generatedAt: new Date().toISOString(),
      source: 'ai_fallback_roadmap'
    };
  }
}

module.exports = new GradeImprovementService();
