import { auth } from '../config/firebase';

const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

// Helper function to get ID token
const getIdToken = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return await user.getIdToken();
};

// Helper function to join URL paths
const joinUrl = (base, path) => {
  if (!path) return base;
  return `${base}/${path.replace(/^\//, '')}`;
};

/**
 * Service for calculating user's schedule status (red/yellow/green)
 */
export const scheduleStatusService = {
  /**
   * Get the user's current schedule status
   * @returns {Promise<Object>} Status object with color and details
   */
  async getScheduleStatus() {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'schedule-status');

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to get schedule status: ${response.status}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error getting schedule status:', error);
      // Return default status on error
      return {
        status: 'unknown',
        color: 'gray',
        message: 'Unable to determine status',
        hasWeeklyPlan: false,
        upcomingDeadlines: 0,
        completedTasks: 0,
        totalTasks: 0
      };
    }
  }
};
