'use client';

/**
 * RegisterForm Component - Frontend form UI for user registration
 * Handles form state, validation, and user interactions
 */

import { useState } from 'react';
import Link from 'next/link';

export default function RegisterForm({
  onSubmit,
  onGoogleSignUp,
  loading = false,
  error = ''
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    dateOfBirth: '',
    referralCode: '',
    agreeToTerms: false,
    parentalConsent: false
  });

  const [showParentalConsent, setShowParentalConsent] = useState(false);
  const [userAge, setUserAge] = useState(null);

  const calculateAge = (birthDate) => {
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }

    return age;
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Handle age verification for COPPA compliance
    if (field === 'dateOfBirth' && value) {
      const age = calculateAge(value);
      setUserAge(age);

      if (age < 13) {
        setShowParentalConsent(true);
      } else {
        setShowParentalConsent(false);
        setFormData(prev => ({ ...prev, parentalConsent: false }));
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Validate required consents
    if (!formData.agreeToTerms) {
      alert('Please agree to the Terms of Service, Privacy Policy, and Cookie Policy to continue.');
      return;
    }

    // Check parental consent for users under 13
    if (showParentalConsent && !formData.parentalConsent) {
      alert('Parental consent is required for users under 13 years of age.');
      return;
    }

    onSubmit(formData);
  };

  const handleGoogleClick = () => {
    // For Google signup, we only need consent if age verification was done
    if (showParentalConsent && !formData.parentalConsent) {
      alert('Parental consent is required for users under 13 years of age.');
      return;
    }

    // If user filled out the form, validate consent
    if (formData.dateOfBirth && !formData.agreeToTerms) {
      alert('Please agree to the Terms of Service, Privacy Policy, and Cookie Policy to continue.');
      return;
    }

    onGoogleSignUp(formData);
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)] flex justify-center items-center px-4 py-8">
      <div className="w-full max-w-xl">
        {/* Blue Header Section */}
        <div className="bg-[var(--glide-blue)] rounded-t-2xl px-8 py-8 relative">
          {/* Sign In Link */}
          <div className="absolute top-8 right-8">
            <Link
              href="/login"
              className="text-white hover:text-gray-200 text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
          </div>

          {/* Header Content */}
          <div className="text-left text-white pt-4">
            <h1 className="text-3xl font-bold mb-4">Create Account</h1>
            <p className="text-lg opacity-90 leading-relaxed">
              Get started with your academic journey and unlock powerful tools for research and collaboration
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

          {loading && (
            <div className="rounded-md bg-blue-50 p-4 text-sm text-blue-700 mb-6">
              <div className="flex items-center mb-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-700 mr-2"></div>
                <span className="font-medium">Creating your account...</span>
              </div>
              <p className="text-xs text-blue-600 ml-6">
                This may take a few moments while we finish setting up your account. Please keep this tab open.
              </p>
            </div>
          )}

          {/*
          Original Google OAuth status messages (commented out - uncomment when enabling Google OAuth):

          {registrationStep === 'google-auth' && (
            <div className="rounded-md bg-blue-50 p-4 text-sm text-blue-700 mb-6">
              <div className="flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-700 mr-2"></div>
                <span>Please complete Google Workspace authentication in the popup window...</span>
              </div>
            </div>
          )}

          {registrationStep === 'completing' && (
            <div className="rounded-md bg-green-50 p-4 text-sm text-green-700 mb-6">
              <div className="flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-700 mr-2"></div>
                <span>Completing registration with Google Workspace permissions...</span>
              </div>
            </div>
          )}
          */}

          {/* Google Sign Up Button - Moved to top */}
          <button
            onClick={handleGoogleClick}
            disabled={loading}
            className="w-full bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--primary-color)] font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center space-x-2 mb-6"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>Sign up with Google</span>
          </button>

          {/* Divider */}
          <div className="my-6 flex items-center">
            <div className="flex-1 border-t border-[var(--border)]"></div>
            <span className="px-4 text-sm text-[var(--secondary-color)]">or</span>
            <div className="flex-1 border-t border-[var(--border)]"></div>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* First Name and Last Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* First Name */}
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  First Name
                </label>
                <input
                  id="firstName"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  required
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                  placeholder="John"
                  disabled={loading}
                />
              </div>

              {/* Last Name */}
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Last Name
                </label>
                <input
                  id="lastName"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  required
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                  placeholder="Doe"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Phone Number */}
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

            {/* Date of Birth for Age Verification */}
            <div>
              <label htmlFor="dateOfBirth" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                Date of Birth
                <span className="text-xs text-[var(--secondary-color)] ml-2">(Required for COPPA compliance)</span>
              </label>
              <input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                required
                value={formData.dateOfBirth}
                onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                className="w-full rounded-md border border-[var(--border)] px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                disabled={loading}
                max={new Date().toISOString().split('T')[0]} // Prevent future dates
              />
              {userAge !== null && (
                <p className="text-xs text-[var(--secondary-color)] mt-1">
                  Age: {userAge} years old
                  {userAge < 13 && <span className="text-orange-600 font-medium"> - Parental consent required</span>}
                  {userAge >= 13 && userAge < 18 && <span className="text-blue-600 font-medium"> - Minor account</span>}
                </p>
              )}
            </div>

            {/* Referral Code (Optional) */}
            <div>
              <label htmlFor="referralCode" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                Referral Code
                <span className="text-xs text-[var(--secondary-color)] ml-2">(Optional - Get 50 bonus tokens)</span>
              </label>
              <input
                id="referralCode"
                name="referralCode"
                type="text"
                value={formData.referralCode}
                onChange={(e) => handleInputChange('referralCode', e.target.value.toUpperCase())}
                className="w-full rounded-md border border-gray-300 px-4 py-3 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                placeholder="GLI-XXXXX"
                disabled={loading}
                maxLength={10}
              />
              <p className="text-xs text-[var(--secondary-color)] mt-1">
                Have a referral code? Enter it to get 50 bonus tokens when you sign up!
              </p>
            </div>

            {/* Legal Consent Section */}
            <div className="space-y-4 border-t border-[var(--border)] pt-6">
              <h3 className="text-lg font-semibold text-[var(--primary-color)]">Legal Agreements</h3>

              {/* Combined Legal Consent */}
              <div className="flex items-start space-x-3">
                <input
                  id="agreeToTerms"
                  name="agreeToTerms"
                  type="checkbox"
                  required
                  checked={formData.agreeToTerms}
                  onChange={(e) => handleInputChange('agreeToTerms', e.target.checked)}
                  className="mt-0.5 h-4 w-4 text-[var(--glide-blue)] focus:ring-[var(--glide-blue)] border-[var(--border)] rounded cursor-pointer flex-shrink-0"
                  disabled={loading}
                />
                <label htmlFor="agreeToTerms" className="text-sm text-[var(--secondary-color)] cursor-pointer">
                  <span className="text-red-500">*</span> I agree to the{' '}
                  <Link href="/terms" target="_blank" className="text-[var(--glide-blue)] hover:underline cursor-pointer font-medium">
                    Terms of Service
                  </Link>
                  , acknowledge the{' '}
                  <Link href="/privacy" target="_blank" className="text-[var(--glide-blue)] hover:underline cursor-pointer font-medium">
                    Privacy Policy
                  </Link>
                  , and accept cookies as described in our{' '}
                  <Link href="/cookies" target="_blank" className="text-[var(--glide-blue)] hover:underline cursor-pointer font-medium">
                    Cookie Policy
                  </Link>
                </label>
              </div>

              {/* Parental Consent (shown only for users under 13) */}
              {showParentalConsent && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <input
                      id="parentalConsent"
                      name="parentalConsent"
                      type="checkbox"
                      required
                      checked={formData.parentalConsent}
                      onChange={(e) => handleInputChange('parentalConsent', e.target.checked)}
                      className="mt-0.5 h-4 w-4 text-[var(--glide-blue)] focus:ring-[var(--glide-blue)] border-[var(--border)] rounded cursor-pointer flex-shrink-0"
                      disabled={loading}
                    />
                    <label htmlFor="parentalConsent" className="text-sm text-orange-800 cursor-pointer">
                      <span className="text-red-500">*</span> <strong>Parental Consent Required:</strong> I confirm that my parent or legal guardian has reviewed and agreed to the Terms of Service and Privacy Policy on my behalf. (Required for users under 13)
                    </label>
                  </div>
                </div>
              )}


            </div>

            {/* Create Account Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[var(--primary-color)] hover:bg-[#0f172a] text-white font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
