'use client';

import React from 'react';
import { Loader2, BookOpen, Calendar, CheckSquare, TrendingUp } from 'lucide-react';

// Page-level loading overlay
export function PageLoadingOverlay({ 
  isVisible, 
  progress, 
  message = 'Loading your dashboard...' 
}: { 
  isVisible: boolean; 
  progress?: { loaded: number; total: number; percentage: number };
  message?: string;
}) {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-[var(--light-grey)]/90 z-50 flex items-center justify-center">
      <div className="text-center">
        {/* Simplified Logo */}
        <div className="mb-6">
          <div className="text-4xl font-bold text-[var(--glide-blue)]">
            Glide
          </div>
        </div>

        {/* Loading Message */}
        <div className="mb-4">
          <p className="text-base font-medium text-[var(--primary-color)]">{message}</p>
        </div>

        {/* Enhanced Progress Bar */}
        {progress && progress.total > 0 && (
          <div className="w-80 mx-auto">
            <LoadingProgress
              progress={progress}
              showPercentage={true}
              showDetails={true}
              currentOperation="Loading components..."
              estimatedTime={progress.total > 0 ? (progress.total - progress.loaded) * 0.5 : undefined}
            />
          </div>
        )}

        {/* Loading Dots */}
        <div className="flex justify-center space-x-1 mt-6">
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  );
}

// Content transition wrapper with multiple animation types
export function ContentTransition({
  children,
  isVisible,
  delay = 0,
  className = '',
  animationType = 'fadeUp'
}: {
  children: React.ReactNode;
  isVisible: boolean;
  delay?: number;
  className?: string;
  animationType?: 'fadeUp' | 'fadeScale' | 'slideLeft' | 'slideRight';
}) {
  const getAnimationClasses = () => {
    const baseClasses = 'transition-all duration-700 ease-out';

    if (!isVisible) {
      return `${baseClasses} opacity-0 pointer-events-none ${
        animationType === 'fadeUp' ? 'translate-y-4' :
        animationType === 'fadeScale' ? 'scale-95' :
        animationType === 'slideLeft' ? '-translate-x-4' :
        animationType === 'slideRight' ? 'translate-x-4' : 'translate-y-4'
      }`;
    }

    return `${baseClasses} opacity-100 translate-y-0 translate-x-0 scale-100`;
  };

  return (
    <div
      className={`${getAnimationClasses()} ${className}`}
      style={{
        transitionDelay: isVisible ? `${delay}ms` : '0ms'
      }}
    >
      {children}
    </div>
  );
}

// Staggered content reveal with animation types
export function StaggeredReveal({
  children,
  isVisible,
  staggerDelay = 150,
  animationType = 'fadeUp',
  maxStagger = 5
}: {
  children: React.ReactNode[];
  isVisible: boolean;
  staggerDelay?: number;
  animationType?: 'fadeUp' | 'fadeScale' | 'slideLeft' | 'slideRight';
  maxStagger?: number;
}) {
  return (
    <>
      {React.Children.map(children, (child, index) => (
        <ContentTransition
          key={index}
          isVisible={isVisible}
          delay={Math.min(index, maxStagger) * staggerDelay}
          animationType={animationType}
        >
          {child}
        </ContentTransition>
      ))}
    </>
  );
}

// Section loading indicator
export function SectionLoadingIndicator({
  icon: Icon = Loader2,
  message = 'Loading...',
  size = 'medium'
}: {
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  message?: string;
  size?: 'small' | 'medium' | 'large';
}) {
  const sizeClasses = {
    small: 'h-4 w-4',
    medium: 'h-6 w-6',
    large: 'h-8 w-8'
  };

  const textSizeClasses = {
    small: 'text-sm',
    medium: 'text-base',
    large: 'text-lg'
  };

  return (
    <div className="flex items-center justify-center py-8">
      <div className="text-center">
        <Icon className={`${sizeClasses[size]} text-[var(--glide-blue)] animate-spin mx-auto mb-2`} />
        <p className={`${textSizeClasses[size]} text-[var(--secondary-color)]`}>{message}</p>
      </div>
    </div>
  );
}

// Dashboard section loading indicators
export function CoursesLoadingIndicator() {
  return (
    <SectionLoadingIndicator 
      icon={BookOpen} 
      message="Loading your courses..." 
      size="medium"
    />
  );
}

export function AnnouncementsLoadingIndicator() {
  return (
    <SectionLoadingIndicator 
      icon={Calendar} 
      message="Loading announcements..." 
      size="medium"
    />
  );
}

export function AssignmentsLoadingIndicator() {
  return (
    <SectionLoadingIndicator 
      icon={CheckSquare} 
      message="Loading assignments..." 
      size="medium"
    />
  );
}

export function ProgressLoadingIndicator() {
  return (
    <SectionLoadingIndicator 
      icon={TrendingUp} 
      message="Loading progress data..." 
      size="medium"
    />
  );
}

// Pulse animation for loading states
export function PulseAnimation({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`animate-pulse ${className}`}>
      {children}
    </div>
  );
}

// Shimmer effect for skeleton loading
export function ShimmerEffect({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 bg-[length:200%_100%] animate-[shimmer_2s_infinite] ${className}`} />
  );
}

// Enhanced loading progress indicator with detailed information
export function LoadingProgress({
  progress,
  showPercentage = true,
  showDetails = false,
  estimatedTime,
  currentOperation,
  className = ''
}: {
  progress: { loaded: number; total: number; percentage: number };
  showPercentage?: boolean;
  showDetails?: boolean;
  estimatedTime?: number; // in seconds
  currentOperation?: string;
  className?: string;
}) {
  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m ${remainingSeconds}s`;
  };

  return (
    <div className={`w-full ${className}`}>
      {/* Progress header */}
      <div className="flex justify-between items-center text-sm text-[var(--secondary-color)] mb-2">
        <div className="flex flex-col">
          <span className="font-medium">
            {currentOperation || 'Loading...'}
          </span>
          {showDetails && (
            <span className="text-xs opacity-75">
              {progress.loaded} of {progress.total} components
            </span>
          )}
        </div>
        <div className="text-right">
          {showPercentage && (
            <span className="font-medium">{progress.percentage}%</span>
          )}
          {estimatedTime && estimatedTime > 0 && (
            <div className="text-xs opacity-75">
              ~{formatTime(estimatedTime)} remaining
            </div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-[var(--muted)] rounded-full h-2 overflow-hidden">
        <div
          className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-500 ease-out relative"
          style={{ width: `${progress.percentage}%` }}
        >
          {/* Animated shimmer effect on progress bar */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
        </div>
      </div>

      {/* Loading steps indicator */}
      {showDetails && progress.total > 0 && (
        <div className="flex justify-center mt-3 space-x-1">
          {Array.from({ length: progress.total }, (_, index) => (
            <div
              key={index}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                index < progress.loaded
                  ? 'bg-[var(--glide-blue)]'
                  : index === progress.loaded
                  ? 'bg-[var(--glide-blue)] animate-pulse'
                  : 'bg-gray-300'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Floating action loading state with progress
export function FloatingLoadingIndicator({
  isVisible,
  message = 'Loading...',
  progress,
  showProgress = false
}: {
  isVisible: boolean;
  message?: string;
  progress?: { loaded: number; total: number; percentage: number };
  showProgress?: boolean;
}) {
  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-[var(--card)] shadow-lg rounded-lg p-4 border border-[var(--border)] z-40 min-w-[200px]">
      <div className="flex items-center space-x-3 mb-2">
        <Loader2 className="h-5 w-5 text-[var(--glide-blue)] animate-spin" />
        <span className="text-sm font-medium text-[var(--primary-color)]">{message}</span>
      </div>
      {showProgress && progress && (
        <div className="w-full bg-[var(--muted)] rounded-full h-1">
          <div
            className="bg-[var(--glide-blue)] h-1 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      )}
    </div>
  );
}

// Operation-specific loading indicators
export function DataFetchingIndicator({
  operation = 'Fetching data',
  isVisible = true
}: {
  operation?: string;
  isVisible?: boolean;
}) {
  if (!isVisible) return null;

  return (
    <div className="flex items-center justify-center py-4">
      <div className="flex items-center space-x-3">
        <div className="relative">
          <Loader2 className="h-5 w-5 text-[var(--glide-blue)] animate-spin" />
          <div className="absolute inset-0 rounded-full border-2 border-[var(--glide-blue-20)] animate-pulse" />
        </div>
        <span className="text-sm text-[var(--secondary-color)]">{operation}...</span>
      </div>
    </div>
  );
}

// Error state animation
export function ErrorAnimation({ 
  message = 'Something went wrong', 
  onRetry,
  className = '' 
}: { 
  message?: string; 
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={`text-center py-8 ${className}`}>
      <div className="text-red-500 mb-4">
        <svg className="h-12 w-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>
      <p className="text-[var(--primary-color)] font-medium mb-4">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
