'use client';

/**
 * LoginForm Component - Frontend form UI for user login
 * Handles form state, validation, and user interactions
 * Supports both password and SMS code authentication
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default function LoginForm({
  onSubmit,
  onGoogleSignIn,
  onSmsLogin,
  loading = false,
  error = ''
}) {
  const [loginMethod, setLoginMethod] = useState('phone'); // 'phone' or 'email'
  const [formData, setFormData] = useState({
    phoneNumber: '',
    email: '',
    password: '',
    smsCode: ''
  });
  const [smsCodeSent, setSmsCodeSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (loginMethod === 'phone') {
      // Phone login - always use SMS code
      onSmsLogin({
        phoneNumber: formData.phoneNumber,
        smsCode: formData.smsCode
      });
    } else {
      // Email + password login
      onSubmit({ ...formData, loginMethod });
    }
  };

  const handleGetCode = async () => {
    if (!formData.phoneNumber) {
      return;
    }

    // Trigger SMS code sending
    if (onSmsLogin) {
      await onSmsLogin({
        phoneNumber: formData.phoneNumber,
        requestCode: true
      });
      setSmsCodeSent(true);
      setResendTimer(60);
    }
  };

  const handleGoogleClick = () => {
    onGoogleSignIn();
  };

  const toggleLoginMethod = () => {
    setLoginMethod(prev => prev === 'phone' ? 'email' : 'phone');
    setSmsCodeSent(false);
    setFormData({
      phoneNumber: '',
      email: '',
      password: '',
      smsCode: ''
    });
  };

  // Countdown timer for resend
  React.useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  return (
    <div className="min-h-screen bg-[var(--light-grey)] flex justify-center items-center px-4 py-8">
      <div className="w-full max-w-xl">
        {/* Blue Header Section */}
        <div className="bg-[var(--glide-blue)] rounded-t-2xl px-8 py-8 relative">
          {/* Register Link */}
          <div className="absolute top-8 right-8">
            <Link
              href="/register"
              className="text-white hover:text-gray-200 text-sm font-medium transition-colors"
            >
              Register
            </Link>
          </div>

          {/* Header Content */}
          <div className="text-left text-white pt-4">
            <h1 className="text-3xl font-bold mb-4">Welcome Back</h1>
            <p className="text-lg opacity-90 leading-relaxed">
              Sign in to your account and continue your academic journey
            </p>
          </div>
        </div>

        {/* Form Section */}
        <div className="bg-[var(--card)] rounded-b-2xl shadow-lg px-8 py-12">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-700 mb-6">
              {error}
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Login Method Toggle */}
            <div className="flex justify-center mb-4">
              <div className="inline-flex rounded-lg border border-[var(--border)] p-1">
                <button
                  type="button"
                  onClick={() => loginMethod === 'email' && toggleLoginMethod()}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    loginMethod === 'phone'
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
                  }`}
                >
                  Phone Number
                </button>
                <button
                  type="button"
                  onClick={() => loginMethod === 'phone' && toggleLoginMethod()}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    loginMethod === 'email'
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
                  }`}
                >
                  Email
                </button>
              </div>
            </div>

            {/* Phone Number or Email */}
            {loginMethod === 'phone' ? (
              <div>
                <label htmlFor="phoneNumber" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Phone Number
                </label>
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={formData.phoneNumber}
                  onChange={(e) => {
                    let value = e.target.value;

                    // Extract only digits after any prefix
                    let digits = value.replace(/\D/g, '');

                    // Remove leading 1 if present (country code)
                    if (digits.startsWith('1')) {
                      digits = digits.substring(1);
                    }

                    // Limit to 10 digits
                    digits = digits.substring(0, 10);

                    // Format as +1 (xxx)-xxx-xxxx
                    let formatted = '+1';
                    if (digits.length > 0) {
                      formatted += ' (';
                      formatted += digits.substring(0, 3);
                      if (digits.length > 3) {
                        formatted += ')-';
                        formatted += digits.substring(3, 6);
                        if (digits.length > 6) {
                          formatted += '-';
                          formatted += digits.substring(6, 10);
                        }
                      }
                    }

                    handleInputChange('phoneNumber', formatted);
                  }}
                  onFocus={(e) => {
                    // Initialize with +1 if empty
                    if (!formData.phoneNumber) {
                      handleInputChange('phoneNumber', '+1');
                    }
                  }}
                  className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                  placeholder="+1 (555)-123-4567"
                  disabled={loading}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                  placeholder="john.doe@gmail.com"
                  disabled={loading}
                />
              </div>
            )}

            {/* Password or SMS Code */}
            {loginMethod === 'phone' ? (
              /* SMS Code Input for Phone Login */
              <div>
                <label htmlFor="smsCode" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Verification Code
                </label>

                {!smsCodeSent ? (
                  <button
                    type="button"
                    onClick={handleGetCode}
                    disabled={loading || !formData.phoneNumber}
                    className="w-full bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? 'Sending Code...' : 'Get Verification Code'}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <input
                      id="smsCode"
                      name="smsCode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={formData.smsCode}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '');
                        handleInputChange('smsCode', value);
                      }}
                      className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm text-center tracking-widest font-semibold focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                      placeholder="000000"
                      disabled={loading}
                      autoFocus
                    />
                    <div className="text-center">
                      {resendTimer > 0 ? (
                        <p className="text-xs text-[var(--secondary-color)]">
                          Resend code in {resendTimer}s
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={handleGetCode}
                          disabled={loading}
                          className="text-xs text-[var(--glide-blue)] hover:text-[var(--blue-accent-hover)] transition-colors disabled:opacity-50"
                        >
                          Resend Code
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Password Input for Email Login */
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                  placeholder="Enter your password"
                  disabled={loading}
                />
              </div>
            )}

            {/* Sign In Button */}
            {(loginMethod === 'email' || smsCodeSent) && (
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[var(--primary-color)] hover:bg-[#0f172a] text-white font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            )}
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center">
            <div className="flex-1 border-t border-[var(--border)]"></div>
            <span className="px-4 text-sm text-[var(--secondary-color)]">or</span>
            <div className="flex-1 border-t border-[var(--border)]"></div>
          </div>

          {/* Google Sign In Button */}
          <button
            onClick={handleGoogleClick}
            disabled={loading}
            className="w-full bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--primary-color)] font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>{loading ? 'Signing In...' : 'Continue with Google'}</span>
          </button>

          {/* Register Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-[var(--secondary-color)]">
              Don't have an account?{' '}
              <Link
                href="/register"
                className="font-medium text-[var(--glide-blue)] hover:text-[var(--blue-accent-hover)] transition-colors"
              >
                Create one here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
