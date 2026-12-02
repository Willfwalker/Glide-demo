'use client';

import React, { useState, useEffect } from 'react';
import { X, ExternalLink, AlertCircle } from 'lucide-react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { getIdToken } from '@/services/api';
import { auth } from '../../config/firebase';
import { getUserName, storeUserName } from '../../services/userNameService';

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

export default function GoogleAuthModal({
  isOpen,
  onClose,
  onSuccess,
  title = "Google Authentication Required",
  description = "To access your Google Docs content, please authenticate with Google."
}: GoogleAuthModalProps) {
  const { user } = useTypedAuth();
  const [authUrl, setAuthUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [userName, setUserName] = useState<string>('');
  const [needsName, setNeedsName] = useState<boolean>(false);
  const [checkingName, setCheckingName] = useState<boolean>(true);

  // Check if user has a name when modal opens
  useEffect(() => {
    const checkUserName = async () => {
      if (isOpen && user) {
        setCheckingName(true);
        try {
          const existingName = await getUserName();

          // Check if the name exists and is not an email address
          // Email pattern: contains @ symbol
          const isEmail = existingName && existingName.includes('@');

          if (existingName && existingName.trim() !== '' && !isEmail) {
            // Valid name found
            setUserName(existingName);
            setNeedsName(false);
          } else {
            // No name or name is an email - prompt for real name
            setUserName('');
            setNeedsName(true);
          }
        } catch (error) {
          console.error('Error checking user name:', error);
          setNeedsName(true);
        } finally {
          setCheckingName(false);
        }
      }
    };

    checkUserName();
  }, [isOpen, user]);

  // Get auth URL when modal opens
  useEffect(() => {
    if (isOpen && user) {
      getAuthUrl();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user]);

  // Listen for auth completion
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin.replace('3000', '3001')) {
        return;
      }

      if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
        setIsAuthenticating(true);
        
        try {
          // Process the auth code
          await processAuthCode(event.data.code);
          setIsAuthenticating(false);
          onSuccess();
          onClose();
        } catch (error) {
          console.error('Error processing auth code:', error);
          setError('Failed to complete authentication. Please try again.');
          setIsAuthenticating(false);
        }
      } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
        console.error('Google auth error:', event.data.error);
        setError('Authentication failed. Please try again.');
        setIsAuthenticating(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSuccess, onClose]);

  const getAuthUrl = async () => {
    try {
      setLoading(true);
      setError('');

      const token = await getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      const response = await fetch(`${backendUrl}/api/google/auth-url`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to get authentication URL');
      }

      const data = await response.json();
      setAuthUrl(data.authUrl);
    } catch (error) {
      console.error('Error getting auth URL:', error);
      setError('Failed to prepare authentication. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const processAuthCode = async (code: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('User not authenticated');
    }
    const token = await currentUser.getIdToken();
    const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

    // Check if this user signed up with Google initially
    const isGoogleUser = currentUser.providerData.some(
      provider => provider.providerId === 'google.com'
    );

    // If user didn't sign up with Google initially, treat this as a sign-up flow
    // to ensure proper token handling and scope validation
    const isSignUpFlow = !isGoogleUser;

    const response = await fetch(`${backendUrl}/api/google/oauth-callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        code,
        isSignUpFlow: isSignUpFlow
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to complete authentication');
    }

    return response.json();
  };

  const handleAuthClick = async () => {
    if (!authUrl) return;

    // If user needs to provide a name, validate it first
    if (needsName) {
      if (!userName || userName.trim() === '') {
        setError('Please enter your name before continuing.');
        return;
      }

      // Store the name before proceeding with auth
      try {
        await storeUserName(userName.trim());
        setNeedsName(false);
      } catch (error) {
        console.error('Error storing user name:', error);
        setError('Failed to save your name. Please try again.');
        return;
      }
    }

    const popup = window.open(
      authUrl,
      'google-auth',
      'width=600,height=700,scrollbars=yes,resizable=yes'
    );

    setIsAuthenticating(true);

    // Check if popup was closed manually
    const checkClosed = setInterval(() => {
      if (popup?.closed) {
        clearInterval(checkClosed);
        setIsAuthenticating(false);
      }
    }, 1000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-[var(--card)] rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
          <button
            onClick={onClose}
            className="text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-[var(--text-secondary)] mb-6">{description}</p>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-center">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          )}

          {isAuthenticating && (
            <div className="mb-4 p-3 bg-[var(--glide-blue-10)] border border-[var(--glide-blue)] rounded-md flex items-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[var(--glide-blue)] mr-2"></div>
              <span className="text-[var(--glide-blue)] text-sm">Completing authentication...</span>
            </div>
          )}

          {/* Name input field if user doesn't have a name */}
          {needsName && !checkingName && (
            <div className="mb-6">
              <label htmlFor="userName" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Your Name <span className="text-red-500">*</span>
              </label>
              <input
                id="userName"
                type="text"
                value={userName}
                onChange={(e) => {
                  setUserName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter your full name"
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--input)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                disabled={loading || isAuthenticating}
                maxLength={50}
              />
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                We need your name to personalize your documents and templates.
              </p>
            </div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleAuthClick}
              disabled={loading || !authUrl || isAuthenticating || checkingName}
              className="w-full bg-[var(--glide-blue)] text-white py-3 px-4 rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center space-x-2"
            >
              {loading || checkingName ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Preparing...</span>
                </>
              ) : isAuthenticating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-4 h-4" />
                  <span>{needsName ? 'Continue to Google Authentication' : 'Authenticate with Google'}</span>
                </>
              )}
            </button>

            <div className="text-xs text-[var(--text-secondary)] text-center">
              This will open a new window to authenticate with Google.
              Please complete the authentication and return to this page.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
