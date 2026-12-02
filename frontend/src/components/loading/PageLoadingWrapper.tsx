'use client';

import React from 'react';
import { useLoadingTransitions } from '@/hooks/useLoadingOrchestration';
import { PageLoadingOverlay, ContentTransition, StaggeredReveal } from './LoadingAnimations';

interface PageLoadingWrapperProps {
  pageId: string;
  children: React.ReactNode;
  loadingMessage?: string;
  enableStaggeredReveal?: boolean;
  staggerDelay?: number;
  minLoadingTime?: number; // Minimum time to show loading (prevents flash)
  className?: string;
}

export function PageLoadingWrapper({
  pageId,
  children,
  loadingMessage = 'Loading your content...',
  enableStaggeredReveal = false,
  staggerDelay = 150,
  className = ''
}: PageLoadingWrapperProps) {
  const { progress } = useLoadingTransitions(pageId);

  // Simplified loading logic - always show content, use skeleton states within components
  const showLoadingOverlay = false; // Disable overlay to prevent conflicts with auth loading
  const showContent = true; // Always show content, let individual components handle their loading states

  return (
    <div className={className}>
      {/* Page loading overlay */}
      <PageLoadingOverlay
        isVisible={showLoadingOverlay}
        progress={progress}
        message={loadingMessage}
      />

      {/* Content with transitions */}
      {enableStaggeredReveal && Array.isArray(children) ? (
        <StaggeredReveal
          isVisible={showContent}
          staggerDelay={staggerDelay}
          animationType="fadeUp"
          maxStagger={6}
        >
          {children}
        </StaggeredReveal>
      ) : (
        <ContentTransition
          isVisible={showContent}
          animationType="fadeScale"
        >
          {children}
        </ContentTransition>
      )}
    </div>
  );
}

// Specialized wrapper for dashboard - optimized for minimal loading delays
export function DashboardLoadingWrapper({ children }: { children: React.ReactNode }) {
  return (
    <PageLoadingWrapper
      pageId="dashboard"
      loadingMessage="Loading your dashboard..."
      enableStaggeredReveal={false}
      staggerDelay={100}
      minLoadingTime={0}
      className=""
    >
      {children}
    </PageLoadingWrapper>
  );
}

// Specialized wrapper for course pages
export function CoursePageLoadingWrapper({ 
  courseId, 
  children 
}: { 
  courseId: string; 
  children: React.ReactNode;
}) {
  return (
    <PageLoadingWrapper
      pageId={`course-${courseId}`}
      loadingMessage="Loading course details..."
      enableStaggeredReveal={true}
      staggerDelay={150}
      minLoadingTime={600}
    >
      {children}
    </PageLoadingWrapper>
  );
}

// Specialized wrapper for assignments page
export function AssignmentsPageLoadingWrapper({ children }: { children: React.ReactNode }) {
  return (
    <PageLoadingWrapper
      pageId="assignments"
      loadingMessage="Loading your assignments..."
      enableStaggeredReveal={false}
      minLoadingTime={500}
    >
      {children}
    </PageLoadingWrapper>
  );
}

// Specialized wrapper for todo page
export function TodoPageLoadingWrapper({ children }: { children: React.ReactNode }) {
  return (
    <PageLoadingWrapper
      pageId="todo"
      loadingMessage="Loading your tasks..."
      enableStaggeredReveal={true}
      staggerDelay={100}
      minLoadingTime={400}
    >
      {children}
    </PageLoadingWrapper>
  );
}

// Specialized wrapper for study center
export function StudyCenterLoadingWrapper({ children }: { children: React.ReactNode }) {
  return (
    <PageLoadingWrapper
      pageId="study-center"
      loadingMessage="Loading study center..."
      enableStaggeredReveal={true}
      staggerDelay={150}
      minLoadingTime={500}
    >
      {children}
    </PageLoadingWrapper>
  );
}

// Generic wrapper for other pages
export function GenericPageLoadingWrapper({ 
  pageId, 
  children, 
  loadingMessage 
}: { 
  pageId: string; 
  children: React.ReactNode; 
  loadingMessage?: string;
}) {
  return (
    <PageLoadingWrapper
      pageId={pageId}
      loadingMessage={loadingMessage || 'Loading...'}
      enableStaggeredReveal={false}
      minLoadingTime={400}
    >
      {children}
    </PageLoadingWrapper>
  );
}
