/**
 * Shared types for dashboard components
 */

export interface Course {
  id: number;
  name: string;
  course_code: string;
  grade?: number | null;
  displayName?: string;
  customColor?: string;
}

export interface FavoriteCourse {
  id: number;
  color?: string;
  displayName?: string;
}

export interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  points_possible?: number | null;
  course_id?: number;
  course_name?: string;
  course_code?: string;
  submission_types?: string[];
  is_quiz_assignment?: boolean;
  quiz_id?: number;
  discussion_topic?: {
    id: number;
    title?: string;
  } | number | null;
  submission?: {
    submitted_at?: string;
    score?: number;
    grade?: string;
    late?: boolean;
    missing?: boolean;
  };
  grade_info?: {
    submitted_at?: string;
    score?: number | null;
    graded?: boolean;
    late?: boolean;
    missing?: boolean;
  };
}

export interface Announcement {
  id: number;
  title: string;
  message?: string;
  html?: string;
  posted_at?: string;
  delayed_post_at?: string;
  context_code?: string;
  course_id?: number;
  context_name?: string;
  course_name?: string;
  course_code?: string;
  author?: {
    display_name?: string;
    avatar_image_url?: string;
  };
  attachments?: Array<{
    id: number;
    display_name: string;
    filename: string;
    url: string;
    content_type: string;
    size: number;
  }>;
}
