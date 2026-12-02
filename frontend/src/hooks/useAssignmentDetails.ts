import { useState, useCallback } from 'react';
import { getAssignmentDetails } from '../services/api';

interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  points_possible?: number | null;
  html_url?: string;
  course_name?: string;
  course_code?: string;
  course_id?: number;
  description?: string;
  submission_types?: string[];
  is_quiz_assignment?: boolean;
  quiz_id?: number;
  discussion_topic?: {
    id: number;
    title?: string;
  } | number | null;
  grade_info?: {
    score: number | null;
    grade: string | null;
    submitted_at: string | null;
    late: boolean;
    missing: boolean;
    graded: boolean;
    points_possible: number | null;
    percentage: string | null;
  };
  // External tool (LTI) assignment properties
  is_external_tool?: boolean;
  external_tool_url?: string | null;
  external_tool_tag_attributes?: {
    url?: string;
    new_tab?: boolean;
    resource_link_id?: string;
  } | null;
}

interface AssignmentResponse {
  assignment: Assignment;
}

interface UseAssignmentDetailsReturn {
  detailedAssignments: Record<string, Assignment>;
  loadingDetails: Record<string, boolean>;
  errors: Record<string, string>;
  loadAssignmentDetails: (courseId: string, assignmentId: string) => Promise<Assignment | null>;
  isDetailLoaded: (assignmentId: string) => boolean;
  isDetailLoading: (assignmentId: string) => boolean;
  clearCache: () => void;
}

/**
 * Hook for managing on-demand assignment details loading
 * Provides caching and loading state management for assignment details
 */
export const useAssignmentDetails = (): UseAssignmentDetailsReturn => {
  const [detailedAssignments, setDetailedAssignments] = useState<Record<string, Assignment>>({});
  const [loadingDetails, setLoadingDetails] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const loadAssignmentDetails = useCallback(async (courseId: string, assignmentId: string): Promise<Assignment | null> => {
    const key = `${courseId}-${assignmentId}`;
    
    // Return cached data if available
    if (detailedAssignments[key]) {
      return detailedAssignments[key];
    }

    // Return null if already loading
    if (loadingDetails[key]) {
      return null;
    }

    try {
      
      // Set loading state
      setLoadingDetails(prev => ({ ...prev, [key]: true }));
      setErrors(prev => ({ ...prev, [key]: '' }));

      // Fetch detailed assignment data
      const response = await getAssignmentDetails(parseInt(courseId), parseInt(assignmentId)) as AssignmentResponse;
      const detailedAssignment = response.assignment;

      // Cache the detailed assignment
      setDetailedAssignments(prev => ({ ...prev, [key]: detailedAssignment }));
      
      return detailedAssignment;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load assignment details';
      console.error(`[Assignment Details] Error loading details for assignment ${assignmentId}:`, error);
      
      // Set error state
      setErrors(prev => ({ ...prev, [key]: errorMessage }));
      return null;

    } finally {
      // Clear loading state
      setLoadingDetails(prev => ({ ...prev, [key]: false }));
    }
  }, [detailedAssignments, loadingDetails]);

  const isDetailLoaded = useCallback((assignmentId: string) => {
    // Check if we have detailed data for any course (since assignmentId should be unique)
    return Object.keys(detailedAssignments).some(key => key.endsWith(`-${assignmentId}`));
  }, [detailedAssignments]);

  const isDetailLoading = useCallback((assignmentId: string) => {
    // Check if we're loading details for any course (since assignmentId should be unique)
    return Object.keys(loadingDetails).some(key => key.endsWith(`-${assignmentId}`) && loadingDetails[key]);
  }, [loadingDetails]);

  const clearCache = useCallback(() => {
    setDetailedAssignments({});
    setLoadingDetails({});
    setErrors({});
  }, []);

  return {
    detailedAssignments,
    loadingDetails,
    errors,
    loadAssignmentDetails,
    isDetailLoaded,
    isDetailLoading,
    clearCache
  };
};
