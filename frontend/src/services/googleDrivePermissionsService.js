import { auth } from '../config/firebase';

/**
 * Google Drive Permissions Service
 * Handles checking and granting Google Drive API permissions
 */
class GoogleDrivePermissionsService {
  constructor() {
    this.backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
  }

  /**
   * Check if user has Google Drive permissions
   * @returns {Promise<boolean>} Whether user has Drive API access
   */
  async checkDrivePermissions() {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const token = await currentUser.getIdToken();
      const response = await fetch(`${this.backendUrl}/api/drive/google/access`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          return false; // User not authenticated with Google Drive
        }
        throw new Error(`Failed to check drive permissions: ${response.status}`);
      }

      const data = await response.json();
      return data.hasAccess || false;
    } catch (error) {
      console.error('Error checking drive permissions:', error);
      return false;
    }
  }

  /**
   * Initiate Google Drive permission grant flow
   * @returns {Promise<boolean>} Whether permission grant was successful
   */
  async grantDrivePermissions() {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const token = await currentUser.getIdToken();

      // Get Google OAuth URL with Drive scopes
      const authUrlResponse = await fetch(`${this.backendUrl}/api/google/auth-url?driveOnly=true`, {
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
          'google-drive-auth',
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

              // Process the auth code to complete Drive authorization
              const callbackResponse = await fetch(`${this.backendUrl}/api/google/oauth-callback`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  code: event.data.code,
                  driveOnly: true
                })
              });

              if (!callbackResponse.ok) {
                const errorData = await callbackResponse.json();
                console.error('[DRIVE PERMISSIONS] Callback failed:', errorData);
                throw new Error('Failed to complete Google Drive authorization');
              }

              const responseData = await callbackResponse.json();

              window.removeEventListener('message', handleMessage);
              popup.close();
              resolve(true);
            } catch (error) {
              console.error('[DRIVE PERMISSIONS] Error in callback:', error);
              window.removeEventListener('message', handleMessage);
              popup.close();
              reject(error);
            }
          } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
            clearInterval(checkClosedInterval);
            console.error('[DRIVE PERMISSIONS] Auth error:', event.data.error);
            window.removeEventListener('message', handleMessage);
            popup.close();
            reject(new Error(event.data.error || 'Google Drive authorization failed'));
          }
        };

        window.addEventListener('message', handleMessage);

        // Check if popup was closed manually (but not if we're processing a success)
        checkClosedInterval = setInterval(() => {
          if (popup.closed && !isProcessing) {
            clearInterval(checkClosedInterval);
            window.removeEventListener('message', handleMessage);
            reject(new Error('Google Drive authorization was cancelled by user'));
          }
        }, 1000);
      });
    } catch (error) {
      console.error('Error granting drive permissions:', error);
      throw error;
    }
  }

  /**
   * Get detailed permission status with error information
   * @returns {Promise<Object>} Detailed permission status
   */
  async getDetailedPermissionStatus() {
    try {
      const hasPermissions = await this.checkDrivePermissions();

      return {
        hasPermissions,
        status: hasPermissions ? 'connected' : 'not_connected',
        message: hasPermissions
          ? 'Google Drive is connected and syncing with Glide'
          : 'Connect Google Drive to sync your study materials and documents (optional)',
        canConnect: true
      };
    } catch (error) {
      console.error('Error getting detailed permission status:', error);
      return {
        hasPermissions: false,
        status: 'error',
        message: 'Unable to check Google Drive permissions. Please try again.',
        canConnect: false,
        error: error.message
      };
    }
  }
}

// Export singleton instance
export const googleDrivePermissionsService = new GoogleDrivePermissionsService();
