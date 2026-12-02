import React, { createContext, useContext, useState, useEffect } from "react";
import { apiService, Assignment, SubmissionDetails, SubmissionComment } from "../../../../config/api";

interface AssignmentContextType {
  courseId: string;
  assignmentId: string;
  courseColor: string;
  assignment: Assignment | null;
  submissionDetails: SubmissionDetails | null;
  loading: boolean;
  submissionLoading: boolean;
  error: string | null;
  refreshAssignment: () => Promise<void>;
  refreshSubmission: () => Promise<void>;
  addComment: (comment: string) => Promise<SubmissionComment | null>;
}

const AssignmentContext = createContext<AssignmentContextType | undefined>(undefined);

interface AssignmentProviderProps {
  courseId: string;
  assignmentId: string;
  courseName: string;
  courseColor: string;
  children: React.ReactNode;
}

export function AssignmentProvider({
  courseId,
  assignmentId,
  courseName,
  courseColor,
  children,
}: AssignmentProviderProps) {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissionDetails, setSubmissionDetails] = useState<SubmissionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submissionLoading, setSubmissionLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAssignment = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all course assignments and find the specific one
      const assignments = await apiService.getCourseAssignments(courseId);
      const found = assignments.find((a) => String(a.id) === assignmentId);

      if (found) {
        // Enrich with course info
        setAssignment({
          ...found,
          courseName: courseName || found.courseName,
          courseColor: courseColor || found.courseColor,
        });
      } else {
        setError("Assignment not found");
      }
    } catch (err) {
      console.error("Error fetching assignment:", err);
      setError("Failed to load assignment");
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissionDetails = async () => {
    try {
      setSubmissionLoading(true);
      const details = await apiService.getSubmissionDetails(courseId, assignmentId);
      setSubmissionDetails(details);
    } catch (err) {
      console.error("Error fetching submission details:", err);
      // Don't set error - submission details are optional
    } finally {
      setSubmissionLoading(false);
    }
  };

  const addComment = async (comment: string): Promise<SubmissionComment | null> => {
    try {
      const newComment = await apiService.addSubmissionComment(
        courseId,
        assignmentId,
        comment,
        'self',
        submissionDetails?.attempt
      );
      // Add the new comment to the local state
      if (submissionDetails) {
        setSubmissionDetails({
          ...submissionDetails,
          comments: [...submissionDetails.comments, newComment],
        });
      }
      return newComment;
    } catch (err) {
      console.error("Error adding comment:", err);
      return null;
    }
  };

  useEffect(() => {
    if (courseId && assignmentId) {
      fetchAssignment();
      fetchSubmissionDetails();
    }
  }, [courseId, assignmentId]);

  return (
    <AssignmentContext.Provider
      value={{
        courseId,
        assignmentId,
        courseColor,
        assignment,
        submissionDetails,
        loading,
        submissionLoading,
        error,
        refreshAssignment: fetchAssignment,
        refreshSubmission: fetchSubmissionDetails,
        addComment,
      }}
    >
      {children}
    </AssignmentContext.Provider>
  );
}

export function useAssignmentContext() {
  const context = useContext(AssignmentContext);
  if (context === undefined) {
    throw new Error("useAssignmentContext must be used within an AssignmentProvider");
  }
  return context;
}
