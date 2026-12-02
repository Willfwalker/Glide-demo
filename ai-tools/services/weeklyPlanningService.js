const BaseGeminiService = require('./baseGeminiService');
const JSONParser = require('../utils/jsonParser');
const {
  getAssignmentStatusForPlanning,
  getAssignmentDueDate,
  filterPlannableAssignments,
  attachAssignmentMetadataToTasks
} = require('../utils/assignmentUtils');

/**
 * Weekly Planning Service
 * Handles AI-powered weekly study plan generation and modification
 */
class WeeklyPlanningService extends BaseGeminiService {
  constructor() {
    super();
    // Use Gemini 2.5 Pro for higher-quality planning output
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-2.5-pro',
      generationConfig: {
        temperature: 0.1, // Very low temperature for consistent, logical planning
        topP: 0.9,
        topK: 40,
      }
    });
  }

  /**
   * Generate a weekly study plan from assignments using Gemini AI
   * @param {Array} assignments - Array of assignment objects
   * @param {Array} customPrompts - Optional custom prompts for personalized planning
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Generated weekly plan
   */
  async generateWeeklyPlan(assignments, customPrompts = [], progressCallback = null, options = {}) {
    try {
      // Add input validation
      if (!Array.isArray(assignments)) {
        throw new Error('Assignments must be an array');
      }

      // Extract start/end day options (default to full week)
      const { startDay = 'Sunday', endDay = 'Saturday' } = options;

      if (assignments.length === 0) {
        return {
          success: false,
          message: "No assignments provided",
          plan: null
        };
      }

      console.log(`Generating weekly plan from ${assignments.length} assignments`);
      if (customPrompts.length > 0) {
        console.log(`Using ${customPrompts.length} custom prompts for personalization`);
      }

      // Progress update: Starting analysis
      if (progressCallback) {
        progressCallback({ step: 'analyzing', message: 'Analyzing your assignments...', progress: 10 });
      }

      const relevantAssignments = filterPlannableAssignments(assignments, {
        lookbackDays: 14,
        lookaheadDays: 21
      });

      if (relevantAssignments.length === 0) {
        return {
          success: false,
          message: "No assignments found (including missing/overdue assignments).",
          plan: null
        };
      }

      console.log(`Found ${relevantAssignments.length} relevant assignments (including missing/overdue)`);
      const now = new Date();
      const overdueCount = relevantAssignments.filter(a => {
        const dueDate = getAssignmentDueDate(a);
        return dueDate && dueDate < now;
      }).length;
      if (overdueCount > 0) {
        console.log(`⚠️  ${overdueCount} assignments are overdue or missing - prioritizing these!`);
      }

      // Progress update: Creating plan
      if (progressCallback) {
        progressCallback({ step: 'planning', message: 'Creating your personalized study plan...', progress: 30 });
      }

      // Create the prompt for weekly planning (without complex workload analysis)
      const prompt = this.createWeeklyPlanPrompt(relevantAssignments, customPrompts, startDay, endDay);

      console.log('Sending weekly plan request to Gemini AI...');
      console.log(`Gemini API Key available: ${!!process.env.GEMINI_API_KEY}`);
      console.log(`Prompt length: ${prompt.length} characters`);

      // Progress update: AI processing
      if (progressCallback) {
        progressCallback({ step: 'ai_processing', message: 'AI is analyzing your schedule...', progress: 60 });
      }

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      console.log('Received weekly plan response from Gemini AI');
      console.log(`Response length: ${text.length} characters`);

      // Progress update: Finalizing
      if (progressCallback) {
        progressCallback({ step: 'finalizing', message: 'Finalizing your weekly plan...', progress: 90 });
      }

      // Parse the response into a structured plan
      const weeklyPlan = this.parseWeeklyPlanResponse(text, relevantAssignments);

      // Simplified validation - just remove duplicates and fix obvious errors
      const validatedPlan = this.validateAndFixPlan(weeklyPlan);

      console.log(`Successfully generated weekly plan with ${validatedPlan.tasks?.length || 0} tasks`);
      return {
        success: true,
        plan: validatedPlan,
        assignmentsAnalyzed: relevantAssignments.length
      };
    } catch (error) {
      console.error('Error generating weekly plan with Gemini:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack,
        geminiApiKeyAvailable: !!process.env.GEMINI_API_KEY
      });
      throw new Error(`Failed to generate weekly plan: ${error.message}`);
    }
  }

  /**
   * Modify an existing weekly plan based on user feedback
   * @param {Array} assignments - Array of assignment objects
   * @param {string} feedback - User feedback for modifications
   * @param {Object} currentPlan - Current weekly plan to modify
   * @returns {Promise<Object>} Modified weekly plan
   */
  async modifyWeeklyPlan(assignments, feedback, currentPlan) {
    try {
      console.log(`Modifying weekly plan with feedback: ${feedback}`);

      // Filter and prepare assignments - include missing/overdue AND upcoming assignments
      const now = new Date();

      const relevantAssignments = filterPlannableAssignments(assignments, {
        lookbackDays: 14,
        lookaheadDays: 21
      }).sort((a, b) => {
        const aDate = getAssignmentDueDate(a);
        const bDate = getAssignmentDueDate(b);
        const aIsOverdue = aDate && aDate < now;
        const bIsOverdue = bDate && bDate < now;

        if (aIsOverdue && !bIsOverdue) return -1;
        if (!aIsOverdue && bIsOverdue) return 1;
        if (!aDate || !bDate) return 0;
        return aDate - bDate;
      });

      if (relevantAssignments.length === 0) {
        return {
          success: false,
          message: "No assignments found for modification (including missing/overdue assignments).",
          plan: null
        };
      }

      console.log(`Found ${relevantAssignments.length} relevant assignments for modification`);
      const overdueCount = relevantAssignments.filter(a => {
        const dueDate = getAssignmentDueDate(a);
        return dueDate && dueDate < now;
      }).length;
      if (overdueCount > 0) {
        console.log(`⚠️  ${overdueCount} assignments are overdue or missing - prioritizing these in modification!`);
      }

      // Create the prompt for plan modification
      const prompt = this.createPlanModificationPrompt(relevantAssignments, feedback, currentPlan);

      console.log('Sending plan modification request to Gemini AI...');
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('Received plan modification response from Gemini AI');

      // Parse the response
      const modifiedPlan = this.parseWeeklyPlanResponse(text, relevantAssignments);

      console.log(`Successfully modified weekly plan with ${modifiedPlan.tasks.length} tasks`);

      return {
        success: true,
        plan: modifiedPlan,
        assignmentsAnalyzed: relevantAssignments.length
      };
    } catch (error) {
      console.error('Error modifying weekly plan with Gemini:', error);
      throw new Error(`Failed to modify weekly plan: ${error.message}`);
    }
  }



  /**
   * Create improved prompt for weekly planning
   * @param {Array} assignments - Upcoming assignments
   * @param {Array} customPrompts - Custom user prompts for personalization
   * @param {string} startDay - Start day for planning window
   * @param {string} endDay - End day for planning window
   * @returns {string} Formatted prompt
   */
  createWeeklyPlanPrompt(assignments, customPrompts = [], startDay = 'Sunday', endDay = 'Saturday') {
    // Use user's timezone (America/Chicago for CST/CDT) instead of UTC
    const userTimezone = 'America/Chicago';
    const now = new Date();

    // Get current date in user's timezone in YYYY-MM-DD format
    const dateParts = now.toLocaleDateString('en-US', {
      timeZone: userTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).split('/'); // Returns [MM, DD, YYYY]
    const currentDate = `${dateParts[2]}-${dateParts[0]}-${dateParts[1]}`; // YYYY-MM-DD

    const currentDayName = now.toLocaleDateString('en-US', {
      timeZone: userTimezone,
      weekday: 'long'
    });

    // Use timezone-aware date for comparisons
    const todayInUserTZ = new Date(now.toLocaleString('en-US', { timeZone: userTimezone }));
    const dayOfWeek = todayInUserTZ.getDay(); // 0 = Sunday, 1 = Monday, etc.

    // Calculate planning window using custom start/end days
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const startDayIndex = weekdays.indexOf(startDay);
    const endDayIndex = weekdays.indexOf(endDay);

    if (startDayIndex === -1 || endDayIndex === -1) {
      throw new Error(`Invalid start or end day. Must be one of: ${weekdays.join(', ')}`);
    }

    // Build list of days from today through endDay (within this week)
    const planningDaysList = [];
    let currentIndex = dayOfWeek; // Start from today

    // Calculate how many days to plan
    let daysToEnd;
    if (endDayIndex >= currentIndex) {
      // End day is later in the same week
      daysToEnd = endDayIndex - currentIndex;
    } else {
      // End day is in next week (e.g., today is Friday, end is Tuesday)
      daysToEnd = (7 - currentIndex) + endDayIndex;
    }

    // Build the list from today through end day
    for (let i = 0; i <= daysToEnd; i++) {
      const dayIndex = (currentIndex + i) % 7;
      planningDaysList.push(weekdays[dayIndex]);
    }

    // Categorize assignments by urgency
    const overdueAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      return dueDate && dueDate < todayInUserTZ;
    });
    const thisWeekAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      if (!dueDate) return false;
      const weekFromNow = new Date(todayInUserTZ.getTime() + (7 * 24 * 60 * 60 * 1000));
      return dueDate >= todayInUserTZ && dueDate <= weekFromNow;
    });
    const upcomingAssignments = assignments.filter(a => {
      const dueDate = getAssignmentDueDate(a);
      if (!dueDate) return false;
      const weekFromNow = new Date(todayInUserTZ.getTime() + (7 * 24 * 60 * 60 * 1000));
      return dueDate > weekFromNow;
    });

    // Format assignments by priority
    const formatAssignments = (assignments, category) => {
      if (assignments.length === 0) return '';

      const formatted = assignments.map(assignment => {
        const dueDate = getAssignmentDueDate(assignment);
        if (!dueDate) return '';
        const courseName = assignment.course_name || assignment.course_code || 'Unknown Course';
        const status = getAssignmentStatusForPlanning(assignment);

        return `- ${assignment.name} (${courseName}) - Due: ${dueDate.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric'
        })} at ${dueDate.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })} (Full datetime: ${assignment.due_at})${status}`;
      }).filter(Boolean).join('\n');

      return `\n${category}:\n${formatted}\n`;
    };

    // Format custom constraints if provided
    let constraintsSection = '';
    if (customPrompts.length > 0) {
      const constraints = customPrompts.map(prompt =>
        `- ${prompt.title}: ${prompt.description}${prompt.days?.length ? ` (affects ${prompt.days.join(', ')})` : ''}`
      ).join('\n');

      constraintsSection = `\nSTUDENT CONSTRAINTS:\n${constraints}\n`;
    }



    return `You are a weekly planner. Your ONLY job is to assign each assignment to ONE specific day.

TODAY: ${currentDayName}, ${currentDate}

ASSIGNMENTS TO SCHEDULE:
${formatAssignments(overdueAssignments, 'URGENT - Overdue/Missing')}${formatAssignments(thisWeekAssignments, 'THIS WEEK - High Priority')}${formatAssignments(upcomingAssignments, 'UPCOMING - Lower Priority')}

AVAILABLE DAYS (you can ONLY use these):
${planningDaysList.map((day, i) => `  ${i + 1}. ${day} ${i === 0 ? '(TODAY)' : ''}`).join('\n')}

🚨 CRITICAL RULES:
1. Create ONE task per assignment
2. Use the EXACT assignment name from the list above
3. Pick ONE day from the available days list
4. Do NOT break assignments into subtasks (no "reading", "analysis", "outline", etc.)
5. Just schedule when to COMPLETE each assignment
6. Try not to schedule an assignment AFTER its due date - assignments MUST be completed ON or BEFORE the due date

OUTPUT FORMAT - Return JSON with this structure:
{
  "summary": "Scheduled X assignments for completion",
  "tasks": [
    {
      "title": "[EXACT ASSIGNMENT NAME from list]",
      "day": "[Day from available list]",
      "date": "YYYY-MM-DD",
      "estimatedHours": 2,
      "priority": "high",
      "type": "homework",
      "relatedAssignment": {
        "name": "[EXACT ASSIGNMENT NAME]",
        "course": "[Course name]",
        "dueDate": "[EXACT datetime from assignment list with (Full datetime: ...)]"
      }
    }
  ]
}

EXAMPLE - If assignment is "Medea" due 2025-12-26T06:59:59Z (Friday):
{
  "summary": "Scheduled 1 assignment for completion",
  "tasks": [
    {
      "title": "Medea",
      "day": "Thursday",
      "date": "2025-12-25",
      "estimatedHours": 3,
      "priority": "high",
      "type": "homework",
      "relatedAssignment": {
        "name": "Medea",
        "course": "English 1",
        "dueDate": "2025-12-26T06:59:59Z"
      }
    }
  ]
}
Note: This assignment is due Friday Dec 26, so it's scheduled for Thursday Dec 25 (BEFORE the due date).

🚨 REMEMBER: ONE task per assignment. Do NOT create subtasks. Schedule assignments ON or BEFORE their due date.`;
  }

  /**
   * Create prompt for weekly plan modification
   * @param {Array} assignments - Upcoming assignments
   * @param {string} feedback - User feedback for modifications
   * @param {Object} currentPlan - Current weekly plan
   * @returns {string} Formatted prompt
   */
  createPlanModificationPrompt(assignments, feedback, currentPlan) {
    const assignmentsList = assignments.map(assignment => {
      const dueDate = getAssignmentDueDate(assignment);
      if (!dueDate) return '';
      return `- ${assignment.name} (${assignment.course_name})
        Due: ${dueDate.toLocaleDateString()} at ${dueDate.toLocaleTimeString()}
        Points: ${assignment.points_possible || 'N/A'}
        Type: ${assignment.submission_types ? assignment.submission_types.join(', ') : 'Not specified'}`;
    }).filter(Boolean).join('\n');

    const currentTasksList = currentPlan.weeklyBreakdown ?
      Object.entries(currentPlan.weeklyBreakdown).map(([week, summary]) =>
        `${week}: ${summary}`
      ).join('\n') : 'No current breakdown available';

    return `You are an AI study planner helping a student modify their existing weekly schedule based on their feedback. Analyze the current plan and user feedback to create an improved version.

CURRENT PLAN SUMMARY:
${currentPlan.summary || 'No summary available'}

CURRENT WEEKLY BREAKDOWN:
${currentTasksList}

ASSIGNMENTS TO PLAN FOR:
${assignmentsList}

USER FEEDBACK FOR MODIFICATIONS:
"${feedback}"

MODIFICATION REQUIREMENTS:
1. Address the user's specific feedback
2. Keep the same simple task types: "homework" or "study" only
3. Maintain weekend avoidance unless urgent
4. Preserve exam scheduling on due dates

Provide a modified plan in valid JSON format:

{
  "summary": "Brief summary of changes made",
  "tasks": [
    {
      "title": "Task title",
      "day": "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday",
      "date": "YYYY-MM-DD",
      "priority": "high|medium|low",
      "type": "homework|study",
      "relatedAssignment": {
        "name": "Assignment name",
        "course": "Course name",
        "dueDate": "YYYY-MM-DDTHH:MM:SS.sssZ"
      }
    }
  ],
  "weeklyBreakdown": {
    "week1": "Week 1 focus",
    "week2": "Week 2 focus"
  },
  "modificationsApplied": "Summary of changes made"
}

Keep the modified plan simple and focused.`;
  }

  /**
   * Parse weekly plan response from Gemini
   * @param {string} response - Raw response from Gemini
   * @param {Array} assignments - Original assignments for validation
   * @returns {Object} Parsed weekly plan
   */
  parseWeeklyPlanResponse(response, assignments) {
    try {
      // Use the shared JSON parser utility
      const parsedPlan = JSONParser.parseAIResponse(response, { expectArray: false });

      // Validate the structure
      if (!parsedPlan.tasks || !Array.isArray(parsedPlan.tasks)) {
        throw new Error('Invalid plan structure: missing tasks array');
      }

      // Add metadata to each task and validate task types
      const tasks = parsedPlan.tasks.map((task, index) => {
        // Ensure only allowed task types
        let taskType = task.type || 'homework';
        if (!['homework', 'study'].includes(taskType)) {
          taskType = 'homework'; // Default to homework for invalid types
        }

        // Handle missing day/date by calculating proper values instead of defaulting to Monday
        let taskDay = task.day;
        let taskDate = task.date;

        // If AI didn't provide proper day/date, calculate them based on current date and distribution
        if (!taskDay || !taskDate) {
          const today = new Date();
          const calculatedDate = new Date(today);

          // Distribute across weekdays only (Monday-Friday)
          let daysToAdd = index % 5; // 0-4 for Mon-Fri distribution
          calculatedDate.setDate(today.getDate() + daysToAdd);

          // Ensure it's a weekday (Monday-Friday only, avoid weekends)
          while (calculatedDate.getDay() === 0 || calculatedDate.getDay() === 6) {
            calculatedDate.setDate(calculatedDate.getDate() + 1);
          }

          taskDay = calculatedDate.toLocaleDateString('en-US', { weekday: 'long' });
          taskDate = calculatedDate.toISOString().split('T')[0];
        } else if (taskDate && !taskDay) {
          // If we have date but no day, calculate day from date
          const dateObj = new Date(taskDate);
          taskDay = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
        } else if (taskDay && !taskDate) {
          // If we have day but no date, calculate date from day (use next occurrence)
          const today = new Date();
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const targetDayIndex = dayNames.indexOf(taskDay);

          if (targetDayIndex !== -1) {
            // If it's a weekend day, redirect to a weekday instead
            if (targetDayIndex === 0 || targetDayIndex === 6) { // Sunday or Saturday
              // Find next available weekday
              const calculatedDate = new Date(today);
              calculatedDate.setDate(today.getDate() + (index % 5)); // Distribute across weekdays

              // Ensure it's a weekday
              while (calculatedDate.getDay() === 0 || calculatedDate.getDay() === 6) {
                calculatedDate.setDate(calculatedDate.getDate() + 1);
              }

              taskDate = calculatedDate.toISOString().split('T')[0];
              taskDay = calculatedDate.toLocaleDateString('en-US', { weekday: 'long' });
            } else {
              // It's already a weekday, calculate the date
              const calculatedDate = new Date(today);
              const daysUntilTarget = (targetDayIndex - today.getDay() + 7) % 7;
              calculatedDate.setDate(today.getDate() + (daysUntilTarget === 0 ? 7 : daysUntilTarget));
              taskDate = calculatedDate.toISOString().split('T')[0];
            }
          }
        }

        // Final consistency check: ensure day name matches the date AND avoid weekends
        if (taskDate) {
          const dateObj = new Date(taskDate);
          const actualDayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
          const dayOfWeek = dateObj.getDay();

          // If the date falls on a weekend, move it to a weekday
          if (dayOfWeek === 0 || dayOfWeek === 6) { // Sunday or Saturday
            const adjustedDate = new Date(dateObj);

            // Move Sunday to Monday, Saturday to Friday
            if (dayOfWeek === 0) { // Sunday -> Monday
              adjustedDate.setDate(adjustedDate.getDate() + 1);
            } else { // Saturday -> Friday
              adjustedDate.setDate(adjustedDate.getDate() - 1);
            }

            taskDate = adjustedDate.toISOString().split('T')[0];
            taskDay = adjustedDate.toLocaleDateString('en-US', { weekday: 'long' });
          } else if (taskDay !== actualDayName) {
            // Fix inconsistency by using the date as the source of truth (only if it's a weekday)
            taskDay = actualDayName;
          }
        }

        return {
          id: `plan_${Date.now()}_${index}`,
          title: task.title || '',
          day: taskDay,
          date: taskDate,
          estimatedHours: task.estimatedHours || 2,
          priority: task.priority || 'medium',
          type: taskType,
          relatedAssignment: task.relatedAssignment || null,
          completed: false,
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      });

      const enrichedTasks = attachAssignmentMetadataToTasks(tasks, assignments);

      return {
        summary: parsedPlan.summary || 'AI-generated weekly study plan',
        tasks: enrichedTasks,
        weeklyBreakdown: parsedPlan.weeklyBreakdown || {},
        generatedAt: new Date().toISOString(),
        assignmentsCount: assignments.length
      };
    } catch (error) {
      console.error('Error parsing weekly plan response:', error);
      console.log('Raw response:', response);

      // Fallback: create a basic plan
      return this.createFallbackWeeklyPlan(assignments);
    }
  }

  /**
   * Create fallback weekly plan if AI parsing fails
   * @param {Array} assignments - Source assignments
   * @returns {Object} Basic weekly plan
   */
  /**
   * Estimate time for an assignment based on realistic expectations
   * @param {Object} assignment - Assignment object
   * @returns {number} Estimated hours
   */
  estimateAssignmentTime(assignment) {
    const name = (assignment.name || '').toLowerCase();

    // Major projects get extended time
    if (name.includes('final project') || name.includes('major project') || name.includes('research paper')) {
      return 3; // 3 hours for major projects (reduced from 4)
    }

    // Essays and longer assignments
    if (name.includes('essay') || name.includes('paper') || name.includes('report')) {
      return 1.5; // 1.5 hours for writing assignments
    }

    // Labs and practical work
    if (name.includes('lab') || name.includes('experiment') || name.includes('practical')) {
      return 1.5; // 1.5 hours for lab work
    }

    // Quizzes and tests (study time)
    if (name.includes('quiz') || name.includes('test') || name.includes('exam') || name.includes('midterm')) {
      return 1.5; // 1.5 hours for exam preparation
    }

    // Regular homework, problem sets, readings
    return 1; // 1 hour for standard homework (reduced from 2)
  }

  createFallbackWeeklyPlan() {
    return {
      summary: 'Unable to generate AI plan - please try again',
      tasks: [],
      weeklyBreakdown: {},
      error: true
    };
  }

  /**
   * Simplified validation - just remove duplicates and fix obvious errors
   * @param {Object} plan - The generated weekly plan
   * @returns {Object} - The validated plan
   */
  validateAndFixPlan(plan) {
    if (!plan?.tasks) return plan;

    // Fix dates and remove duplicates
    const tasksWithFixedDates = plan.tasks.map(task => {
      // Validate and fix date format
      if (task.date) {
        const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
        const match = task.date.match(dateRegex);

        if (match) {
          const [, year, monthOrDay, dayOrMonth] = match;
          const month = parseInt(monthOrDay);
          const day = parseInt(dayOrMonth);

          // Check if month is invalid (> 12), likely day/month are swapped
          if (month > 12 && day <= 12) {
            // Swap day and month
            const correctedDate = `${year}-${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}`;
            console.log(`[Date Fix] Corrected invalid date ${task.date} to ${correctedDate} for task: ${task.title}`);
            task.date = correctedDate;

            // Recalculate day from corrected date
            const dateObj = new Date(correctedDate + 'T00:00:00.000Z');
            task.day = dateObj.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
          }
        }
      }
      return task;
    });

    const uniqueTasks = this.removeDuplicateTasks(tasksWithFixedDates);
    return { ...plan, tasks: uniqueTasks };
  }

  /**
   * Remove duplicate tasks (same assignment scheduled multiple times)
   */
  removeDuplicateTasks(tasks) {
    const seen = new Set();
    return tasks.filter(task => {
      // Create a unique key based on assignment name/title
      const key = task.relatedAssignment?.name || task.title;
      if (seen.has(key)) {
        console.log(`Removing duplicate task: ${task.title}`);
        return false;
      }
      seen.add(key);
      return true;
    });
  }


}

module.exports = new WeeklyPlanningService();
