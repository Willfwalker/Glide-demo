'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Cookie, Settings } from 'lucide-react';

interface CookieConsentProps {
  onAcceptAll?: () => void;
  onDeclineAll?: () => void;
  onCustomize?: (preferences: CookiePreferences) => void;
}

interface CookiePreferences {
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
}

export default function CookieConsent({ onAcceptAll, onDeclineAll, onCustomize }: CookieConsentProps) {
  const [showBanner, setShowBanner] = useState(false);
  const [showCustomization, setShowCustomization] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    essential: true, // Always required
    analytics: false,
    marketing: false,
    functional: true
  });

  useEffect(() => {
    // Check if user has already made a choice
    const consent = localStorage.getItem('glide-cookie-consent');
    if (!consent) {
      // Show banner after a short delay to avoid layout shift
      const timer = setTimeout(() => {
        setShowBanner(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAcceptAll = () => {
    const allAccepted = {
      essential: true,
      analytics: true,
      marketing: true,
      functional: true
    };
    
    localStorage.setItem('glide-cookie-consent', JSON.stringify({
      preferences: allAccepted,
      timestamp: new Date().toISOString(),
      version: '1.0'
    }));
    
    setShowBanner(false);
    onAcceptAll?.();
    
    // Initialize analytics and other services
    initializeServices(allAccepted);
  };

  const handleDeclineAll = () => {
    const essentialOnly = {
      essential: true,
      analytics: false,
      marketing: false,
      functional: false
    };
    
    localStorage.setItem('glide-cookie-consent', JSON.stringify({
      preferences: essentialOnly,
      timestamp: new Date().toISOString(),
      version: '1.0'
    }));
    
    setShowBanner(false);
    onDeclineAll?.();
    
    // Initialize only essential services
    initializeServices(essentialOnly);
  };

  const handleCustomize = () => {
    localStorage.setItem('glide-cookie-consent', JSON.stringify({
      preferences: preferences,
      timestamp: new Date().toISOString(),
      version: '1.0'
    }));
    
    setShowBanner(false);
    setShowCustomization(false);
    onCustomize?.(preferences);
    
    // Initialize services based on preferences
    initializeServices(preferences);
  };

  const initializeServices = (prefs: CookiePreferences) => {
    // Initialize Google Analytics if analytics are enabled
    if (prefs.analytics && typeof window !== 'undefined') {
      // Add Google Analytics initialization here
    }
    
    // Initialize marketing tools if marketing is enabled
    if (prefs.marketing && typeof window !== 'undefined') {
      // Add marketing tools initialization here
    }
    
    // Initialize functional cookies if enabled
    if (prefs.functional && typeof window !== 'undefined') {
      // Add functional cookies initialization here
    }
  };

  const handlePreferenceChange = (category: keyof CookiePreferences, value: boolean) => {
    setPreferences(prev => ({
      ...prev,
      [category]: value
    }));
  };

  if (!showBanner) return null;

  return (
    <>
      {/* Cookie Banner */}
      <div className="fixed bottom-0 left-0 right-0 bg-[var(--card)] border-t border-[var(--border)] shadow-lg z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1">
              <Cookie className="w-6 h-6 text-[var(--glide-blue)] mt-1 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                  We use cookies to enhance your experience
                </h3>
                <p className="text-sm text-[var(--secondary-color)] mb-4">
                  We use cookies and similar technologies to provide essential functionality, analyze usage patterns, 
                  and improve our educational services. You can customize your preferences or learn more in our{' '}
                  <Link href="/cookies" className="text-[var(--glide-blue)] hover:underline">
                    Cookie Policy
                  </Link>.
                </p>
                
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleAcceptAll}
                    className="bg-[var(--glide-blue)] text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                  >
                    Accept All
                  </button>
                  
                  <button
                    onClick={handleDeclineAll}
                    className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium"
                  >
                    Essential Only
                  </button>
                  
                  <button
                    onClick={() => setShowCustomization(true)}
                    className="bg-[var(--card)] border border-[var(--border)] text-[var(--primary-color)] px-6 py-2 rounded-lg hover:bg-[var(--muted)] transition-colors text-sm font-medium flex items-center space-x-2"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Customize</span>
                  </button>
                </div>
              </div>
            </div>
            
            <button
              onClick={handleDeclineAll}
              className="text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors ml-4"
              aria-label="Close cookie banner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Customization Modal */}
      {showCustomization && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-60 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[var(--primary-color)]">Cookie Preferences</h2>
                <button
                  onClick={() => setShowCustomization(false)}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="space-y-6">
                {/* Essential Cookies */}
                <div className="border border-[var(--border)] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">Essential Cookies</h3>
                    <div className="bg-[var(--muted)] text-[var(--text-secondary)] px-3 py-1 rounded-full text-sm font-medium">
                      Always Active
                    </div>
                  </div>
                  <p className="text-sm text-[var(--secondary-color)]">
                    These cookies are necessary for the platform to function properly. They enable core functionality 
                    such as security, authentication, and basic platform operations.
                  </p>
                </div>

                {/* Functional Cookies */}
                <div className="border border-[var(--border)] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">Functional Cookies</h3>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.functional}
                        onChange={(e) => handlePreferenceChange('functional', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-[var(--muted)] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--card)] after:border-[var(--border)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--glide-blue)]"></div>
                    </label>
                  </div>
                  <p className="text-sm text-[var(--secondary-color)]">
                    These cookies remember your preferences and settings to provide a personalized experience, 
                    such as language preferences and theme settings.
                  </p>
                </div>

                {/* Analytics Cookies */}
                <div className="border border-[var(--border)] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">Analytics Cookies</h3>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.analytics}
                        onChange={(e) => handlePreferenceChange('analytics', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-[var(--muted)] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--card)] after:border-[var(--border)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--glide-blue)]"></div>
                    </label>
                  </div>
                  <p className="text-sm text-[var(--secondary-color)]">
                    These cookies help us understand how you use the platform so we can improve functionality 
                    and user experience. All data is anonymized and aggregated.
                  </p>
                </div>

                {/* Marketing Cookies */}
                <div className="border border-[var(--border)] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">Marketing Cookies</h3>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.marketing}
                        onChange={(e) => handlePreferenceChange('marketing', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-[var(--muted)] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--card)] after:border-[var(--border)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--glide-blue)]"></div>
                    </label>
                  </div>
                  <p className="text-sm text-[var(--secondary-color)]">
                    These cookies are used to deliver relevant educational content and measure the effectiveness 
                    of our communications. They help us provide you with more relevant information.
                  </p>
                </div>
              </div>
              
              <div className="flex justify-end space-x-3 mt-8 pt-6 border-t border-[var(--border)]">
                <button
                  onClick={() => setShowCustomization(false)}
                  className="px-6 py-2 border border-[var(--border)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCustomize}
                  className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Save Preferences
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
