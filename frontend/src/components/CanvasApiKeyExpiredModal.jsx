'use client';

/**
 * CanvasApiKeyExpiredModal Component
 * Modal that appears when Canvas API key has expired (401 error)
 * Forces user to enter a new API key before continuing
 */

import { useState } from 'react';
import { AlertCircle, Key, CheckCircle, ExternalLink } from 'lucide-react';
import { validateCanvasCredentials } from '../services/api';

export function CanvasApiKeyExpiredModal({ 
  canvasUrl, 
  onApiKeyUpdated,
  institutionName 
}) {
  const [newApiKey, setNewApiKey] = useState('');
  const [validationState, setValidationState] = useState('idle'); // 'idle', 'validating', 'valid', 'invalid'
  const [validationMessage, setValidationMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Validate API key against Canvas API
  const validateApiKey = async (apiKey) => {
    if (!apiKey || !canvasUrl) {
      return { isValid: false, message: 'API key and Canvas URL are required' };
    }

    try {
      const result = await validateCanvasCredentials({
        canvasUrl,
        canvasApiKey: apiKey
      });

      if (result.isValid) {
        return {
          isValid: true,
          message: `Connected successfully! Welcome, ${result.userInfo?.name || 'User'}`
        };
      } else {
        return {
          isValid: false,
          message: result.error || 'Invalid API key or Canvas URL'
        };
      }
    } catch (error) {
      console.error('API key validation error:', error);
      return {
        isValid: false,
        message: error.message || 'Failed to validate API key. Please check your connection and try again.'
      };
    }
  };

  // Handle API key validation
  const handleValidateApiKey = async () => {
    if (!newApiKey.trim()) {
      setValidationState('invalid');
      setValidationMessage('Please enter your API key');
      return;
    }

    setValidationState('validating');
    setValidationMessage('Validating your API key...');

    const result = await validateApiKey(newApiKey.trim());
    
    if (result.isValid) {
      setValidationState('valid');
      setValidationMessage(result.message);
    } else {
      setValidationState('invalid');
      setValidationMessage(result.message);
    }
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    // If not validated yet, validate first
    if (validationState !== 'valid') {
      await handleValidateApiKey();
      return;
    }

    setLoading(true);

    try {
      // Call the parent callback with the new API key
      await onApiKeyUpdated(newApiKey.trim());
    } catch (error) {
      console.error('Error updating API key:', error);
      setValidationState('invalid');
      setValidationMessage(error.message || 'Failed to update API key. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Open Canvas settings page in new tab
  const openCanvasSettings = () => {
    const settingsUrl = `${canvasUrl}/profile/settings`;
    window.open(settingsUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 sm:p-8">
      <div className="bg-[var(--card)] rounded-2xl shadow-2xl max-w-2xl w-full my-8 max-h-[calc(100vh-4rem)] overflow-y-auto">
        {/* Header */}
        <div className="bg-red-50 border-b border-red-100 px-8 py-6">
          <div className="flex items-start space-x-4">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-600" />
              </div>
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-red-900 mb-2">
                Canvas API Key Expired
              </h2>
              <p className="text-sm text-red-700">
                Canvas now requires API keys to be renewed every 120 days. Your current API key has expired and needs to be replaced.
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-8 py-6">
          {/* Instructions */}
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">
              How to get a new API key:
            </h3>
            <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
              <li>Click the button below to open your Canvas settings</li>
              <li>Scroll to "Approved Integrations"</li>
              <li>Click "+ New Access Token"</li>
              <li>Enter a purpose (e.g., "Glide App")</li>
              <li>Set expiry date (optional, max 120 days)</li>
              <li>Copy the generated token</li>
              <li>Paste it below and test it</li>
            </ol>
          </div>

          {/* Open Canvas Settings Button */}
          <button
            type="button"
            onClick={openCanvasSettings}
            className="w-full mb-6 px-6 py-3 bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium rounded-lg transition-colors flex items-center justify-center space-x-2"
          >
            <ExternalLink className="w-5 h-5" />
            <span>Open Canvas Settings</span>
          </button>

          {/* Canvas URL Display */}
          <div className="mb-6 bg-[var(--muted)] rounded-lg p-4">
            <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">
              Canvas Domain:
            </h4>
            <p className="text-sm text-[var(--secondary-color)] font-mono">
              {canvasUrl}
            </p>
            {institutionName && (
              <>
                <h4 className="text-sm font-medium text-[var(--primary-color)] mt-3 mb-2">
                  Institution:
                </h4>
                <p className="text-sm text-[var(--secondary-color)]">
                  {institutionName}
                </p>
              </>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* API Key Input */}
            <div>
              <label htmlFor="newApiKey" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                New Canvas API Key <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="newApiKey"
                  name="newApiKey"
                  type="password"
                  value={newApiKey}
                  onChange={(e) => {
                    setNewApiKey(e.target.value);
                    setValidationState('idle');
                    setValidationMessage('');
                  }}
                  className="w-full rounded-lg border-2 border-[var(--border)] px-4 py-3 pr-12 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-20 transition-all"
                  placeholder="Paste your new Canvas API key here"
                  disabled={loading}
                  aria-describedby="apikey-validation"
                  aria-invalid={validationState === 'invalid' ? "true" : "false"}
                  autoFocus
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  {validationState === 'valid' ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : validationState === 'invalid' ? (
                    <AlertCircle className="w-5 h-5 text-red-500" />
                  ) : (
                    <Key className="w-5 h-5 text-[var(--text-secondary)]" />
                  )}
                </div>
              </div>
              
              {/* Validation Message */}
              {validationMessage && (
                <p
                  id="apikey-validation"
                  className={`mt-2 text-sm ${
                    validationState === 'valid' ? 'text-green-600' :
                    validationState === 'invalid' ? 'text-red-600' :
                    'text-[var(--secondary-color)]'
                  }`}
                  role={validationState === 'invalid' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {validationMessage}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3 pt-4">
              {validationState !== 'valid' && (
                <button
                  type="button"
                  onClick={handleValidateApiKey}
                  disabled={!newApiKey.trim() || validationState === 'validating'}
                  className="flex-1 px-6 py-3 border-2 border-[var(--glide-blue)] text-[var(--glide-blue)] hover:bg-blue-50 font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {validationState === 'validating' ? 'Validating...' : 'Test API Key'}
                </button>
              )}
              
              <button
                type="submit"
                disabled={validationState !== 'valid' || loading}
                className="flex-1 px-6 py-3 bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    <span>Update API Key</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Warning Note */}
          <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-xs text-yellow-800">
              <strong>Note:</strong> You cannot close this dialog until you provide a valid API key. 
              This is required to continue using Glide with your Canvas account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

