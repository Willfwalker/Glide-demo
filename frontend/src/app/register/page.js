'use client';

/**
 * Register Page - Main registration page orchestrator
 * Coordinates between the RegisterForm component and registerService
 *
 * Architecture:
 * - RegisterForm.jsx: Pure UI component for the form
 * - registerService.js: Backend API logic and validation
 * - page.js: Main orchestrator that connects UI and backend
 */

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import RegisterForm from './RegisterForm';
import { SmsVerificationStep } from '../setup-wizard/components/SmsVerificationStep';
import {
  registerWithGoogle,
  validateRegistrationForm,
  preparePhoneRegistration
} from './registerService';
import { getAuthErrorMessage, isUserCancellation, logAuthError } from '../../utils/authErrors';
import { storeUserConsent } from '../../services/api';
import customAnalyticsService from '../../services/customAnalyticsService';
import { referralService } from '@/services/referralService';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

function RegisterContent() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registrationStep, setRegistrationStep] = useState('form'); // 'form', 'sms-verification'
  const [pendingUserData, setPendingUserData] = useState(null);

  const { signUpWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Track referral code from URL on page load
  useEffect(() => {
    const refCode = searchParams?.get('ref');

    if (refCode && typeof window !== 'undefined') {
      // Check if we already have this referral code in localStorage
      const existingSession = localStorage.getItem('referral_session');
      if (existingSession) {
        const parsed = JSON.parse(existingSession);
        if (parsed.code === refCode) {
          return;
        }
      }

      // Track new referral click
      referralService.trackClick(refCode)
        .then(({ sessionId }) => {
          localStorage.setItem('referral_session', JSON.stringify({
            code: refCode,
            sessionId,
            timestamp: Date.now()
          }));
        })
        .catch(err => {
          console.error('Failed to track referral click:', err);
        });
    }
  }, [searchParams]);

  // Handle form submission - prepare for SMS verification
  const handleFormSubmit = async (formData) => {
    try {
      setError('');
      setLoading(true);

      // If user manually entered a referral code, track it
      if (formData.referralCode && formData.referralCode.trim()) {
        const refCode = formData.referralCode.trim();

        // Track referral click if not already tracked
        try {
          const { sessionId } = await referralService.trackClick(refCode);
          localStorage.setItem('referral_session', JSON.stringify({
            code: refCode,
            sessionId,
            timestamp: Date.now(),
            source: 'manual_entry'
          }));
        } catch (refError) {
          console.error('Failed to track manual referral code:', refError);
          // Don't block registration if referral tracking fails
        }
      }

      // Validate form data
      const validation = validateRegistrationForm(formData);
      if (!validation.isValid) {
        setError(validation.error);
        return;
      }

      // Prepare phone registration data
      const result = await preparePhoneRegistration(formData);

      if (result.success) {
        // Store the user data for after SMS verification
        setPendingUserData(result.userData);
        // Move to SMS verification step
        setRegistrationStep('sms-verification');
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle SMS verification completion - user is now authenticated via phone
  const handleSmsVerified = async (verificationResult) => {
    try {
      setError('');
      setLoading(true);

      if (!pendingUserData) {
        throw new Error('No pending registration data');
      }

      const { firstName, lastName, phoneNumber, consentData, age } = pendingUserData;

      // Get the user from the verification result (phone-authenticated user)
      const user = verificationResult.user;

      // Store consent data
      try {
        await storeUserConsent(consentData);
      } catch (consentError) {
        console.error('Failed to store consent data:', consentError);
      }

      // Store user's full name and phone number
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
            phoneNumber: phoneNumber
          })
        });

        if (!response.ok) {
          throw new Error('Failed to store user data');
        }

      } catch (nameError) {
        console.error('Failed to store user data:', nameError);
      }

      // Track signup in custom analytics
      try {
        await customAnalyticsService.trackDailySignup(user.uid, 'phone', {
          hasName: true,
          age: age
        });
      } catch (analyticsError) {
        console.error('Failed to track signup in analytics:', analyticsError);
      }


      // Redirect to setup wizard
      router.push('/setup-wizard');
    } catch (error) {
      console.error('Registration completion failed:', error);
      setError(error.message || 'Failed to complete registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Google sign-up
  const handleGoogleSignUp = async (formData) => {
    try {
      setError('');
      setLoading(true);

      // Attempt Google registration
      const result = await registerWithGoogle(formData, signUpWithGoogle);

      if (result.success) {
        router.push(result.redirectTo);
      }
    } catch (error) {
      logAuthError('Google Sign Up', error);

      // Don't show error for user cancellation
      if (isUserCancellation(error)) {
        return;
      }

      const errorMessage = getAuthErrorMessage(error);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Render different steps based on registration progress
  if (registrationStep === 'sms-verification' && pendingUserData) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)] flex justify-center items-center px-4 py-8">
        <div className="w-full max-w-xl bg-[var(--card)] rounded-2xl shadow-lg px-8 py-12">
          {error && (
            <div className="mb-6 rounded-md bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}
          <SmsVerificationStep
            phoneNumber={pendingUserData.phoneNumber}
            onVerified={handleSmsVerified}
            onBack={() => {
              setRegistrationStep('form');
              setPendingUserData(null);
            }}
            isGoogleUser={false}
          />
        </div>
      </div>
    );
  }

  return (
    <RegisterForm
      onSubmit={handleFormSubmit}
      onGoogleSignUp={handleGoogleSignUp}
      loading={loading}
      error={error}
    />
  );
}

export default function Register() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--light-grey)] flex justify-center items-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
        </div>
      </div>
    }>
      <RegisterContent />
    </Suspense>
  );
}
