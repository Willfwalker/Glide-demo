import { auth } from '../config/firebase';

/**
 * Google Calendar Permissions Service
 * Handles checking and granting Google Calendar API permissions
 */
class GoogleCalendarPermissionsService {
  constructor() {
    this.backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
  }

  /**
   * Check if user has Google Calendar permissions
   * @returns {Promise<boolean>} Whether user has Calendar API access
   */
  async checkCalendarPermissions() {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const token = await currentUser.getIdToken();
      const response = await fetch(`${this.backendUrl}/api/calendar/google/access`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          return false; // User not authenticated with Google Calendar
        }
        throw new Error(`Failed to check calendar permissions: ${response.status}`);
      }

      const data = await response.json();
      return data.hasAccess || false;
    } catch (error) {
      console.error('Error checking calendar permissions:', error);
      return false;
    }
  }

  /**
   * Initiate Google Calendar permission grant flow
   * @returns {Promise<boolean>} Whether permission grant was successful
   */
  async grantCalendarPermissions() {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const token = await currentUser.getIdToken();

      // Get Google OAuth URL with ONLY Calendar scopes (not Drive)
      const authUrlResponse = await fetch(`${this.backendUrl}/api/google/auth-url?calendarOnly=true`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!authUrlResponse.ok) {
        throw new Error('Failed to get Google OAuth URL');
      }

      const { authUrl } = await authUrlResponse.json();

      // Open OAuth flow in popup
      return new Promise((resolve, reject) => {
        const popup = window.open(
          authUrl,
          'google-calendar-auth',
          'width=500,height=600,scrollbars=yes,resizable=yes'
        );

        if (!popup) {
          reject(new Error('Popup blocked. Please allow popups and try again.'));
          return;
        }

        let isProcessing = false;
        let checkClosedInterval = null;

        // Listen for auth completion
        const handleMessage = async (event) => {
          if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
            try {
              isProcessing = true;
              clearInterval(checkClosedInterval);

              // Process the auth code to complete Calendar authorization
              const callbackResponse = await fetch(`${this.backendUrl}/api/google/oauth-callback`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  code: event.data.code,
                  calendarOnly: true
                })
              });

              if (!callbackResponse.ok) {
                const errorData = await callbackResponse.json();
                console.error('[CALENDAR PERMISSIONS] Callback failed:', errorData);
                throw new Error('Failed to complete Google Calendar authorization');
              }

              const responseData = await callbackResponse.json();

              window.removeEventListener('message', handleMessage);
              popup.close();
              resolve(true);
            } catch (error) {
              console.error('[CALENDAR PERMISSIONS] Error in callback:', error);
              window.removeEventListener('message', handleMessage);
              popup.close();
              reject(error);
            }
          } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
            clearInterval(checkClosedInterval);
            console.error('[CALENDAR PERMISSIONS] Auth error:', event.data.error);
            window.removeEventListener('message', handleMessage);
            popup.close();
            reject(new Error(event.data.error || 'Google Calendar authorization failed'));
          }
        };

        window.addEventListener('message', handleMessage);

        // Check if popup was closed manually (but not if we're processing a success)
        checkClosedInterval = setInterval(() => {
          if (popup.closed && !isProcessing) {
            clearInterval(checkClosedInterval);
            window.removeEventListener('message', handleMessage);
            reject(new Error('Google Calendar authorization was cancelled by user'));
          }
        }, 1000);
      });
    } catch (error) {
      console.error('Error granting calendar permissions:', error);
      throw error;
    }
  }

  /**
   * Get detailed permission status with error information
   * @returns {Promise<Object>} Detailed permission status
   */
  async getDetailedPermissionStatus() {
    try {
      const hasPermissions = await this.checkCalendarPermissions();

      return {
        hasPermissions,
        status: hasPermissions ? 'connected' : 'not_connected',
        message: hasPermissions
          ? 'Google Calendar is connected and syncing with Glide'
          : 'Connect Google Calendar to sync your events with Glide (optional)',
        canConnect: true
      };
    } catch (error) {
      console.error('Error getting detailed permission status:', error);
      return {
        hasPermissions: false,
        status: 'error',
        message: 'Unable to check Google Calendar permissions. Please try again.',
        canConnect: false,
        error: error.message
      };
    }
  }
}

// Export singleton instance
export const googleCalendarPermissionsService = new GoogleCalendarPermissionsService();
