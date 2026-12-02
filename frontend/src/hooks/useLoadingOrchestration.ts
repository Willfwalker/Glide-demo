'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePageLoading } from '@/context/GlobalLoadingContext';

// Hook for coordinated loading of multiple data sources
export function useCoordinatedLoading(pageId: string) {
  const pageLoading = usePageLoading(pageId);
  const loadingOperations = useRef<Map<string, Promise<unknown>>>(new Map());

  // Start a loading operation
  const startLoading = useCallback(async <T>(
    itemId: string,
    operation: () => Promise<T>,
    options: {
      priority?: 'critical' | 'normal' | 'low';
      description?: string;
    } = {}
  ): Promise<T> => {
    const { priority = 'normal', description } = options;

    // Register the loading item
    pageLoading.startItemLoading({
      id: itemId,
      priority,
      description,
    });

    try {
      // Execute the operation
      const promise = operation();
      loadingOperations.current.set(itemId, promise);
      
      const result = await promise;
      
      // Mark as successful
      pageLoading.endItemLoading(itemId, true);
      loadingOperations.current.delete(itemId);
      
      return result;
    } catch (error) {
      // Mark as failed
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      pageLoading.endItemLoading(itemId, false, errorMessage);
      loadingOperations.current.delete(itemId);
      
      throw error;
    }
  }, [pageLoading]);

  // Start multiple loading operations in parallel
  const startParallelLoading = useCallback(async (
    operations: Array<{
      itemId: string;
      operation: () => Promise<unknown>;
      priority?: 'critical' | 'normal' | 'low';
      description?: string;
    }>
  ) => {
    const promises = operations.map(({ itemId, operation, priority, description }) =>
      startLoading(itemId, operation, { priority, description })
    );

    return Promise.allSettled(promises);
  }, [startLoading]);

  // Wait for critical items to load
  const waitForCriticalItems = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      if (pageLoading.criticalItemsLoaded) {
        resolve();
        return;
      }

      const checkInterval = setInterval(() => {
        if (pageLoading.criticalItemsLoaded) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);

      // Timeout after 30 seconds
      setTimeout(() => {
        clearInterval(checkInterval);
        resolve();
      }, 30000);
    });
  }, [pageLoading.criticalItemsLoaded]);

  // Wait for all items to load
  const waitForAllItems = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      if (pageLoading.allItemsLoaded) {
        resolve();
        return;
      }

      const checkInterval = setInterval(() => {
        if (pageLoading.allItemsLoaded) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);

      // Timeout after 60 seconds
      setTimeout(() => {
        clearInterval(checkInterval);
        resolve();
      }, 60000);
    });
  }, [pageLoading.allItemsLoaded]);

  return {
    ...pageLoading,
    startLoading,
    startParallelLoading,
    waitForCriticalItems,
    waitForAllItems,
  };
}

// Hook for managing loading transitions with animations
export function useLoadingTransitions(pageId: string) {
  const pageLoading = usePageLoading(pageId);

  // Calculate transition states
  const shouldShowSkeleton = !pageLoading.criticalItemsLoaded && pageLoading.isLoading;
  const shouldShowContent = pageLoading.criticalItemsLoaded;
  const isFullyLoaded = pageLoading.allItemsLoaded;

  return {
    shouldShowSkeleton,
    shouldShowContent,
    isFullyLoaded,
    progress: pageLoading.progress,
    pageState: pageLoading.pageState,
  };
}

// Hook for dashboard-specific loading coordination
export function useDashboardLoading() {
  const pageId = 'dashboard';
  const coordinated = useCoordinatedLoading(pageId);

  // Dashboard-specific loading operations
  const loadDashboardData = useCallback(async (
    operations: {
      currentCourses?: () => Promise<unknown>;
      announcements?: () => Promise<unknown>;
      assignments?: () => Promise<unknown>;
      progress?: () => Promise<unknown>;
      twoStage?: () => Promise<unknown>;
    }
  ) => {
    // Start page loading
    coordinated.startPageLoading();

    const loadingOperations = [];

    if (operations.currentCourses) {
      loadingOperations.push({
        itemId: 'current-courses',
        operation: operations.currentCourses,
        priority: 'critical' as const,
        description: 'Loading current courses',
      });
    }

    if (operations.announcements) {
      loadingOperations.push({
        itemId: 'announcements',
        operation: operations.announcements,
        priority: 'critical' as const,
        description: 'Loading announcements',
      });
    }

    if (operations.assignments) {
      loadingOperations.push({
        itemId: 'assignments',
        operation: operations.assignments,
        priority: 'critical' as const,
        description: 'Loading assignments',
      });
    }

    if (operations.progress) {
      loadingOperations.push({
        itemId: 'progress',
        operation: operations.progress,
        priority: 'normal' as const,
        description: 'Loading progress data',
      });
    }

    if (operations.twoStage) {
      loadingOperations.push({
        itemId: 'two-stage',
        operation: operations.twoStage,
        priority: 'low' as const,
        description: 'Loading additional data',
      });
    }

    try {
      // Start all operations in parallel
      const results = await coordinated.startParallelLoading(loadingOperations);
      
      // End page loading
      coordinated.endPageLoading();
      
      return results;
    } catch (error) {
      coordinated.endPageLoading();
      throw error;
    }
  }, [coordinated]);

  return {
    ...coordinated,
    loadDashboardData,
  };
}

// Hook for course page loading
export function useCoursePageLoading(courseId: string) {
  const pageId = `course-${courseId}`;
  const coordinated = useCoordinatedLoading(pageId);

  const loadCourseData = useCallback(async (
    operations: {
      courseDetails?: () => Promise<unknown>;
      assignments?: () => Promise<unknown>;
      announcements?: () => Promise<unknown>;
    }
  ) => {
    coordinated.startPageLoading();

    const loadingOperations = [];

    if (operations.courseDetails) {
      loadingOperations.push({
        itemId: 'course-details',
        operation: operations.courseDetails,
        priority: 'critical' as const,
        description: 'Loading course details',
      });
    }

    if (operations.assignments) {
      loadingOperations.push({
        itemId: 'course-assignments',
        operation: operations.assignments,
        priority: 'critical' as const,
        description: 'Loading course assignments',
      });
    }

    if (operations.announcements) {
      loadingOperations.push({
        itemId: 'course-announcements',
        operation: operations.announcements,
        priority: 'normal' as const,
        description: 'Loading course announcements',
      });
    }

    try {
      const results = await coordinated.startParallelLoading(loadingOperations);
      coordinated.endPageLoading();
      return results;
    } catch (error) {
      coordinated.endPageLoading();
      throw error;
    }
  }, [coordinated]);

  return {
    ...coordinated,
    loadCourseData,
  };
}

// Hook for managing loading timeouts and retries
export function useLoadingTimeout(pageId: string, timeoutMs: number = 30000) {
  const pageLoading = usePageLoading(pageId);

  useEffect(() => {
    if (!pageLoading.isLoading) return;

    const timeout = setTimeout(() => {
      if (pageLoading.isLoading) {
        console.warn(`Loading timeout for page ${pageId} after ${timeoutMs}ms`);
        pageLoading.endPageLoading();
      }
    }, timeoutMs);

    return () => clearTimeout(timeout);
  }, [pageLoading.isLoading, pageId, timeoutMs, pageLoading]);

  return pageLoading;
}
