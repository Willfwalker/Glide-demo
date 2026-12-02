/**
 * Grade Calculation Service
 * Calculates what scores are needed on upcoming assignments to achieve target grades
 * Uses Canvas assignment data with weights/points for accurate projections
 */

class GradeCalculationService {
  /**
   * Grade scale thresholds
   */
  static GRADE_THRESHOLDS = {
    'A': 90,
    'B': 80,
    'C': 70
  };

  /**
   * Calculate what scores are needed on upcoming assignments to reach target grades
   * @param {Object} performanceData - Course performance data including assignments and current grade
   * @param {number} currentGrade - Current course grade percentage (0-100)
   * @returns {Object} Calculation results for each target grade
   */
  calculateGradeTargets(performanceData, currentGrade) {
    console.log('[Grade Calculation] Starting grade target calculations');
    console.log('[Grade Calculation] Current grade:', currentGrade);
    console.log('[Grade Calculation] Performance data:', {
      pastAssignments: performanceData.pastAssignments?.length || 0,
      upcomingAssignments: performanceData.upcomingAssignments?.length || 0,
      pastQuizzes: performanceData.pastQuizzes?.length || 0,
      upcomingQuizzes: performanceData.upcomingQuizzes?.length || 0
    });

    // Combine all upcoming work (assignments + quizzes)
    const upcomingWork = [
      ...(performanceData.upcomingAssignments || []),
      ...(performanceData.upcomingQuizzes || [])
    ];

    // Combine all past work (assignments + quizzes)
    const pastWork = [
      ...(performanceData.pastAssignments || []),
      ...(performanceData.pastQuizzes || [])
    ];

    console.log('[Grade Calculation] Total upcoming work:', upcomingWork.length);
    console.log('[Grade Calculation] Total past work:', pastWork.length);

    // If no upcoming work, can't improve grade
    if (upcomingWork.length === 0) {
      console.log('[Grade Calculation] No upcoming work found - cannot calculate improvements');
      return {
        hasUpcomingWork: false,
        currentGrade: currentGrade,
        message: 'No upcoming assignments found. Your current grade is final.',
        targets: {
          'A': { achievable: false, message: 'No upcoming work' },
          'B': { achievable: false, message: 'No upcoming work' },
          'C': { achievable: false, message: 'No upcoming work' }
        }
      };
    }

    // Calculate total points
    const totalPastPoints = this.calculateTotalPoints(pastWork);
    const totalUpcomingPoints = this.calculateTotalPoints(upcomingWork);
    const totalCoursePoints = totalPastPoints + totalUpcomingPoints;

    console.log('[Grade Calculation] Points breakdown:', {
      totalPastPoints,
      totalUpcomingPoints,
      totalCoursePoints
    });

    // Calculate points earned so far
    const pointsEarnedSoFar = this.calculatePointsEarned(pastWork);
    console.log('[Grade Calculation] Points earned so far:', pointsEarnedSoFar);

    // Calculate what's needed for each target grade
    const targets = {};
    
    for (const [gradeLetter, threshold] of Object.entries(GradeCalculationService.GRADE_THRESHOLDS)) {
      console.log(`[Grade Calculation] Calculating for grade ${gradeLetter} (${threshold}%)`);
      
      // Check if already achieved
      if (currentGrade >= threshold) {
        console.log(`[Grade Calculation] Grade ${gradeLetter} already achieved (current: ${currentGrade}%)`);
        targets[gradeLetter] = {
          achievable: true,
          alreadyAchieved: true,
          message: 'N/A',
          currentGrade: currentGrade,
          targetGrade: threshold
        };
        continue;
      }

      // Calculate points needed for this grade
      const pointsNeededForGrade = (threshold / 100) * totalCoursePoints;
      const additionalPointsNeeded = pointsNeededForGrade - pointsEarnedSoFar;
      
      console.log(`[Grade Calculation] For ${gradeLetter}:`, {
        pointsNeededForGrade,
        pointsEarnedSoFar,
        additionalPointsNeeded,
        totalUpcomingPoints
      });

      // Check if achievable
      if (additionalPointsNeeded > totalUpcomingPoints) {
        console.log(`[Grade Calculation] Grade ${gradeLetter} is not achievable`);
        targets[gradeLetter] = {
          achievable: false,
          alreadyAchieved: false,
          message: 'Not achievable',
          currentGrade: currentGrade,
          targetGrade: threshold,
          pointsNeeded: additionalPointsNeeded,
          pointsAvailable: totalUpcomingPoints,
          shortfall: additionalPointsNeeded - totalUpcomingPoints
        };
        continue;
      }

      // Calculate required average percentage on upcoming work
      const requiredPercentage = (additionalPointsNeeded / totalUpcomingPoints) * 100;
      
      console.log(`[Grade Calculation] Grade ${gradeLetter} requires ${requiredPercentage.toFixed(1)}% average on upcoming work`);

      targets[gradeLetter] = {
        achievable: true,
        alreadyAchieved: false,
        requiredPercentage: Math.round(requiredPercentage * 10) / 10, // Round to 1 decimal
        currentGrade: currentGrade,
        targetGrade: threshold,
        pointsNeeded: additionalPointsNeeded,
        pointsAvailable: totalUpcomingPoints,
        upcomingAssignmentCount: upcomingWork.length,
        message: `Average ${Math.round(requiredPercentage)}% on remaining work`
      };
    }

    return {
      hasUpcomingWork: true,
      currentGrade: currentGrade,
      upcomingAssignmentCount: upcomingWork.length,
      totalUpcomingPoints: totalUpcomingPoints,
      targets: targets
    };
  }

  /**
   * Calculate total points possible from a list of assignments
   * @param {Array} assignments - List of assignments
   * @returns {number} Total points possible
   */
  calculateTotalPoints(assignments) {
    if (!assignments || assignments.length === 0) return 0;
    
    return assignments.reduce((total, assignment) => {
      const points = assignment.pointsPossible || assignment.points_possible || 0;
      return total + points;
    }, 0);
  }

  /**
   * Calculate total points earned from graded assignments
   * @param {Array} assignments - List of assignments
   * @returns {number} Total points earned
   */
  calculatePointsEarned(assignments) {
    if (!assignments || assignments.length === 0) return 0;
    
    return assignments.reduce((total, assignment) => {
      // Only count graded assignments with a score
      if (assignment.graded && assignment.score !== null && assignment.score !== undefined) {
        return total + assignment.score;
      }
      return total;
    }, 0);
  }

  /**
   * Get detailed breakdown of what's needed for a specific target grade
   * @param {Object} performanceData - Course performance data
   * @param {number} currentGrade - Current course grade percentage
   * @param {string} targetGradeLetter - Target grade letter (A, B, or C)
   * @returns {Object} Detailed breakdown for the target grade
   */
  getDetailedBreakdown(performanceData, currentGrade, targetGradeLetter) {
    const calculations = this.calculateGradeTargets(performanceData, currentGrade);
    const target = calculations.targets[targetGradeLetter];

    if (!target) {
      return {
        error: 'Invalid target grade'
      };
    }

    // Get upcoming work details
    const upcomingWork = [
      ...(performanceData.upcomingAssignments || []),
      ...(performanceData.upcomingQuizzes || [])
    ];

    // Calculate what score is needed on each assignment
    const assignmentBreakdown = upcomingWork.map(assignment => {
      const points = assignment.pointsPossible || assignment.points_possible || 0;
      return {
        name: assignment.name || assignment.title,
        pointsPossible: points,
        dueDate: assignment.dueDate,
        // If achieving target requires X% average, each assignment needs approximately X%
        suggestedScore: target.achievable && !target.alreadyAchieved ? 
          Math.round((target.requiredPercentage / 100) * points) : null,
        suggestedPercentage: target.achievable && !target.alreadyAchieved ? 
          Math.round(target.requiredPercentage) : null
      };
    });

    return {
      targetGrade: targetGradeLetter,
      targetThreshold: GradeCalculationService.GRADE_THRESHOLDS[targetGradeLetter],
      currentGrade: currentGrade,
      ...target,
      upcomingWork: assignmentBreakdown,
      summary: this.generateSummary(target, targetGradeLetter, upcomingWork.length)
    };
  }

  /**
   * Generate a human-readable summary
   * @param {Object} target - Target grade calculation result
   * @param {string} gradeLetter - Grade letter
   * @param {number} assignmentCount - Number of upcoming assignments
   * @returns {string} Summary message
   */
  generateSummary(target, gradeLetter, assignmentCount) {
    if (target.alreadyAchieved) {
      return `You've already achieved a ${gradeLetter}! Your current grade is ${target.currentGrade}%.`;
    }

    if (!target.achievable) {
      return `Unfortunately, a ${gradeLetter} is not mathematically achievable even with perfect scores on all remaining work.`;
    }

    const percentage = Math.round(target.requiredPercentage);
    return `To achieve a ${gradeLetter}, you need to average ${percentage}% across your ${assignmentCount} remaining assignment${assignmentCount !== 1 ? 's' : ''}.`;
  }

  /**
   * Calculate maximum achievable grade
   * @param {Object} performanceData - Course performance data
   * @param {number} currentGrade - Current course grade percentage
   * @returns {Object} Maximum achievable grade information
   */
  calculateMaximumAchievableGrade(performanceData, currentGrade) {
    const upcomingWork = [
      ...(performanceData.upcomingAssignments || []),
      ...(performanceData.upcomingQuizzes || [])
    ];

    const pastWork = [
      ...(performanceData.pastAssignments || []),
      ...(performanceData.pastQuizzes || [])
    ];

    if (upcomingWork.length === 0) {
      return {
        maxGrade: currentGrade,
        message: 'No upcoming work - current grade is final'
      };
    }

    const totalPastPoints = this.calculateTotalPoints(pastWork);
    const totalUpcomingPoints = this.calculateTotalPoints(upcomingWork);
    const totalCoursePoints = totalPastPoints + totalUpcomingPoints;

    // Use the current grade percentage to calculate points earned so far
    // This is more reliable than trying to sum up individual assignment scores
    const pointsEarnedSoFar = (currentGrade / 100) * totalCoursePoints;

    // Maximum grade if student gets 100% on all remaining work
    const maxPossiblePoints = pointsEarnedSoFar + totalUpcomingPoints;
    const maxGrade = (maxPossiblePoints / totalCoursePoints) * 100;

    console.log('[Max Grade Calculation]', {
      currentGrade,
      totalPastPoints,
      totalUpcomingPoints,
      totalCoursePoints,
      pointsEarnedSoFar,
      maxPossiblePoints,
      maxGrade
    });

    return {
      maxGrade: Math.round(maxGrade * 10) / 10,
      currentGrade: currentGrade,
      message: `Maximum achievable grade with perfect scores: ${Math.round(maxGrade)}%`
    };
  }
}

module.exports = new GradeCalculationService();

