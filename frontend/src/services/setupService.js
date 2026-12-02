/**
 * Setup Service - Handles user setup status and validation
 */

import { getCanvasCredentials, storeCanvasCredentialsForSetup } from './api';

/**
 * Check if user has completed the setup wizard
 * This checks if the user has valid Canvas credentials stored
 * @returns {Promise<Object>} Setup status information
 */
export const checkSetupStatus = async () => {
  try {
    // Use the existing API function that already works
    const credentials = await getCanvasCredentials();

    if (credentials && credentials.canvasUrl && credentials.canvasApiKey) {
      return {
        isSetupComplete: true,
        hasCanvasCredentials: true,
        canvasUrl: credentials.canvasUrl,
        institutionName: credentials.institutionName || null
      };
    } else {
      return {
        isSetupComplete: false,
        hasCanvasCredentials: false,
        canvasUrl: null,
        institutionName: null
      };
    }
  } catch (error) {
    console.error('❌ Error checking setup status:', error.message);

    // If we get a 404 or similar error, it means no credentials exist
    // Canvas credentials not found is a specific error from the backend when credentials don't exist
    if (error.message.includes('404') ||
        error.message.includes('not found') ||
        error.message.includes('Canvas credentials not found') ||
        error.message.includes('User not found')) {
      return {
        isSetupComplete: false,
        hasCanvasCredentials: false,
        canvasUrl: null,
        institutionName: null,
        error: null
      };
    }

    // For authentication errors, also consider it as setup required
    // This can happen when user just registered but hasn't set up Canvas yet
    if (error.message.includes('Failed to get Canvas credentials')) {
      return {
        isSetupComplete: false,
        hasCanvasCredentials: false,
        canvasUrl: null,
        institutionName: null,
        error: null
      };
    }

    // For other errors (network, temporary issues, etc.), we should be more careful
    // Don't assume setup is required if there's a network or other temporary error
    throw error; // Re-throw the error so the caller can handle it appropriately
  }
};

// validateCanvasCredentials is now imported from api.js

/**
 * Store Canvas credentials and mark setup as complete
 * @param {Object} credentials - Canvas credentials
 * @returns {Promise<Object>} Result
 */
export const completeSetup = async (credentials) => {
  try {
    // Use the existing API function that already handles setup completion
    const result = await storeCanvasCredentialsForSetup(credentials);

    return {
      success: true,
      message: 'Setup completed successfully',
      ...result
    };
  } catch (error) {
    console.error('❌ Error completing setup:', error);
    throw error;
  }
};

/**
 * Check if user needs to complete setup wizard
 * @returns {Promise<boolean>} True if setup is required
 */
export const isSetupRequired = async () => {
  try {
    const status = await checkSetupStatus();
    return !status.isSetupComplete;
  } catch (error) {
    console.error('Error checking if setup is required:', error);
    // If we can't determine setup status, assume setup is required for safety
    return true;
  }
};

/**
 * Get user's setup progress information
 * @returns {Promise<Object>} Setup progress details
 */
export const getSetupProgress = async () => {
  try {
    const status = await checkSetupStatus();
    
    return {
      ...status,
      nextStep: status.isSetupComplete ? null : 'canvas-setup',
      completionPercentage: status.isSetupComplete ? 100 : 0
    };
  } catch (error) {
    console.error('Error getting setup progress:', error);
    return {
      isSetupComplete: false,
      hasCanvasCredentials: false,
      nextStep: 'canvas-setup',
      completionPercentage: 0,
      error: error.message
    };
  }
};
