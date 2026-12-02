'use client';

/**
 * InstructionsStep Component - Second step of the setup wizard
 * Shows split-screen layout with written instructions and YouTube video
 */

import { useState } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, Play, ExternalLink } from 'lucide-react';

export function InstructionsStep({ canvasUrl, onNext, onBack }) {
  const [videoLoaded, setVideoLoaded] = useState(false);

  // Generate the Canvas settings URL based on the selected school
  const getCanvasSettingsUrl = () => {
    if (!canvasUrl) return null;
    try {
      const url = new URL(canvasUrl);
      return `${url.protocol}//${url.hostname}/profile/settings`;
    } catch (error) {
      console.error('Invalid Canvas URL:', error);
      return null;
    }
  };

  const handleOpenCanvasSettings = () => {
    const settingsUrl = getCanvasSettingsUrl();
    if (settingsUrl) {
      window.open(settingsUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const instructions = [
    {
      step: 1,
      title: "Log into your Canvas account",
      description: "Make sure you're signed into Canvas in your browser (we'll help you open the settings page below)"
    },
    {
      step: 2,
      title: "Navigate to Account Settings",
      description: "Use the blue button below to open your Canvas settings page, or manually go to your profile and select 'Settings'"
    },
    {
      step: 3,
      title: "Find the 'Approved Integrations' section",
      description: "Scroll down to find the 'Approved Integrations' section on your settings page"
    },
    {
      step: 4,
      title: "Create a New Access Token",
      description: "Click '+ New Access Token' button to generate a new API key"
    },
    {
      step: 5,
      title: "Fill in the token details",
      description: "Enter 'Glide' as the purpose and optionally set an expiration date"
    },
    {
      step: 6,
      title: "Generate and copy your token",
      description: "Click 'Generate Token' and immediately copy the generated API key (you won't see it again!)"
    }
  ];

  return (
    <div className="animate-in slide-in-from-right-10 duration-500">
      {/* Apple-style header */}
      <div className="text-center mb-12">
        <h2 className="text-3xl font-light text-[var(--text-primary)] mb-3 tracking-tight">
          Get Your Canvas API Key
        </h2>
        <p className="text-lg text-[var(--text-secondary)] font-light leading-relaxed max-w-2xl mx-auto">
          Follow these steps to connect your Canvas account securely
        </p>
      </div>

      {/* Full-width content card */}
      <div className="bg-[var(--card)] rounded-3xl shadow-sm border border-gray-100 overflow-hidden">

        {/* Split Content with better spacing */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Left Side - Written Instructions */}
          <div className="p-10 xl:p-12">
            <h3 className="text-2xl font-medium text-[var(--text-primary)] mb-10">
              Step-by-Step Guide
            </h3>
          
            <div className="space-y-10">
              {instructions.map((instruction) => (
                <div key={instruction.step} className="flex items-start space-x-6">
                  <div className="flex-shrink-0 w-12 h-12 bg-[var(--glide-blue)] text-white rounded-2xl flex items-center justify-center text-lg font-medium shadow-sm">
                    {instruction.step}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-[var(--text-primary)] mb-3 text-lg">
                      {instruction.title}
                    </h4>
                    <p className="text-[var(--text-secondary)] leading-relaxed text-base">
                      {instruction.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Important Note - Apple style */}
            <div className="mt-12 p-6 bg-amber-50 border border-amber-100 rounded-2xl">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-amber-100 rounded-xl flex items-center justify-center">
                    <span className="text-amber-600 text-lg">⚠️</span>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-amber-900 mb-2">
                    Important
                  </h4>
                  <p className="text-amber-800 leading-relaxed">
                    Your API key will only be shown once after generation. Copy it immediately and keep it secure.
                  </p>
                </div>
              </div>
            </div>

            {/* Direct Link to Canvas Settings */}
            {canvasUrl && (
              <div className="mt-10">
                <button
                  onClick={handleOpenCanvasSettings}
                  className="w-full bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-6 rounded-2xl transition-all duration-200 shadow-sm hover:shadow-md flex items-center justify-center space-x-3 group transform hover:scale-[1.02] cursor-pointer"
                >
                  <ExternalLink className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
                  <span className="text-lg">Open Canvas Settings</span>
                </button>
                <p className="text-sm text-[var(--text-secondary)] text-center mt-3">
                  Opens {new URL(canvasUrl).hostname} in a new tab
                </p>
              </div>
            )}
        </div>

          {/* Right Side - Video */}
          <div className="p-10 xl:p-12 bg-[var(--muted)]">
            <h3 className="text-2xl font-medium text-[var(--text-primary)] mb-10">
              Video Guide
            </h3>
          
            <div className="relative bg-black rounded-2xl overflow-hidden shadow-sm" style={{ paddingBottom: '56.25%' }}>
            {!videoLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-red-600 rounded-full mb-4">
                    <Play className="w-8 h-8 text-white ml-1" />
                  </div>
                  <p className="text-white text-sm">Loading video tutorial...</p>
                </div>
              </div>
            )}
            
            <iframe
              className="absolute inset-0 w-full h-full"
              src="https://www.youtube.com/embed/cZ5cn8stjM0"
              title="Canvas API Key Tutorial"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => setVideoLoaded(true)}
            ></iframe>
            </div>

          <div className="mt-6 p-4 bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="w-5 h-5 bg-blue-100 rounded-full flex items-center justify-center">
                  <Play className="w-3 h-3 text-blue-600" />
                </div>
              </div>
              <div>
                <p className="text-sm text-[var(--secondary-color)] leading-relaxed">
                  This video shows you exactly how to generate your Canvas API key. 
                  Follow along after clicking the "Open Canvas Settings" button on the left.
                </p>
              </div>
            </div>
          </div>

          {/* Additional tip for the direct link */}
          {canvasUrl && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <div className="flex-shrink-0">
                  <div className="w-4 h-4 bg-green-100 rounded-full flex items-center justify-center">
                    <span className="text-green-600 text-xs">💡</span>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-green-700 leading-relaxed">
                    <strong>Pro tip:</strong> Use the blue "Open Canvas Settings" button to go directly to the right page!
                  </p>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Apple-style Navigation */}
      <div className="flex justify-between items-center mt-12">
        <button
          onClick={onBack}
          className="flex items-center px-6 py-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer hover:bg-[var(--muted)] rounded-2xl"
        >
          <ChevronLeft className="w-5 h-5 mr-2" strokeWidth={1.5} />
          <span className="text-lg">Back</span>
        </button>
        
        <button
          onClick={onNext}
          className="flex items-center bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-4 px-8 rounded-2xl transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer transform hover:scale-[1.02]"
        >
          <span className="text-lg">Continue</span>
          <ChevronRight className="w-5 h-5 ml-2" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
