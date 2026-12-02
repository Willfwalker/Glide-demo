'use client';

/**
 * PhoneNumberInputStep Component - Collect phone number from Google sign-up users
 * This step is shown to users who signed up with Google and need to add their phone number
 */

import { useState } from 'react';
import { Phone, ArrowRight } from 'lucide-react';

export function PhoneNumberInputStep({
  phoneNumber: initialPhoneNumber = '',
  onPhoneNumberChange,
  onNext,
  loading = false,
  setLoading,
  setError: setParentError
}) {
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber);
  const [error, setError] = useState('');

  const handlePhoneChange = (e) => {
    setError('');
    if (setParentError) setParentError('');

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

    setPhoneNumber(formatted);
    if (onPhoneNumberChange) {
      onPhoneNumberChange(formatted);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Validate and format phone number
    let formatted = phoneNumber.trim();

    // If already has country code, clean it up
    if (formatted.startsWith('+')) {
      formatted = '+' + formatted.substring(1).replace(/\D/g, '');
    } else {
      // No country code - remove all non-digits and add +1 (US)
      const phoneDigits = formatted.replace(/\D/g, '');
      if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
        const errorMsg = 'Please enter a valid phone number';
        setError(errorMsg);
        if (setParentError) setParentError(errorMsg);
        return;
      }
      if (phoneDigits.length === 10) {
        formatted = `+1${phoneDigits}`;
      } else if (phoneDigits.length === 11 && phoneDigits.startsWith('1')) {
        formatted = `+${phoneDigits}`;
      } else {
        const errorMsg = 'Invalid phone number format';
        setError(errorMsg);
        if (setParentError) setParentError(errorMsg);
        return;
      }
    }

    // Update parent state and proceed to next step
    if (onPhoneNumberChange) {
      onPhoneNumberChange(formatted);
    }
    if (onNext) {
      onNext();
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-4">
          <Phone className="w-8 h-8 text-[var(--glide-blue)]" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-2">
          Add Your Phone Number
        </h2>
        <p className="text-[var(--secondary-color)]">
          We'll use this to verify your account for added security
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Phone Number Input */}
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
            value={phoneNumber}
            onChange={handlePhoneChange}
            onFocus={(e) => {
              // Initialize with +1 if empty
              if (!phoneNumber) {
                setPhoneNumber('+1');
              }
            }}
            className="w-full rounded-lg border-2 border-[var(--border)] px-4 py-3 text-base focus:border-[var(--glide-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-20 transition-all"
            placeholder="+1 (555)-123-4567"
            autoFocus
          />
          <p className="mt-2 text-sm text-[var(--secondary-color)]">
            US phone numbers only. Standard messaging rates may apply.
          </p>
        </div>

        {/* Continue Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-6 rounded-2xl transition-all duration-200 shadow-sm hover:shadow-md transform hover:scale-[1.02] flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          {loading ? (
            <>
              <span>Processing...</span>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            </>
          ) : (
            <>
              <span>Continue</span>
              <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
      </form>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h3 className="text-sm font-semibold text-[var(--primary-color)] mb-2">
          Why do we need your phone number?
        </h3>
        <ul className="text-sm text-[var(--secondary-color)] space-y-1">
          <li>• Verify your account for added security</li>
          <li>• Enable two-factor authentication</li>
          <li>• Help you recover your account if needed</li>
        </ul>
      </div>
    </div>
  );
}

