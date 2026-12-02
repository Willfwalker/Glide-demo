/**
 * Type definitions for Canvas submission data
 *
 * These types define the structure of submission data received from
 * the Canvas API, including categorized attachments for annotated feedback.
 */

/**
 * Classification metadata for an attachment
 */
export interface AttachmentClassification {
  type: 'student_submission' | 'annotated_feedback';
  confidence: 'high' | 'medium' | 'low';
  reason: 'filename_keyword' | 'timestamp_and_type' | 'late_upload' | 'default';
  details?: string;
}

/**
 * Canvas attachment (file) object
 */
export interface CanvasAttachment {
  id: number;
  filename: string;
  display_name: string;
  size: number;
  content_type: string;
  url: string;
  created_at: string;
  'content-type'?: string; // Canvas API uses hyphenated key
  _classification?: AttachmentClassification; // Added by backend categorization
}

/**
 * Categorized attachments split into student submissions and instructor feedback
 */
export interface CategorizedAttachments {
  studentSubmissions: CanvasAttachment[];
  annotatedFeedback: CanvasAttachment[];
  summary?: {
    total: number;
    studentCount: number;
    feedbackCount: number;
    classifications: Array<{
      id: number;
      filename: string;
      type: string;
      confidence: string;
      reason: string;
      details?: string;
    }>;
  };
}

/**
 * Submission comment from instructor or student
 */
export interface SubmissionComment {
  id: string | number;
  author_id?: number;
  author_name: string;
  comment: string;
  created_at: string;
  author?: {
    id: number;
    display_name: string;
    html_url?: string;
    avatar_image_url?: string;
  };
}

/**
 * Canvas submission details
 */
export interface SubmissionDetails {
  id: number;
  assignment_id: number;
  user_id: number;
  submission_type: string;
  submitted_at: string;
  graded_at?: string;
  body?: string; // For text submissions
  url?: string; // For URL submissions
  grade?: string;
  score?: number;
  attachments?: CanvasAttachment[];
  categorized_attachments?: CategorizedAttachments; // Enhanced with categorization
  submission_comments?: SubmissionComment[];
  rubric_assessment?: Record<string, {
    points: number;
    comments?: string;
    rating_id?: string;
  }>;
  attempt: number;
  late: boolean;
  missing: boolean;
  excused?: boolean;
  workflow_state: string; // 'submitted', 'graded', 'pending_review', etc.
  preview_url?: string;
  submission_history?: SubmissionDetails[];
}

/**
 * API response for submission details
 */
export interface SubmissionDetailsResponse {
  status: 'success' | 'error';
  submission?: SubmissionDetails;
  error?: string;
  message?: string;
}
