const dateUtils = require('./dateUtils');

/**
 * Diagnostic utilities for weekly plan date/day consistency issues
 */
class PlanDiagnostics {
  /**
   * Analyze a plan for date/day consistency issues
   * @param {Object} plan - Weekly plan to analyze
   * @returns {Object} Diagnostic report
   */
  static analyzePlan(plan) {
    const issues = [];
    const warnings = [];
    const taskAnalysis = [];

    if (!plan || !plan.tasks) {
      return {
        isValid: false,
        issues: [{ type: 'structure', message: 'Plan is missing or has no tasks' }],
        warnings: [],
        taskAnalysis: []
      };
    }

    for (const [index, task] of plan.tasks.entries()) {
      const taskIssues = [];
      const taskWarnings = [];

      // Check if task has day and date
      if (!task.day && !task.date) {
        taskIssues.push('Missing both day and date');
      } else if (!task.day) {
        taskWarnings.push('Missing day field');
      } else if (!task.date) {
        taskWarnings.push('Missing date field');
      }

      // Check date format
      if (task.date && !dateUtils.isValidDateFormat(task.date)) {
        taskIssues.push(`Invalid date format: ${task.date}`);
      }

      // Check day/date consistency
      if (task.day && task.date && dateUtils.isValidDateFormat(task.date)) {
        const utcDate = dateUtils.createUTCDate(task.date);
        const actualDay = utcDate.toLocaleDateString('en-US', { 
          weekday: 'long',
          timeZone: 'UTC'
        });

        if (actualDay !== task.day) {
          taskIssues.push(`Day/date mismatch: ${task.day} vs ${actualDay} for ${task.date}`);
        }
      }

      // Check if date is in the past
      if (task.date && dateUtils.isValidDateFormat(task.date)) {
        const taskDate = dateUtils.createUTCDate(task.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (taskDate < today) {
          taskWarnings.push(`Task scheduled for past date: ${task.date}`);
        }
      }

      // Check for weekend scheduling
      if (task.day === 'Saturday' || task.day === 'Sunday') {
        taskWarnings.push('Task scheduled for weekend');
      }

      taskAnalysis.push({
        index,
        title: task.title || 'Untitled',
        day: task.day,
        date: task.date,
        issues: taskIssues,
        warnings: taskWarnings,
        correctedDay: task.day && task.date ? 
          dateUtils.ensureDayDateConsistency(task.day, task.date).day : 
          task.day,
        correctedDate: task.day && task.date ? 
          dateUtils.ensureDayDateConsistency(task.day, task.date).date : 
          task.date
      });

      // Add to overall lists
      if (taskIssues.length > 0) {
        issues.push({
          type: 'task',
          taskIndex: index,
          taskTitle: task.title,
          issues: taskIssues
        });
      }

      if (taskWarnings.length > 0) {
        warnings.push({
          type: 'task',
          taskIndex: index,
          taskTitle: task.title,
          warnings: taskWarnings
        });
      }
    }

    return {
      isValid: issues.length === 0,
      issues,
      warnings,
      taskAnalysis,
      summary: {
        totalTasks: plan.tasks.length,
        tasksWithIssues: issues.length,
        tasksWithWarnings: warnings.length,
        validTasks: plan.tasks.length - issues.length
      }
    };
  }

  /**
   * Fix common date/day issues in a plan
   * @param {Object} plan - Plan to fix
   * @returns {Object} Fixed plan with diagnostic info
   */
  static fixPlanIssues(plan) {
    if (!plan || !plan.tasks) {
      return { plan, fixes: [], errors: ['Invalid plan structure'] };
    }

    const fixes = [];
    const errors = [];
    const fixedTasks = [];

    for (const [index, task] of plan.tasks.entries()) {
      try {
        const originalDay = task.day;
        const originalDate = task.date;

        // Use dateUtils to ensure consistency
        const corrected = dateUtils.ensureDayDateConsistency(task.day, task.date);

        const fixedTask = {
          ...task,
          day: corrected.day,
          date: corrected.date
        };

        fixedTasks.push(fixedTask);

        // Record what was fixed
        if (originalDay !== corrected.day || originalDate !== corrected.date) {
          fixes.push({
            taskIndex: index,
            taskTitle: task.title,
            original: { day: originalDay, date: originalDate },
            corrected: { day: corrected.day, date: corrected.date }
          });
        }

      } catch (error) {
        errors.push({
          taskIndex: index,
          taskTitle: task.title,
          error: error.message
        });
        
        // Keep original task if fix fails
        fixedTasks.push(task);
      }
    }

    return {
      plan: {
        ...plan,
        tasks: fixedTasks
      },
      fixes,
      errors,
      summary: {
        totalTasks: plan.tasks.length,
        tasksFixed: fixes.length,
        tasksWithErrors: errors.length
      }
    };
  }

  /**
   * Compare two plans to see what changed
   * @param {Object} originalPlan - Original plan
   * @param {Object} newPlan - New plan
   * @returns {Object} Comparison report
   */
  static comparePlans(originalPlan, newPlan) {
    const changes = [];
    
    if (!originalPlan?.tasks || !newPlan?.tasks) {
      return { changes: [], error: 'Invalid plans for comparison' };
    }

    const maxTasks = Math.max(originalPlan.tasks.length, newPlan.tasks.length);

    for (let i = 0; i < maxTasks; i++) {
      const originalTask = originalPlan.tasks[i];
      const newTask = newPlan.tasks[i];

      if (!originalTask) {
        changes.push({
          type: 'added',
          index: i,
          task: newTask
        });
      } else if (!newTask) {
        changes.push({
          type: 'removed',
          index: i,
          task: originalTask
        });
      } else {
        const taskChanges = [];
        
        if (originalTask.day !== newTask.day) {
          taskChanges.push({
            field: 'day',
            from: originalTask.day,
            to: newTask.day
          });
        }

        if (originalTask.date !== newTask.date) {
          taskChanges.push({
            field: 'date',
            from: originalTask.date,
            to: newTask.date
          });
        }

        if (originalTask.title !== newTask.title) {
          taskChanges.push({
            field: 'title',
            from: originalTask.title,
            to: newTask.title
          });
        }

        if (taskChanges.length > 0) {
          changes.push({
            type: 'modified',
            index: i,
            taskTitle: originalTask.title || newTask.title,
            changes: taskChanges
          });
        }
      }
    }

    return {
      changes,
      summary: {
        totalChanges: changes.length,
        added: changes.filter(c => c.type === 'added').length,
        removed: changes.filter(c => c.type === 'removed').length,
        modified: changes.filter(c => c.type === 'modified').length
      }
    };
  }

  /**
   * Generate a report suitable for logging
   * @param {Object} plan - Plan to analyze
   * @returns {string} Formatted report
   */
  static generateReport(plan) {
    const analysis = this.analyzePlan(plan);
    
    let report = `\n=== WEEKLY PLAN DIAGNOSTIC REPORT ===\n`;
    report += `Total Tasks: ${analysis.summary.totalTasks}\n`;
    report += `Valid Tasks: ${analysis.summary.validTasks}\n`;
    report += `Tasks with Issues: ${analysis.summary.tasksWithIssues}\n`;
    report += `Tasks with Warnings: ${analysis.summary.tasksWithWarnings}\n`;

    if (analysis.issues.length > 0) {
      report += `\n🚨 ISSUES:\n`;
      for (const issue of analysis.issues) {
        report += `  - Task ${issue.taskIndex} (${issue.taskTitle}): ${issue.issues.join(', ')}\n`;
      }
    }

    if (analysis.warnings.length > 0) {
      report += `\n⚠️  WARNINGS:\n`;
      for (const warning of analysis.warnings) {
        report += `  - Task ${warning.taskIndex} (${warning.taskTitle}): ${warning.warnings.join(', ')}\n`;
      }
    }

    report += `\n=== TASK DETAILS ===\n`;
    for (const task of analysis.taskAnalysis) {
      report += `${task.index + 1}. ${task.title}\n`;
      report += `   Day: ${task.day} → ${task.correctedDay}\n`;
      report += `   Date: ${task.date} → ${task.correctedDate}\n`;
      if (task.issues.length > 0) {
        report += `   Issues: ${task.issues.join(', ')}\n`;
      }
      if (task.warnings.length > 0) {
        report += `   Warnings: ${task.warnings.join(', ')}\n`;
      }
      report += `\n`;
    }

    return report;
  }
}

module.exports = PlanDiagnostics;
