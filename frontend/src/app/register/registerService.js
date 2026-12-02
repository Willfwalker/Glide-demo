/**
 * Register Service - Backend API logic for user registration
 * Handles both simple email/password registration and complex Google OAuth flows
 */

import { storeUserConsent } from '../../services/api';
import customAnalyticsService from '../../services/customAnalyticsService';

// Get API URL from environment variables
const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

/**
 * Simple email/password registration for the new two-step process
 * @param {Object} userData - User registration data
 * @param {string} userData.firstName - User's first name
 * @param {string} userData.lastName - User's last name
 * @param {string} userData.email - User's email
 * @param {string} userData.password - User's password
 * @param {string} userData.dateOfBirth - User's date of birth
 * @param {boolean} userData.agreeToTerms - Combined legal consent (Terms, Privacy, Cookies)
 * @param {boolean} userData.parentalConsent - Parental consent (for users under 13)
 * @param {Function} signupFunction - Firebase signup function from AuthContext
 * @returns {Promise<Object>} Registration result
 */
export async function registerWithEmailPassword(userData, signupFunction) {
  try {
    const { firstName, lastName, email, password, dateOfBirth, agreeToTerms, parentalConsent } = userData;

    // Validate required consents
    if (!agreeToTerms) {
      throw new Error('You must agree to the Terms of Service, Privacy Policy, and Cookie Policy to create an account.');
    }

    // Calculate age for COPPA compliance
    const age = calculateAge(dateOfBirth);
    if (age < 13 && !parentalConsent) {
      throw new Error('Parental consent is required for users under 13 years of age.');
    }

    // Create account with Firebase Auth
    const userCredential = await signupFunction(email, password);
    const user = userCredential.user;

    // Store user profile and consent data
    const consentData = {
      termsAccepted: agreeToTerms,
      privacyAcknowledged: agreeToTerms, // Combined consent covers privacy
      cookiesAccepted: agreeToTerms, // Combined consent covers cookies
      parentalConsent: age < 13 ? parentalConsent : null,
      analyticsConsent: true, // Default to allowing analytics for service improvement
      marketingConsent: false, // Default to no marketing
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      ipAddress: null, // Will be set by backend
      age: age,
      dateOfBirth: dateOfBirth
    };

    // Store consent data in backend
    try {
      await storeUserConsent(consentData);
    } catch (consentError) {
      console.error('Failed to store consent data:', consentError);
      // Don't fail registration if consent storage fails, but log the error
    }

    // Store user's full name and email in Firebase settings
    try {
      const fullName = `${firstName} ${lastName}`.trim();

      const response = await fetch(`${API_URL}/user/name`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({
          name: fullName,
          email: email  // Store email in the email field
        })
      });

      if (!response.ok) {
        throw new Error('Failed to store user name');
      }

    } catch (nameError) {
      console.error('Failed to store user name:', nameError);
      // Don't fail registration if name storage fails, but log the error
    }


    // Track signup in custom analytics
    try {
      await customAnalyticsService.trackDailySignup(user.uid, 'email', {
        hasName: true,
        age: age
      });
    } catch (analyticsError) {
      console.error('Failed to track signup in analytics:', analyticsError);
      // Don't fail registration if analytics fails
    }

    return {
      success: true,
      message: 'Account created successfully',
      redirectTo: '/setup-wizard',
      userId: user.uid,
      consentData: consentData
    };
  } catch (error) {
    console.error('Registration failed:', error);
    throw new Error(error.message || 'Registration failed. Please try again.');
  }
}

/**
 * Calculate age from date of birth
 * @param {string} birthDate - Date of birth in YYYY-MM-DD format
 * @returns {number} Age in years
 */
function calculateAge(birthDate) {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age;
}

/**
 * Google OAuth registration
 * @param {Object} userData - User registration data
 * @param {string} userData.firstName - User's first name (optional for Google auth)
 * @param {string} userData.email - User's email (optional for Google auth)
 * @param {string} userData.dateOfBirth - User's date of birth (optional for Google auth)
 * @param {boolean} userData.agreeToTerms - Combined legal consent (Terms, Privacy, Cookies)
 * @param {boolean} userData.parentalConsent - Parental consent (for users under 13)
 * @param {Function} signUpWithGoogleFunction - Google signup function from AuthContext
 * @returns {Promise<Object>} Registration result
 */
export async function registerWithGoogle(userData, signUpWithGoogleFunction) {
  try {
    // Perform Google authentication
    const result = await signUpWithGoogleFunction();
    const user = result.user;

    if (!user) {
      throw new Error('Google authentication failed');
    }

    // Extract user profile data from Google
    const googleProfile = {
      displayName: user.displayName || userData.firstName || '',
      email: user.email,
      photoURL: user.photoURL || '',
      uid: user.uid
    };


    // Handle age verification and consent for Google users
    let consentData = null;

    // If user provided form data (age verification), use it
    if (userData.dateOfBirth && userData.agreeToTerms) {
      const age = calculateAge(userData.dateOfBirth);

      if (age < 13 && !userData.parentalConsent) {
        throw new Error('Parental consent is required for users under 13 years of age.');
      }

      consentData = {
        termsAccepted: userData.agreeToTerms,
        privacyAcknowledged: userData.agreeToTerms,
        cookiesAccepted: userData.agreeToTerms,
        parentalConsent: age < 13 ? userData.parentalConsent : null,
        analyticsConsent: true,
        marketingConsent: false,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        ipAddress: null,
        age: age,
        dateOfBirth: userData.dateOfBirth,
        authMethod: 'google'
      };
    } else {
      // For Google users without form data, create minimal consent record
      consentData = {
        termsAccepted: true, // Implied by using Google OAuth
        privacyAcknowledged: true,
        cookiesAccepted: true,
        parentalConsent: null, // Cannot determine age without form data
        analyticsConsent: true,
        marketingConsent: false,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        ipAddress: null,
        age: null,
        dateOfBirth: null,
        authMethod: 'google'
      };
    }

    // Store consent data
    try {
      await storeUserConsent(consentData);
    } catch (consentError) {
      console.error('Failed to store consent data:', consentError);
      // Don't fail registration if consent storage fails
    }

    // Store user's display name from Google profile
    // Only store if we have a valid name (not email)
    try {
      const displayName = googleProfile.displayName || userData.firstName || '';

      // Only store the name if it's not empty
      // If empty, user will be prompted for name when they try to create documents
      if (displayName && displayName.trim() !== '') {
        const response = await fetch(`${API_URL}/user/name`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await user.getIdToken()}`
          },
          body: JSON.stringify({ name: displayName.trim() })
        });

        if (!response.ok) {
          throw new Error('Failed to store user name');
        }

      } else {
      }
    } catch (nameError) {
      console.error('Failed to store user name:', nameError);
      // Don't fail registration if name storage fails
    }


    // Track signup in custom analytics
    try {
      await customAnalyticsService.trackDailySignup(user.uid, 'google', {
        hasName: !!googleProfile.displayName,
        age: consentData?.age || null
      });
    } catch (analyticsError) {
      console.error('Failed to track Google signup in analytics:', analyticsError);
      // Don't fail registration if analytics fails
    }

    return {
      success: true,
      message: 'Account created successfully with Google',
      redirectTo: '/setup-wizard',
      userId: user.uid,
      userProfile: googleProfile,
      consentData: consentData
    };
  } catch (error) {
    console.error('Google registration failed:', error);

    // Re-throw Firebase Auth errors as-is for proper error handling
    if (error.code && error.code.startsWith('auth/')) {
      throw error;
    }

    throw new Error(error.message || 'Google sign-up failed. Please try again.');
  }
}

/**
 * Complete Google OAuth registration with auth code
 * @param {string} userId - Pending user ID
 * @param {string} authCode - Google OAuth authorization code
 * @param {Function} loginWithTokenFunction - Login function from AuthContext
 * @returns {Promise<Object>} Completion result
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function completeGoogleRegistration(userId, authCode, loginWithTokenFunction) {
  try {
    /*
    // Complete registration with Google OAuth
    await completeRegistrationWithGoogleOAuth(userId, authCode);

    // Try to create class folders now that we have Google credentials
    try {
      const user = auth.currentUser;
      if (user) {
        const courses = await getUserCourses(user.uid);
        const courseNames = courses.map(course => course.name);

        if (courseNames.length > 0) {
          await createClassFolders(user.uid, courseNames);
        }
      }
    } catch (folderError) {
      console.warn('Failed to create class folders:', folderError);
      // Don't fail registration for this
    }

    return {
      success: true,
      message: 'Registration completed successfully',
      redirectTo: '/dashboard'
    };
    */
    
    // Temporary placeholder
    throw new Error('Google OAuth completion is temporarily disabled.');
  } catch (error) {
    console.error('Error completing Google registration:', error);
    throw new Error(error.message || 'Failed to complete Google registration.');
  }
}

/**
 * Phone number registration - stores data for SMS verification
 * @param {Object} userData - User registration data
 * @param {string} userData.firstName - User's first name
 * @param {string} userData.lastName - User's last name
 * @param {string} userData.phoneNumber - User's phone number
 * @param {string} userData.dateOfBirth - User's date of birth
 * @param {boolean} userData.agreeToTerms - Combined legal consent
 * @param {boolean} userData.parentalConsent - Parental consent (for users under 13)
 * @returns {Promise<Object>} Registration data to pass to SMS verification
 */
export async function preparePhoneRegistration(userData) {
  try {
    const { firstName, lastName, phoneNumber, dateOfBirth, agreeToTerms, parentalConsent } = userData;

    // Validate required consents
    if (!agreeToTerms) {
      throw new Error('You must agree to the Terms of Service, Privacy Policy, and Cookie Policy to create an account.');
    }

    // Calculate age for COPPA compliance
    const age = calculateAge(dateOfBirth);
    if (age < 13 && !parentalConsent) {
      throw new Error('Parental consent is required for users under 13 years of age.');
    }

    // Format phone number to E.164 format (+1XXXXXXXXXX for US)
    const formattedPhone = formatPhoneToE164(phoneNumber);

    // Prepare consent data
    const consentData = {
      termsAccepted: agreeToTerms,
      privacyAcknowledged: agreeToTerms,
      cookiesAccepted: agreeToTerms,
      parentalConsent: age < 13 ? parentalConsent : null,
      analyticsConsent: true,
      marketingConsent: false,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      ipAddress: null,
      age: age,
      dateOfBirth: dateOfBirth
    };

    return {
      success: true,
      userData: {
        firstName,
        lastName,
        phoneNumber: formattedPhone,
        dateOfBirth,
        age,
        consentData
      }
    };
  } catch (error) {
    console.error('Phone registration preparation failed:', error);
    throw new Error(error.message || 'Registration preparation failed. Please try again.');
  }
}

/**
 * Format phone number to E.164 format
 * Handles various formats including autofill formats like "+1 601-586-9615"
 * @param {string} phoneNumber - Phone number in any format
 * @returns {string} Phone number in E.164 format
 */
function formatPhoneToE164(phoneNumber) {
  // Trim whitespace
  let formatted = phoneNumber.trim();

  // If already has country code, clean it up
  if (formatted.startsWith('+')) {
    // Keep the + and remove all other non-digit characters
    formatted = '+' + formatted.substring(1).replace(/\D/g, '');
    return formatted;
  }

  // No country code - remove all non-digits and add +1 (US)
  const digits = formatted.replace(/\D/g, '');

  // Add +1 for US numbers
  if (digits.length === 10) {
    return `+1${digits}`;
  } else if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }

  // Default: add + to whatever digits we have
  return `+${digits}`;
}

/**
 * Validate registration form data
 * @param {Object} formData - Form data to validate
 * @returns {Object} Validation result
 */
export function validateRegistrationForm(formData) {
  const { firstName, phoneNumber, agreeToTerms } = formData;

  if (!firstName || !phoneNumber) {
    return {
      isValid: false,
      error: 'Please fill in all fields'
    };
  }

  if (!agreeToTerms) {
    return {
      isValid: false,
      error: 'Please agree to the Terms & Conditions and Privacy Policy'
    };
  }

  // Basic phone number validation (US format)
  // Accept both 10 digits (without country code) and 11 digits (with country code 1)
  const phoneDigits = phoneNumber.replace(/\D/g, '');
  if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
    return {
      isValid: false,
      error: 'Please enter a valid phone number'
    };
  }

  // If 11 digits, must start with 1 (US country code)
  if (phoneDigits.length === 11 && !phoneDigits.startsWith('1')) {
    return {
      isValid: false,
      error: 'Invalid phone number format'
    };
  }

  return {
    isValid: true
  };
}

/**
 * Google OAuth popup management
 */
export class GoogleOAuthManager {
  /*
  static openAuthPopup(authUrl) {
    const popup = window.open(
      authUrl,
      'google-auth',
      'width=500,height=600,scrollbars=yes,resizable=yes'
    );

    if (!popup) {
      throw new Error('Popup blocked. Please allow popups and try again.');
    }

    return new Promise((resolve, reject) => {
      // Monitor popup
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosed);
          reject(new Error('Google authentication was cancelled.'));
        }
      }, 1000);

      // Listen for messages from popup
      const handleMessage = (event) => {
        if (event.origin !== window.location.origin && event.origin !== 'http://localhost:8000') {
          return;
        }

        if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
          clearInterval(checkClosed);
          window.removeEventListener('message', handleMessage);
          popup.close();
          resolve(event.data.authCode);
        } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
          clearInterval(checkClosed);
          window.removeEventListener('message', handleMessage);
          popup.close();
          reject(new Error(event.data.error));
        }
      };

      window.addEventListener('message', handleMessage);
    });
  }
  */
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  static openAuthPopup(authUrl) {
    // Temporary placeholder
    throw new Error('Google OAuth popup is temporarily disabled.');
  }
}
