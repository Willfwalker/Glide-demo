'use client';

/**
 * ApiKeyInputStep Component - Third step of the setup wizard
 * Collects and validates the Canvas API key, then stores credentials
 */

import { useState } from 'react';
import { ChevronLeft, Key, CheckCircle, AlertCircle } from 'lucide-react';
import { validateCanvasCredentials, storeCanvasCredentialsForSetup } from '../../../services/api';

export function ApiKeyInputStep({
  canvasUrl,
  canvasApiKey,
  institutionName,
  onApiKeyChange,
  onBack,
  onComplete,
  loading,
  setLoading,
  setError
}) {
  const [localApiKey, setLocalApiKey] = useState(canvasApiKey);
  const [validationState, setValidationState] = useState('idle'); // 'idle', 'validating', 'valid', 'invalid'
  const [validationMessage, setValidationMessage] = useState('');

  // Handle API key input change
  const handleApiKeyChange = (value) => {
    setLocalApiKey(value);
    setValidationState('idle');
    setValidationMessage('');
    setError('');
  };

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
    if (!localApiKey.trim()) {
      setValidationState('invalid');
      setValidationMessage('Please enter your API key');
      return;
    }

    setValidationState('validating');
    setValidationMessage('Validating your API key...');

    const result = await validateApiKey(localApiKey.trim());
    
    if (result.isValid) {
      setValidationState('valid');
      setValidationMessage(result.message);
      onApiKeyChange(localApiKey.trim());
    } else {
      setValidationState('invalid');
      setValidationMessage(result.message);
    }
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (validationState !== 'valid') {
      await handleValidateApiKey();
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Store Canvas credentials with institution name
      const credentialsData = {
        canvasUrl,
        canvasApiKey: localApiKey.trim()
      };

      if (institutionName) {
        credentialsData.institutionName = institutionName;
      }

      await storeCanvasCredentialsForSetup(credentialsData);

      // Complete the wizard
      onComplete();
    } catch (error) {
      console.error('❌ Error during Canvas setup:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-in slide-in-from-right-10 duration-500">
      {/* Apple-style content card */}
      <div className="bg-[var(--muted)] rounded-3xl p-8 mb-6">
        {/* Apple-style header */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-light text-[var(--text-primary)] mb-3 tracking-tight">
            Enter Your Canvas API Key
          </h2>
          <p className="text-lg text-[var(--text-secondary)] font-light leading-relaxed max-w-md mx-auto">
            Paste the API key you just generated from Canvas
          </p>
        </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* API Key Input */}
        <div>
          <label htmlFor="apiKey" className="block text-sm font-medium text-[var(--primary-color)] mb-2">
            Canvas API Key
          </label>
          <div className="relative">
            <input
              id="apiKey"
              name="apiKey"
              type="password"
              value={localApiKey}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] px-4 py-3 pr-12 text-sm focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
              placeholder="Paste your Canvas API key here"
              disabled={loading}
              aria-describedby="apikey-validation security-note"
              aria-invalid={validationState === 'invalid' ? "true" : "false"}
            />
            
            {/* Validation Icon */}
            <div className="absolute inset-y-0 right-0 flex items-center pr-3">
              {validationState === 'validating' && (
                <div className="w-4 h-4 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin"></div>
              )}
              {validationState === 'valid' && (
                <CheckCircle className="w-5 h-5 text-green-500" />
              )}
              {validationState === 'invalid' && (
                <AlertCircle className="w-5 h-5 text-red-500" />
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

        {/* Canvas URL Display */}
        <div className="bg-[var(--muted)] rounded-lg p-4">
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">
            Canvas Domain:
          </h4>
          <p className="text-sm text-[var(--secondary-color)] font-mono">
            {canvasUrl}
          </p>
        </div>

        {/* Security Note */}
        <div id="security-note" className="bg-blue-50 rounded-lg p-4">
          <h4 className="text-sm font-medium text-blue-900 mb-2">
            🔒 Your API key is secure
          </h4>
          <p className="text-sm text-blue-800">
            Your API key is encrypted and stored securely. Glide will only use it to access
            your Canvas data as needed for the features you use.
          </p>
        </div>

        {/* Loading Message */}
        {loading && (
          <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
            <div className="flex items-center mb-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-700 mr-2"></div>
              <h4 className="text-sm font-medium text-yellow-900">
                Importing your courses...
              </h4>
            </div>
            <p className="text-xs text-yellow-800 ml-6">
              We&apos;re importing your courses and preparing your dashboard. This can take a moment.
            </p>
          </div>
        )}

        {/* Apple-style Navigation */}
        <div className="flex justify-between items-center mt-12">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center px-6 py-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer hover:bg-[var(--muted)] rounded-2xl"
        >
          <ChevronLeft className="w-5 h-5 mr-2" strokeWidth={1.5} />
          <span className="text-lg">Back</span>
        </button>
        
        <div className="flex space-x-3">
          {validationState !== 'valid' && (
            <button
              type="button"
              onClick={handleValidateApiKey}
              disabled={!localApiKey.trim() || validationState === 'validating'}
              className="px-6 py-3 border border-[var(--glide-blue)] text-[var(--glide-blue)] hover:bg-blue-50 font-medium rounded-2xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {validationState === 'validating' ? 'Validating...' : 'Test API Key'}
            </button>
          )}
          
          <button
            type="submit"
            disabled={loading || validationState !== 'valid'}
            className="bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-8 rounded-2xl transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transform hover:scale-[1.02] disabled:transform-none"
          >
            {loading ? (
              <div className="flex items-center">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-3"></div>
                <span className="text-lg">Importing your courses...</span>
              </div>
            ) : (
              <span className="text-lg">Continue</span>
            )}
          </button>
        </div>
      </div>
      </form>
      </div>
    </div>
  );
}
