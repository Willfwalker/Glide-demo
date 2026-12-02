'use client';

/**
 * DomainInputStep Component - First step of the setup wizard
 * Allows user to select their school from a dropdown
 */

import { useState, useEffect, useRef } from 'react';
import { Globe, ChevronDown } from 'lucide-react';

export function DomainInputStep({
  canvasUrl,
  onUrlChange,
  onNext,
  loading,
  setLoading,
  setError,
  institutionName,
  onInstitutionNameChange
}) {
  // Available schools
  const schools = [
    {
      id: 'belhaven',
      name: 'Belhaven University',
      url: 'https://belhaven.instructure.com',
      logo: null // Can add school logo later if needed
    },
    {
      id: 'msstate',
      name: 'Mississippi State University',
      url: 'https://canvas.msstate.edu',
      logo: null
    },
    {
      id: 'asu',
      name: 'Arizona State University',
      url: 'https://canvas.asu.edu',
      logo: null
    },
    {
      id: 'covenant',
      name: 'Covenant College',
      url: 'https://covenant.instructure.com',
      logo: null
    },
    {
      id: 'cu-boulder',
      name: 'CU Boulder',
      url: 'https://canvas.colorado.edu',
      logo: null
    },
    {
      id: 'custom',
      name: 'Custom Institution',
      url: '',
      logo: null
    }
  ];

  const [selectedSchool, setSelectedSchool] = useState(() => {
    if (canvasUrl) {
      const predefinedSchool = schools.find(school => school.url === canvasUrl && school.id !== 'custom');
      if (predefinedSchool) {
        return predefinedSchool;
      } else if (canvasUrl) {
        // If there's a canvasUrl but it's not predefined, it's custom
        return schools.find(school => school.id === 'custom');
      }
    }
    return null;
  });
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [customInstitutionName, setCustomInstitutionName] = useState(institutionName || '');
  const [customCanvasUrl, setCustomCanvasUrl] = useState(() => {
    // If we have a canvasUrl that's not from predefined schools, use it as custom
    if (canvasUrl && !schools.find(school => school.url === canvasUrl && school.id !== 'custom')) {
      return canvasUrl;
    }
    return '';
  });
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Handle school selection
  const handleSchoolSelect = (school) => {
    setSelectedSchool(school);
    setIsDropdownOpen(false);
    setValidationError('');
    setError('');

    if (school.id === 'custom') {
      // For custom school, don't set URL yet - wait for user input
      onUrlChange('');
      if (onInstitutionNameChange) {
        onInstitutionNameChange('');
      }
    } else {
      // For predefined schools, set the URL and institution name
      onUrlChange(school.url);
      if (onInstitutionNameChange) {
        onInstitutionNameChange(school.name);
      }
    }
  };

  // Handle custom institution name change
  const handleCustomInstitutionNameChange = (value) => {
    setCustomInstitutionName(value);
    if (onInstitutionNameChange) {
      onInstitutionNameChange(value);
    }
  };

  // Handle custom Canvas URL change
  const handleCustomCanvasUrlChange = (value) => {
    setCustomCanvasUrl(value);
    onUrlChange(value);
  };

  // Validate custom Canvas URL format
  const validateCanvasUrl = (url) => {
    if (!url) return false;
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.includes('instructure.com') ||
             url.includes('canvas') ||
             urlObj.pathname.includes('canvas');
    } catch {
      return false;
    }
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedSchool) {
      setValidationError('Please select your school');
      return;
    }

    // Additional validation for custom institutions
    if (selectedSchool.id === 'custom') {
      if (!customInstitutionName.trim()) {
        setValidationError('Please enter your institution name');
        return;
      }
      if (!customCanvasUrl.trim()) {
        setValidationError('Please enter your Canvas URL');
        return;
      }
      if (!validateCanvasUrl(customCanvasUrl)) {
        setValidationError('Please enter a valid Canvas URL (e.g., https://yourschool.instructure.com)');
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      // Move to next step (API key entry) - allow all schools
      onNext();
    } catch (error) {
      setError('Failed to process selection. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-in slide-in-from-right-10 duration-500">
      {/* Apple-style content card */}
      <div className="bg-[var(--muted)] rounded-3xl p-8 mb-6">
        {/* Minimal Step Header */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-light text-[var(--text-primary)] mb-3 tracking-tight">
            Select Your School
          </h2>
          <p className="text-lg text-[var(--text-secondary)] font-light leading-relaxed max-w-md mx-auto">
            Choose your institution to get started
          </p>
        </div>

        {/* Apple-style Form */}
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* School Selection */}
          <div className="space-y-4">
            <label htmlFor="school-select" className="block text-lg font-medium text-[var(--text-primary)]">
              Institution
            </label>
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                id="school-select"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full rounded-2xl border-0 bg-[var(--card)] px-6 py-4 text-left shadow-sm ring-1 ring-gray-200 focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={loading}
                aria-haspopup="listbox"
                aria-expanded={isDropdownOpen}
                aria-describedby={validationError ? "school-error" : "school-help"}
                aria-invalid={validationError ? "true" : "false"}
              >
              <div className="flex items-center justify-between">
                <span className={selectedSchool ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}>
                  {selectedSchool ? selectedSchool.name : "Select your school..."}
                </span>
                <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>
            
            {isDropdownOpen && (
              <div className="absolute z-10 mt-2 w-full bg-[var(--card)] border border-gray-100 rounded-2xl shadow-lg shadow-black/5">
                <ul className="py-2" role="listbox">
                  {schools.map((school) => (
                    <li key={school.id} role="option">
                      <button
                        type="button"
                        onClick={() => handleSchoolSelect(school)}
                        className="w-full text-left px-6 py-3 hover:bg-[var(--muted)] focus:bg-[var(--muted)] focus:outline-none transition-colors rounded-xl mx-2"
                      >
                        <div>
                          <div className="font-medium text-[var(--text-primary)] text-lg">{school.name}</div>
                          <div className="text-sm text-[var(--text-secondary)] mt-1">
                            {school.id === 'custom' ? 'Enter your institution details' : school.url}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {validationError && (
            <p id="school-error" className="mt-2 text-sm text-red-600" role="alert">
              {validationError}
            </p>
          )}
        </div>

        {/* Custom Institution Fields */}
        {selectedSchool && selectedSchool.id === 'custom' && (
          <div className="space-y-4">
            <div>
              <label htmlFor="institution-name" className="block text-lg font-medium text-[var(--text-primary)] mb-2">
                Institution Name
              </label>
              <input
                type="text"
                id="institution-name"
                value={customInstitutionName}
                onChange={(e) => handleCustomInstitutionNameChange(e.target.value)}
                placeholder="Enter your institution name"
                className="w-full rounded-2xl border-0 bg-[var(--card)] px-6 py-4 shadow-sm ring-1 ring-gray-200 focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-50 transition-all duration-200"
                disabled={loading}
              />
            </div>
            <div>
              <label htmlFor="canvas-url" className="block text-lg font-medium text-[var(--text-primary)] mb-2">
                Canvas URL
              </label>
              <input
                type="url"
                id="canvas-url"
                value={customCanvasUrl}
                onChange={(e) => handleCustomCanvasUrlChange(e.target.value)}
                placeholder="https://yourschool.instructure.com"
                className="w-full rounded-2xl border-0 bg-[var(--card)] px-6 py-4 shadow-sm ring-1 ring-gray-200 focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-opacity-50 transition-all duration-200"
                disabled={loading}
              />
              <p className="text-sm text-[var(--text-secondary)] mt-2">
                Enter your institution's Canvas URL (usually ends with .instructure.com)
              </p>
            </div>
          </div>
        )}

        {/* Selected School Confirmation */}
        {selectedSchool && (selectedSchool.id !== 'custom' || (customInstitutionName && customCanvasUrl)) && (
            <div id="school-help" className="bg-blue-50 rounded-2xl p-6 border border-blue-100">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-[var(--glide-blue)] rounded-full flex items-center justify-center">
                    <span className="text-white text-sm">✓</span>
                  </div>
                </div>
                <div>
                  <h3 className="font-medium text-[var(--text-primary)] mb-1">
                    {selectedSchool.id === 'custom' ? customInstitutionName : selectedSchool.name}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {selectedSchool.id === 'custom' ? customCanvasUrl : selectedSchool.url}
                  </p>
                </div>
              </div>
            </div>
        )}

        {/* Apple-style Continue Button */}
        <button
            type="submit"
            disabled={loading || !selectedSchool || (selectedSchool?.id === 'custom' && (!customInstitutionName.trim() || !customCanvasUrl.trim()))}
            className="w-full bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-6 rounded-2xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm hover:shadow-md transform hover:scale-[1.02] disabled:transform-none"
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-3"></div>
                <span className="text-lg">Processing...</span>
              </div>
            ) : (
              <span className="text-lg">Continue</span>
          )}
        </button>
      </form>
      </div>

      {/* Apple-style info section */}
      <div className="text-center">
        <div className="inline-flex items-center space-x-6 text-sm text-[var(--text-secondary)]">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full"></div>
            <span>Get API Key</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
            <span>Connect Account</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
            <span>Import Courses</span>
          </div>
        </div>
      </div>
    </div>
  );
}
