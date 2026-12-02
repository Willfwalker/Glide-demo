'use client';

import { useState, useEffect } from 'react';
import { TEST_MODE_ENABLED, TEST_SCHOOLS } from '../config/testSchools';

const SELECTED_SCHOOL_KEY = 'glide_test_selected_school';
const CUSTOM_SCHOOL_ID = 'custom';
const CUSTOM_SCHOOL_KEY = 'glide_test_custom_school';

const normalizeUrl = (url) => (typeof url === 'string' ? url.trim().replace(/\/$/, '') : '');

const deriveSchoolName = (canvasUrl) => {
  const normalized = normalizeUrl(canvasUrl);
  if (!normalized) return 'Custom';
  try {
    const parsed = new URL(normalized);
    return parsed.hostname;
  } catch {
    return normalized;
  }
};

/**
 * TestSchoolSwitcher - A floating UI component for quickly switching between test school accounts
 * Only visible when TEST_MODE_ENABLED is true
 */
export default function TestSchoolSwitcher() {
  const [selectedSchoolId, setSelectedSchoolId] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customCanvasUrl, setCustomCanvasUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customSchool, setCustomSchool] = useState(null);

  // Only run on client side
  useEffect(() => {
    setIsClient(true);
    if (typeof window !== 'undefined') {
      const savedSchoolId = localStorage.getItem(SELECTED_SCHOOL_KEY);
      setSelectedSchoolId(savedSchoolId || TEST_SCHOOLS[0]?.id);

      try {
        const rawCustom = localStorage.getItem(CUSTOM_SCHOOL_KEY);
        if (rawCustom) {
          const data = JSON.parse(rawCustom);
          const canvasUrl = normalizeUrl(data.canvasUrl || data.canvas_url);
          const apiKey = typeof data.apiKey === 'string' ? data.apiKey : data.api_key;
          if (canvasUrl && apiKey) {
            setCustomSchool({
              id: CUSTOM_SCHOOL_ID,
              name: data.name || deriveSchoolName(canvasUrl),
              shortName: data.shortName || 'C',
              color: data.color || '#6B7280',
              canvasUrl,
              apiKey,
            });
            setCustomCanvasUrl(canvasUrl);
            setCustomApiKey(apiKey);
          }
        }
      } catch {
        // ignore malformed custom config
      }
    }
  }, []);

  // Don't render if test mode is disabled or on server
  if (!TEST_MODE_ENABLED || !isClient) {
    return null;
  }

  const selectedSchool =
    selectedSchoolId === CUSTOM_SCHOOL_ID
      ? (customSchool || { id: CUSTOM_SCHOOL_ID, name: 'Custom', shortName: 'C', color: '#6B7280' })
      : (TEST_SCHOOLS.find(s => s.id === selectedSchoolId) || TEST_SCHOOLS[0]);

  const handleSchoolSelect = (schoolId) => {
    if (schoolId === selectedSchoolId) {
      setIsExpanded(false);
      return;
    }

    localStorage.setItem(SELECTED_SCHOOL_KEY, schoolId);
    setSelectedSchoolId(schoolId);
    setIsExpanded(false);

    // Reload to reset all data with new school credentials
    window.location.reload();
  };

  const handleCustomSave = (e) => {
    e.preventDefault();
    const canvasUrl = normalizeUrl(customCanvasUrl);
    const apiKey = (customApiKey || '').trim();
    if (!canvasUrl || !apiKey) return;

    const customData = {
      id: CUSTOM_SCHOOL_ID,
      name: deriveSchoolName(canvasUrl),
      shortName: 'C',
      color: '#6B7280',
      canvasUrl,
      apiKey,
    };

    localStorage.setItem(CUSTOM_SCHOOL_KEY, JSON.stringify(customData));
    setCustomSchool(customData);
    setShowCustomForm(false);
    handleSchoolSelect(CUSTOM_SCHOOL_ID);
  };

  const handleCustomClear = () => {
    localStorage.removeItem(CUSTOM_SCHOOL_KEY);
    if (selectedSchoolId === CUSTOM_SCHOOL_ID) {
      localStorage.removeItem(SELECTED_SCHOOL_KEY);
      setSelectedSchoolId(TEST_SCHOOLS[0]?.id || null);
    }
    setCustomSchool(null);
    setCustomCanvasUrl('');
    setCustomApiKey('');
  };

  const handleCustomSelect = () => {
    if (customSchool?.canvasUrl && customSchool?.apiKey) {
      handleSchoolSelect(CUSTOM_SCHOOL_ID);
      return;
    }
    setShowCustomForm(true);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[9999]">
      {/* Expanded view - School selector */}
      {isExpanded && (
        <div className="mb-2 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden">
          <div className="px-3 py-2 bg-gray-50 border-b border-gray-200">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              Test Mode - Select School
            </div>
          </div>
          <div className="p-2">
            {TEST_SCHOOLS.map((school) => (
              <button
                key={school.id}
                onClick={() => handleSchoolSelect(school.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  school.id === selectedSchoolId
                    ? 'bg-gray-100'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
                  style={{ backgroundColor: school.color }}
                >
                  {school.shortName}
                </div>
                <div className="flex-1 text-left">
                  <div className="font-medium text-gray-900">{school.name}</div>
                  <div className="text-xs text-gray-500 truncate max-w-[180px]">
                    {school.canvasUrl || 'No URL configured'}
                  </div>
                </div>
                {school.id === selectedSchoolId && (
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </button>
            ))}

            {/* Custom school option */}
            <button
              onClick={handleCustomSelect}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                selectedSchoolId === CUSTOM_SCHOOL_ID
                  ? 'bg-gray-100'
                  : 'hover:bg-gray-50'
              }`}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: '#6B7280' }}
              >
                C
              </div>
              <div className="flex-1 text-left">
                <div className="font-medium text-gray-900">Custom</div>
                <div className="text-xs text-gray-500 truncate max-w-[180px]">
                  {customSchool?.canvasUrl || 'Set Canvas URL + API key'}
                </div>
              </div>
              {selectedSchoolId === CUSTOM_SCHOOL_ID && (
                <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              )}
            </button>

            {showCustomForm && (
              <form onSubmit={handleCustomSave} className="mt-2 p-3 rounded-md border border-gray-200 bg-gray-50">
                <div className="text-xs font-semibold text-gray-700 mb-2">Custom Canvas Credentials</div>
                <div className="flex flex-col gap-2">
                  <input
                    className="w-full px-3 py-2 text-sm rounded-md border border-gray-300"
                    placeholder="Canvas URL (e.g. https://school.instructure.com)"
                    value={customCanvasUrl}
                    onChange={(e) => setCustomCanvasUrl(e.target.value)}
                  />
                  <input
                    className="w-full px-3 py-2 text-sm rounded-md border border-gray-300"
                    placeholder="Canvas API Key"
                    type="password"
                    value={customApiKey}
                    onChange={(e) => setCustomApiKey(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 px-3 py-2 text-sm font-medium rounded-md bg-gray-900 text-white hover:bg-gray-800"
                      disabled={!customCanvasUrl.trim() || !customApiKey.trim()}
                    >
                      Save & Switch
                    </button>
                    <button
                      type="button"
                      className="px-3 py-2 text-sm font-medium rounded-md border border-gray-300 hover:bg-white"
                      onClick={() => setShowCustomForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-red-600 hover:underline text-left"
                    onClick={handleCustomClear}
                  >
                    Clear custom credentials
                  </button>
                </div>
              </form>
            )}
          </div>
          <div className="px-3 py-2 bg-amber-50 border-t border-amber-200">
            <div className="text-xs text-amber-700">
              Switching schools will reload the page
            </div>
          </div>
        </div>
      )}

      {/* Collapsed view - Current school indicator */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg shadow-lg border border-gray-200 hover:shadow-xl transition-shadow"
        title="Switch test school"
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
          style={{ backgroundColor: selectedSchool?.color || '#6B7280' }}
        >
          {selectedSchool?.shortName || '?'}
        </div>
        <div className="flex flex-col items-start">
          <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide">
            Test Mode
          </span>
          <span className="text-sm font-medium text-gray-700">
            {selectedSchool?.name || 'No School'}
          </span>
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
        </svg>
      </button>
    </div>
  );
}
