'use client';

/**
 * SetupLoadingScreen Component - Reusable loading screen for setup wizard
 * Shows different messages based on the setup stage
 */

import { Sparkles, CheckCircle } from 'lucide-react';

export function SetupLoadingScreen({ 
  stage = 'initializing',
  message,
  showProgress = false,
  progress = 0
}) {
  const getStageInfo = () => {
    switch (stage) {
      case 'initializing':
        return {
          icon: <Sparkles className="w-8 h-8 text-[var(--glide-blue)] animate-pulse" />,
          title: 'Setting Up Your Account',
          defaultMessage: 'Checking your account setup...'
        };
      case 'validating':
        return {
          icon: <div className="w-8 h-8 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin" />,
          title: 'Validating Credentials',
          defaultMessage: 'Testing your Canvas connection...'
        };
      case 'importing':
        return {
          icon: <div className="w-8 h-8 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin" />,
          title: 'Importing Your Courses',
          defaultMessage: 'Fetching your courses from Canvas...'
        };
      case 'completing':
        return {
          icon: <CheckCircle className="w-8 h-8 text-green-500" />,
          title: 'Almost Done!',
          defaultMessage: 'Finalizing your setup...'
        };
      default:
        return {
          icon: <Sparkles className="w-8 h-8 text-[var(--glide-blue)] animate-pulse" />,
          title: 'Loading',
          defaultMessage: 'Please wait...'
        };
    }
  };

  const stageInfo = getStageInfo();

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
      <div className="text-center max-w-md mx-auto px-6">
        {/* Glide Logo */}
        <div className="mb-8">
          <div className="text-6xl font-bold text-[var(--glide-blue)] animate-pulse">
            Glide
          </div>
        </div>

        {/* Stage Icon */}
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--glide-blue-20)] rounded-full mb-6">
          {stageInfo.icon}
        </div>

        {/* Title */}
        <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-3">
          {stageInfo.title}
        </h2>

        {/* Message */}
        <p className="text-lg text-[var(--text-secondary)] mb-6">
          {message || stageInfo.defaultMessage}
        </p>

        {/* Progress Bar (if enabled) */}
        {showProgress && (
          <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-6">
            <div
              className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        )}

        {/* Animated Dots */}
        <div className="flex justify-center space-x-1">
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>

        {/* Additional Info */}
        <div className="mt-8 text-sm text-[var(--text-secondary)]">
          <p>This may take a few moments...</p>
        </div>
      </div>
    </div>
  );
}

// Specific loading screens for different stages
export function InitializingScreen({ message }) {
  return (
    <SetupLoadingScreen 
      stage="initializing" 
      message={message}
    />
  );
}

export function ValidatingScreen({ message }) {
  return (
    <SetupLoadingScreen 
      stage="validating" 
      message={message}
    />
  );
}

export function ImportingScreen({ message, progress }) {
  return (
    <SetupLoadingScreen 
      stage="importing" 
      message={message}
      showProgress={progress !== undefined}
      progress={progress}
    />
  );
}

export function CompletingScreen({ message }) {
  return (
    <SetupLoadingScreen 
      stage="completing" 
      message={message}
    />
  );
}
