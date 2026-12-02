'use client';

/**
 * SmsVerificationStep Component - SMS verification using Twilio
 * Handles sending and verifying SMS codes for phone number authentication
 */

import { useState, useEffect, useRef } from 'react';
import { Phone, Shield, ArrowRight, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { getAuth, signInWithCustomToken } from 'firebase/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const auth = getAuth();

// Dev mode bypass for testing
const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export function SmsVerificationStep({
  phoneNumber,
  onVerified,
  onBack,
  isGoogleUser = false
}) {
  const [verificationCode, setVerificationCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [formattedPhone, setFormattedPhone] = useState('');

  const inputRefs = useRef([]);

  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Send SMS code via Twilio
  const sendVerificationCode = async () => {
    try {
      setLoading(true);
      setError('');

      // DEV MODE: Skip actual SMS sending
      if (DEV_MODE) {
        setFormattedPhone(phoneNumber);
        setCodeSent(true);
        setResendTimer(60);
        setLoading(false);
        return;
      }

      // Parse phone number intelligently to handle various formats
      let parsedPhone = phoneNumber.trim();

      // If already has country code, use as is
      if (parsedPhone.startsWith('+')) {
        // Just remove any non-digit characters except the leading +
        parsedPhone = '+' + parsedPhone.substring(1).replace(/\D/g, '');
      } else {
        // No country code - assume US and add +1
        const phoneDigits = parsedPhone.replace(/\D/g, '');
        parsedPhone = `+1${phoneDigits}`;
      }

      setFormattedPhone(parsedPhone);

      const response = await fetch(`${API_URL}/auth/send-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phoneNumber: parsedPhone }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send verification code');
      }

      const data = await response.json();

      setCodeSent(true);
      setResendTimer(60); // 60 second cooldown
    } catch (error) {
      console.error('Error sending SMS code:', error);

      let errorMessage = 'Failed to send verification code. Please try again.';

      if (error.message.includes('E.164')) {
        errorMessage = 'Invalid phone number format. Please include country code (e.g., +1 for US)';
      } else if (error.message) {
        errorMessage = error.message;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Handle code input
  const handleCodeInput = (index, value) => {
    // Only allow digits
    if (value && !/^\d$/.test(value)) return;

    const newCode = [...verificationCode];
    newCode[index] = value;
    setVerificationCode(newCode);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-verify when all digits are entered
    if (newCode.every(digit => digit !== '') && !loading) {
      verifyCode(newCode.join(''));
    }
  };

  // Handle backspace
  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !verificationCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Verify the code via Twilio
  const verifyCode = async (code) => {
    try {
      setLoading(true);
      setError('');


      // DEV MODE: Log but still call backend (backend will skip Twilio but create real user)
      if (DEV_MODE) {
      }

      // Get current user if this is a Google user linking their phone
      const currentUser = auth.currentUser;
      const requestBody = { phoneNumber: formattedPhone, code };

      // If user is already signed in (Google user), include their UID
      if (isGoogleUser && currentUser) {
        requestBody.existingUid = currentUser.uid;
      }

      // Step 1: Verify with backend (which uses Twilio)
      const response = await fetch(`${API_URL}/auth/verify-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.error || 'Verification failed';

        // If phone number is already registered, redirect back to phone input
        if (errorMessage.includes('already registered')) {
          setError(errorMessage);
          setLoading(false);

          // Show error for 3 seconds, then go back to phone input
          setTimeout(() => {
            if (onBack) {
              onBack();
            }
          }, 3000);
          return;
        }

        throw new Error(errorMessage);
      }

      const { customToken, uid, isNewUser } = await response.json();

      // Step 2: For phone-only users, sign in with custom token
      // For Google users, they're already signed in, so skip this step
      let userCredential;
      if (!isGoogleUser) {
        userCredential = await signInWithCustomToken(auth, customToken);
      } else {
        userCredential = { user: auth.currentUser };
      }

      // Call the onVerified callback
      onVerified({
        user: userCredential.user,
        uid,
        isNewUser,
      });
    } catch (error) {
      console.error('Error verifying code:', error);
      setError(error.message || 'Invalid verification code. Please try again.');
      setVerificationCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // Resend code
  const handleResend = async () => {
    if (resendTimer > 0) return;

    setVerificationCode(['', '', '', '', '', '']);
    setCodeSent(false);
    await sendVerificationCode();
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-4">
          <Shield className="w-8 h-8 text-[var(--glide-blue)]" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-2">
          Verify Your Phone Number
        </h2>
        <p className="text-[var(--secondary-color)]">
          {codeSent
            ? `We sent a 6-digit code to ${phoneNumber}`
            : `We'll send a verification code to ${phoneNumber}`
          }
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>
        </div>
      )}

      {!codeSent ? (
        /* Send Code Button */
        <div className="space-y-4">
          <button
            onClick={sendVerificationCode}
            disabled={loading}
            className="w-full bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-6 rounded-2xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            {loading ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Sending Code...</span>
              </>
            ) : (
              <>
                <Phone className="w-5 h-5" />
                <span>Send Verification Code</span>
              </>
            )}
          </button>

          {onBack && (
            <button
              onClick={onBack}
              className="w-full text-[var(--secondary-color)] hover:text-[var(--primary-color)] font-medium py-3 transition-colors"
            >
              Back
            </button>
          )}
        </div>
      ) : (
        /* Code Input */
        <div className="space-y-6 w-full overflow-hidden">
          {/* 6-Digit Code Input */}
          <div className="flex justify-center gap-2 max-w-full mx-auto" style={{ maxWidth: '360px' }}>
            {verificationCode.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleCodeInput(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                disabled={loading}
                className="w-12 h-14 text-center text-2xl font-semibold border-2 border-[var(--border)] rounded-lg focus:border-[var(--glide-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                autoFocus={index === 0}
              />
            ))}
          </div>

          {/* Resend Code */}
          <div className="text-center">
            {resendTimer > 0 ? (
              <p className="text-sm text-[var(--secondary-color)]">
                Resend code in {resendTimer}s
              </p>
            ) : (
              <button
                onClick={handleResend}
                disabled={loading}
                className="text-sm text-[var(--glide-blue)] hover:text-[var(--blue-accent-hover)] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Resend Code
              </button>
            )}
          </div>

          {/* Loading State */}
          {loading && (
            <div className="text-center">
              <div className="inline-flex items-center space-x-2 text-[var(--secondary-color)]">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span className="text-sm">Verifying...</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
