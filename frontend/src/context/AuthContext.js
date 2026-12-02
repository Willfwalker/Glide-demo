'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { checkSetupStatus } from '../services/setupService';
import customAnalyticsService from '../services/customAnalyticsService';
import { TEST_MODE_ENABLED, TEST_USER } from '../config/testSchools';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isClient, setIsClient] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [setupStatus, setSetupStatus] = useState(null);
  const [setupLoading, setSetupLoading] = useState(false);
  const [skipAutoSetupCheck, setSkipAutoSetupCheck] = useState(false);
  const [isTestMode] = useState(TEST_MODE_ENABLED);

  // Define auth functions as function declarations for hoisting
  function signup(email, password) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function loginWithToken(token) {
    return signInWithCustomToken(auth, token);
  }

  async function signInWithGoogle() {
    try {
      // Create a custom provider for sign-in that doesn't force consent screen
      const signInProvider = new GoogleAuthProvider();
      // Basic Firebase authentication scopes
      signInProvider.addScope('email');
      signInProvider.addScope('profile');
      // Google Drive API scope for immediate access
      signInProvider.addScope('https://www.googleapis.com/auth/drive.file');
      // NOTE: Calendar scopes are NOT included here - users can grant them separately in Settings
      // Set custom parameters - use select_account for sign-in (no forced consent)
      signInProvider.setCustomParameters({
        prompt: 'select_account', // Allow account selection without forcing consent
        access_type: 'offline' // Request offline access for refresh tokens
      });

      const result = await signInWithPopup(auth, signInProvider);

      // After successful Firebase authentication, extract and store Google OAuth tokens
      if (result.user) {
        try {
          // Extract the OAuth credential from the result
          const credential = GoogleAuthProvider.credentialFromResult(result);

          if (credential && credential.accessToken) {
            // Store the tokens in the backend
            const token = await result.user.getIdToken();
            const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

            const response = await fetch(`${backendUrl}/api/google/store-firebase-tokens`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                accessToken: credential.accessToken,
                // Firebase doesn't always provide refresh token on subsequent logins
                // The backend will handle this appropriately
              })
            });

            if (!response.ok) {
              const errorData = await response.json();
              console.error('Failed to store tokens:', errorData);
              throw new Error('Failed to store Google OAuth tokens');
            }
          }
        } catch (tokenError) {
          // Firebase auth succeeded, tokens can be set up later
        }
      }

      return result;
    } catch (error) {
      console.error('Google sign-in error:', error);
      throw error;
    }
  }

  async function signUpWithGoogle() {
    try {
      // Create a custom provider for sign-up that forces consent screen
      const signUpProvider = new GoogleAuthProvider();
      // Basic Firebase authentication scopes
      signUpProvider.addScope('email');
      signUpProvider.addScope('profile');
      // Google Drive API scope for immediate access
      signUpProvider.addScope('https://www.googleapis.com/auth/drive.file');
      // NOTE: Calendar scopes are NOT included here - users can grant them separately in Settings
      // Set custom parameters - use consent for sign-up to ensure all scopes are granted
      signUpProvider.setCustomParameters({
        prompt: 'consent', // Force consent screen to ensure all scopes are granted
        access_type: 'offline' // Request offline access for refresh tokens
      });

      const result = await signInWithPopup(auth, signUpProvider);

      // After successful Firebase authentication, extract and store Google OAuth tokens
      if (result.user) {
        try {
          // Extract the OAuth credential from the result
          const credential = GoogleAuthProvider.credentialFromResult(result);

          if (credential && credential.accessToken) {
            // Store the tokens in the backend
            const token = await result.user.getIdToken();
            const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

            const response = await fetch(`${backendUrl}/api/google/store-firebase-tokens`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                accessToken: credential.accessToken,
              })
            });

            if (!response.ok) {
              const errorData = await response.json();
              console.error('Failed to store tokens:', errorData);
              throw new Error('Failed to store Google OAuth tokens');
            }
          }
        } catch {
          // Firebase auth succeeded, tokens can be set up later
        }
      }

      return result;
    } catch (error) {
      console.error('Google sign-up error:', error);
      throw error;
    }
  }

  // Check user setup status
  const checkUserSetupStatus = async () => {
    if (!user) {
      setSetupStatus(null);
      return null;
    }

    setSetupLoading(true);
    try {
      const status = await checkSetupStatus();
      setSetupStatus(status);
      return status;
    } catch (error) {
      console.error('Error in checkUserSetupStatus:', error);

      // If it's a network or auth error, don't assume setup is incomplete
      // Keep setupStatus as null so we don't redirect prematurely
      if (error.message.includes('network') || error.message.includes('auth') || error.message.includes('token')) {
        setSetupStatus(null);
        return null;
      }

      // For other errors, assume setup is incomplete
      setSetupStatus({ isSetupComplete: false, error: error.message });
      return { isSetupComplete: false, error: error.message };
    } finally {
      setSetupLoading(false);
    }
  };

  // Check if user needs to complete setup
  const isSetupRequired = () => {
    // Don't require setup if status is still loading or null
    // Only require setup when we have a definitive status that says setup is incomplete
    if (!setupStatus) {
      return false; // Changed from true - don't assume setup is required when status is unknown
    }
    return !setupStatus.isSetupComplete;
  };

  // Phone authentication functions
  async function signInWithPhone(phoneNumber, recaptchaVerifier) {
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
      return confirmationResult;
    } catch (error) {
      console.error('Error signing in with phone:', error);
      throw error;
    }
  }

  async function linkPhoneToAccount(phoneNumber, recaptchaVerifier) {
    try {
      if (!auth.currentUser) {
        throw new Error('No user is currently signed in');
      }

      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
      return confirmationResult;
    } catch (error) {
      console.error('Error linking phone to account:', error);
      throw error;
    }
  }

  async function verifyPhoneCode(confirmationResult, code) {
    try {
      const result = await confirmationResult.confirm(code);
      return result;
    } catch (error) {
      console.error('Error verifying phone code:', error);
      throw error;
    }
  }

  async function logout() {
    // Clear user state
    setUser(null);

    // Clear any cached data by invalidating the cache
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        // Try to clear the Next.js data cache
        const cacheKeys = await window.caches.keys();
        for (const key of cacheKeys) {
          // Only clear caches that might contain user data
          if (key.includes('next-data') || key.includes('api-cache')) {
            await window.caches.delete(key);
          }
        }
      } catch {
        // Cache clearing is non-critical
      }
    }

    // Sign out from Firebase
    await signOut(auth);
  }

  useEffect(() => {
    // Set client flag immediately to prevent hydration mismatch
    setIsClient(true);

    // TEST MODE: Skip Firebase auth entirely, use test user
    if (isTestMode) {
      setUser(TEST_USER);
      setSetupStatus({ isSetupComplete: true }); // Skip setup wizard in test mode
      setLoading(false);
      setIsInitialized(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          emailVerified: user.emailVerified,
          providerData: user.providerData
        });

        // Track daily login asynchronously (non-blocking)
        // This runs in the background and won't affect user experience
        customAnalyticsService.trackDailyLogin(user.uid, {
          email: user.email,
          displayName: user.displayName,
          emailVerified: user.emailVerified,
          authProvider: user.providerData[0]?.providerId || 'unknown'
        }).catch(error => {
          // Silently log errors - analytics failures shouldn't affect auth
          console.error('[Auth] Failed to track daily login:', error);
        });
      } else {
        setUser(null);
        setSetupStatus(null);
        // Reset analytics cache on logout
        customAnalyticsService.resetCache();
      }
      setLoading(false);
      setIsInitialized(true);
    });

    return () => unsubscribe();
  }, [isTestMode]);

  // Check setup status when user changes (skip in test mode)
  useEffect(() => {
    if (isTestMode) return; // Skip setup check in test mode
    if (user && isInitialized && !skipAutoSetupCheck) {
      // Add a small delay to ensure the user's token is ready
      setTimeout(() => {
        checkUserSetupStatus();
      }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isInitialized, skipAutoSetupCheck, isTestMode]);

  // Helper function to check if user has Google Drive access
  async function checkGoogleDriveAccess() {
    if (!user) return false;

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return false;
      const token = await currentUser.getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await fetch(`${backendUrl}/api/google/oauth-status`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.success && data.hasTokens && !data.isExpired;
    } catch (error) {
      console.error('Error checking Google Drive access:', error);
      return false;
    }
  }

  // Provide immediate context value to prevent flashes
  const contextValue = {
    user,
    login,
    signup,
    logout,
    loginWithToken,
    signInWithGoogle,
    signUpWithGoogle,
    signInWithPhone,
    linkPhoneToAccount,
    verifyPhoneCode,
    checkGoogleDriveAccess,
    loading: !isClient || loading,
    isInitialized,
    setupStatus,
    setupLoading,
    checkUserSetupStatus,
    isSetupRequired,
    setSkipAutoSetupCheck,
    isTestMode
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
