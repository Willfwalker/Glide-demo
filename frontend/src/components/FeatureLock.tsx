'use client';

import React from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import { isFeatureEnabled, getFeatureLockMessage, featureFlags } from '../utils/featureFlags';

interface FeatureLockProps {
  /**
   * The feature name to check
   */
  feature: keyof typeof featureFlags;
  /**
   * Children to render when feature is enabled
   */
  children: React.ReactNode;
  /**
   * Optional custom lock message
   */
  customLockMessage?: string;
  /**
   * Optional custom lock component
   */
  customLockComponent?: React.ReactNode;
  /**
   * Whether to show a minimal lock state (for widgets/cards)
   */
  minimal?: boolean;
}

/**
 * FeatureLock component that conditionally renders content based on feature flags
 * Shows a locked state with appropriate messaging when feature is disabled
 */
export const FeatureLock: React.FC<FeatureLockProps> = ({
  feature,
  children,
  customLockMessage,
  customLockComponent,
  minimal = false
}) => {
  const isEnabled = isFeatureEnabled(feature);
  
  if (isEnabled) {
    return <>{children}</>;
  }

  // If custom lock component is provided, use it
  if (customLockComponent) {
    return <>{customLockComponent}</>;
  }

  const lockMessage = customLockMessage || getFeatureLockMessage(feature);

  // Minimal lock state for widgets/cards
  if (minimal) {
    return (
      <div className="relative">
        {/* Render children but make them non-interactive */}
        <div className="pointer-events-none opacity-50">
          {children}
        </div>
        {/* Lock overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--card)]/80 backdrop-blur-sm rounded-lg">
          <div className="text-center p-4">
            <Lock className="w-6 h-6 text-[var(--text-secondary)] mx-auto mb-2" />
            <p className="text-sm text-[var(--text-secondary)] font-medium">Feature Locked</p>
          </div>
        </div>
      </div>
    );
  }

  // Full lock state for pages
  return (
    <div className="min-h-screen bg-[var(--muted)] flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-[var(--muted)] rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-[var(--text-secondary)]" />
          </div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">Feature Unavailable</h2>
        </div>
        
        <div className="mb-6">
          <div className="flex items-start space-x-3 p-4 bg-amber-50 rounded-lg border border-amber-200">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-amber-800 text-left">
              {lockMessage}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => window.history.back()}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Go Back
          </button>
          <button
            onClick={() => window.location.href = '/study-center'}
            className="w-full px-4 py-2 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] transition-colors font-medium"
          >
            Return to Study Center
          </button>
        </div>
      </div>
    </div>
  );
};
