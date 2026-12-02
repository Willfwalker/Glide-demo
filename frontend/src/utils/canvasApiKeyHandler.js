/**
 * Canvas API Key Handler Utility
 * Detects and handles Canvas API key expiration errors
 */

/**
 * Check if an error is a Canvas API key expiration error
 * @param {Error|Object} error - The error object to check
 * @returns {boolean} - True if the error is a Canvas API key expiration error
 */
export function isCanvasApiKeyExpiredError(error) {
  if (!error) return false;

  // Check for explicit Canvas API key expiration code
  if (error.code === 'CANVAS_API_KEY_EXPIRED') {
    return true;
  }

  // Check for 401 status with Canvas-related error message
  if (error.status === 401 || error.statusCode === 401) {
    const message = error.message || error.error || '';
    if (message.toLowerCase().includes('canvas') && 
        (message.toLowerCase().includes('expired') || 
         message.toLowerCase().includes('invalid') ||
         message.toLowerCase().includes('unauthorized'))) {
      return true;
    }
  }

  // Check error response data
  if (error.response?.data) {
    const data = error.response.data;
    if (data.code === 'CANVAS_API_KEY_EXPIRED') {
      return true;
    }
    if (data.error && typeof data.error === 'string') {
      const errorMsg = data.error.toLowerCase();
      if (errorMsg.includes('canvas') && 
          (errorMsg.includes('expired') || errorMsg.includes('invalid'))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Extract Canvas URL and institution name from error response
 * @param {Error|Object} error - The error object
 * @returns {Object} - Object containing canvasUrl and institutionName
 */
export function extractCanvasInfoFromError(error) {
  let canvasUrl = '';
  let institutionName = '';

  // Try to extract from error response data
  if (error.response?.data) {
    canvasUrl = error.response.data.canvasUrl || '';
    institutionName = error.response.data.institutionName || '';
  }

  // Try to extract from error object directly
  if (!canvasUrl && error.canvasUrl) {
    canvasUrl = error.canvasUrl;
  }
  if (!institutionName && error.institutionName) {
    institutionName = error.institutionName;
  }

  return { canvasUrl, institutionName };
}

/**
 * Handle Canvas API key expiration error
 * This function should be called when a Canvas API key expiration error is detected
 * It will trigger the global modal to prompt the user to update their API key
 * 
 * @param {Error|Object} error - The error object
 * @param {Function} triggerExpiredModal - Function to trigger the expired modal from context
 * @returns {boolean} - True if the error was handled, false otherwise
 */
export function handleCanvasApiKeyExpiredError(error, triggerExpiredModal) {
  if (!isCanvasApiKeyExpiredError(error)) {
    return false;
  }

  const { canvasUrl, institutionName } = extractCanvasInfoFromError(error);

  if (!canvasUrl) {
    console.error('Canvas API key expired but no Canvas URL found in error');
    return false;
  }

  // Trigger the modal
  triggerExpiredModal(canvasUrl, institutionName);
  return true;
}

/**
 * Wrap an API call with Canvas API key expiration detection
 * This is a higher-order function that wraps an API call and automatically
 * handles Canvas API key expiration errors
 * 
 * @param {Function} apiCall - The API call function to wrap
 * @param {Function} triggerExpiredModal - Function to trigger the expired modal from context
 * @returns {Function} - Wrapped API call function
 */
export function withCanvasApiKeyHandler(apiCall, triggerExpiredModal) {
  return async (...args) => {
    try {
      return await apiCall(...args);
    } catch (error) {
      // Check if this is a Canvas API key expiration error
      if (handleCanvasApiKeyExpiredError(error, triggerExpiredModal)) {
        // Error was handled, throw a user-friendly error
        throw new Error('Canvas API key has expired. Please update your API key to continue.');
      }
      // Re-throw the original error if it's not a Canvas API key expiration error
      throw error;
    }
  };
}

