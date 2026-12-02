/**
 * useCanvasApiErrorHandler Hook
 * Provides a wrapper for API calls that automatically detects and handles
 * Canvas API key expiration errors
 */

import { useCallback, useEffect } from 'react';
import { useCanvasApiKey } from '../context/CanvasApiKeyContext';
import { isCanvasApiKeyExpiredError, extractCanvasInfoFromError } from '../utils/canvasApiKeyHandler';

/**
 * Hook to handle Canvas API key expiration errors globally
 * This hook sets up a global error handler that intercepts API errors
 * and triggers the Canvas API key expiration modal when needed
 */
export function useCanvasApiErrorHandler() {
  const { triggerExpiredModal } = useCanvasApiKey();

  // Create a wrapped API call function that handles Canvas API key expiration
  const wrapApiCall = useCallback((apiCall) => {
    return async (...args) => {
      try {
        return await apiCall(...args);
      } catch (error) {
        // Check if this is a Canvas API key expiration error
        if (isCanvasApiKeyExpiredError(error)) {
          const { canvasUrl, institutionName } = extractCanvasInfoFromError(error);
          
          if (canvasUrl) {
            triggerExpiredModal(canvasUrl, institutionName);
          }
        }
        
        // Re-throw the error so the caller can handle it
        throw error;
      }
    };
  }, [triggerExpiredModal]);

  // Set up a global error handler for Canvas API key expiration
  useEffect(() => {
    const handleCanvasApiKeyExpired = (event) => {
      const { canvasUrl, institutionName } = event.detail;

      if (canvasUrl) {
        triggerExpiredModal(canvasUrl, institutionName);
      }
    };

    window.addEventListener('canvas-api-key-expired', handleCanvasApiKeyExpired);

    return () => {
      window.removeEventListener('canvas-api-key-expired', handleCanvasApiKeyExpired);
    };
  }, [triggerExpiredModal]);

  return { wrapApiCall };
}

