/**
 * Firebase Auth Error Handling Utilities
 * Provides user-friendly error messages for Firebase Authentication errors
 */

/**
 * Convert Firebase Auth error codes to user-friendly messages
 * @param {Error} error - Firebase Auth error object
 * @returns {string} User-friendly error message
 */
export function getAuthErrorMessage(error) {
  if (!error || !error.code) {
    return error?.message || 'An unexpected error occurred. Please try again.';
  }

  switch (error.code) {
    // Google OAuth specific errors
    case 'auth/popup-closed-by-user':
      return 'Sign-in was cancelled. Please try again.';
    
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please try again.';
    
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in. Please contact support.';

    // Account linking errors
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Please try signing in with your original method.';
    
    case 'auth/credential-already-in-use':
      return 'This Google account is already linked to another user account.';
    
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';

    // Network and connectivity errors
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    
    case 'auth/timeout':
      return 'The request timed out. Please try again.';

    // General authentication errors
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    
    case 'auth/user-not-found':
      return 'No account found with this email. Please check your email or create a new account.';
    
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    
    case 'auth/weak-password':
      return 'Password is too weak. Please choose a stronger password.';
    
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment before trying again.';
    
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled. Please contact support.';

    // Default fallback
    default:
      console.warn('Unhandled auth error code:', error.code);
      return error.message || 'Authentication failed. Please try again.';
  }
}

/**
 * Check if an error is a user-cancellation (not a real error)
 * @param {Error} error - Firebase Auth error object
 * @returns {boolean} True if the error represents user cancellation
 */
export function isUserCancellation(error) {
  if (!error || !error.code) return false;
  
  const cancellationCodes = [
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request'
  ];
  
  return cancellationCodes.includes(error.code);
}

/**
 * Check if an error requires account linking
 * @param {Error} error - Firebase Auth error object
 * @returns {boolean} True if the error indicates account linking is needed
 */
export function requiresAccountLinking(error) {
  if (!error || !error.code) return false;
  
  const linkingCodes = [
    'auth/account-exists-with-different-credential',
    'auth/credential-already-in-use'
  ];
  
  return linkingCodes.includes(error.code);
}

/**
 * Log authentication errors for debugging
 * @param {string} context - Context where the error occurred (e.g., 'Google Sign In')
 * @param {Error} error - The error object
 */
export function logAuthError(context, error) {
  console.error(`[Auth Error - ${context}]:`, {
    code: error.code,
    message: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });
}
