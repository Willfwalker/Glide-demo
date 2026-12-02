'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import LoginForm from './LoginForm';
import { getAuthErrorMessage, isUserCancellation, logAuthError } from '../../utils/authErrors';
import { checkSetupStatus } from '../../services/setupService';
import { getAuth, signInWithCustomToken } from 'firebase/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const auth = getAuth();

/**
 * Fire-and-forget prefetch of user data on login.
 * Starts syncing Canvas data to Firestore immediately after auth,
 * so by the time the user lands on the dashboard, data is already cached.
 */
const prefetchUserData = async (user) => {
  try {
    const token = await user.getIdToken();
    fetch(`${API_URL}/sync-firestore`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    }).catch(() => {
      // Silently fail - this is just a prefetch optimization
    });
  } catch {
    // Silently fail - don't block login flow
  }
};

function LoginContent() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');

  const { login, signInWithGoogle, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Get redirect URL from query params, default to dashboard
  const redirectUrl = searchParams.get('redirect') || '/dashboard';

  // If user is already logged in, redirect them
  useEffect(() => {
    if (user) {
      router.push(redirectUrl);
    }
  }, [user, router, redirectUrl]);

  const handleFormSubmit = async (formData) => {
    try {
      setError('');
      setLoading(true);

      const { loginMethod, email, password } = formData;

      // Only email + password login uses this handler
      // Phone login uses handleSmsLogin
      if (loginMethod === 'email') {
        if (!email || !password) {
          setError('Please enter both email and password');
          return;
        }

        await login(email, password);
        // Start prefetching data in background (fire-and-forget)
        if (auth.currentUser) {
          prefetchUserData(auth.currentUser);
        }
      } else {
        setError('Phone login requires SMS verification');
        return;
      }

      // Check setup status after successful login
      try {
        const setupStatus = await checkSetupStatus();

        if (setupStatus.isSetupComplete) {
          router.push(redirectUrl);
        } else {
          router.push('/setup-wizard');
        }
      } catch (setupError) {
        console.error('Error checking setup status:', setupError);
        router.push(redirectUrl);
      }
    } catch (err) {
      setError('Failed to log in: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleSmsLogin = async (data) => {
    try {
      setError('');
      setLoading(true);

      if (data.requestCode) {
        // Send SMS code via Twilio
        // Parse phone number intelligently to handle various formats
        let formattedPhone = data.phoneNumber.trim();

        // If already has country code, use as is
        if (formattedPhone.startsWith('+')) {
          // Just remove any non-digit characters except the leading +
          formattedPhone = '+' + formattedPhone.substring(1).replace(/\D/g, '');
        } else {
          // No country code - assume US and add +1
          const phoneDigits = formattedPhone.replace(/\D/g, '');
          formattedPhone = `+1${phoneDigits}`;
        }

        setPhoneNumber(formattedPhone);


        const response = await fetch(`${API_URL}/auth/send-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ phoneNumber: formattedPhone }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to send verification code');
        }

        const responseData = await response.json();

        setCodeSent(true);
      } else if (data.smsCode) {
        // Verify SMS code via Twilio
        if (!phoneNumber) {
          setError('Please request a verification code first');
          return;
        }


        const response = await fetch(`${API_URL}/auth/verify-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ phoneNumber, code: data.smsCode }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Verification failed');
        }

        const { customToken, uid } = await response.json();

        // Sign in to Firebase with custom token
        await signInWithCustomToken(auth, customToken);

        // Start prefetching data in background (fire-and-forget)
        if (auth.currentUser) {
          prefetchUserData(auth.currentUser);
        }

        // Check setup status after successful login
        try {
          const setupStatus = await checkSetupStatus();

          if (setupStatus.isSetupComplete) {
            router.push(redirectUrl);
          } else {
            router.push('/setup-wizard');
          }
        } catch (setupError) {
          console.error('Error checking setup status:', setupError);
          router.push(redirectUrl);
        }
      }
    } catch (err) {
      console.error('SMS login error:', err);

      let errorMessage = 'Failed to send verification code. Please try again.';

      if (err.message.includes('E.164')) {
        errorMessage = 'Invalid phone number format. Please include country code (e.g., +1 for US)';
      } else if (err.message.includes('Invalid or expired')) {
        errorMessage = 'Invalid or expired verification code. Please try again.';
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setError('');
      setLoading(true);

      const result = await signInWithGoogle();

      if (result.user) {

        // Start prefetching data in background (fire-and-forget)
        prefetchUserData(result.user);

        // Check setup status after successful login
        try {
          const setupStatus = await checkSetupStatus();

          if (setupStatus.isSetupComplete) {
            // User has completed setup, redirect to intended destination
            router.push(redirectUrl);
          } else {
            // User needs to complete setup, redirect to setup wizard
            router.push('/setup-wizard');
          }
        } catch (setupError) {
          console.error('Error checking setup status:', setupError);
          // If we can't check setup status, assume setup is required
          router.push('/setup-wizard');
        }
      }
    } catch (err) {
      logAuthError('Google Sign In', err);

      // Don't show error for user cancellation
      if (isUserCancellation(err)) {
        return;
      }

      const errorMessage = getAuthErrorMessage(err);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginForm
      onSubmit={handleFormSubmit}
      onGoogleSignIn={handleGoogleSignIn}
      onSmsLogin={handleSmsLogin}
      loading={loading}
      error={error}
      codeSent={codeSent}
    />
  );
}

export default function Login() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
