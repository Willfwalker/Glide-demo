'use client';

import React, { useState, useEffect, use, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getAssignmentDetails, getFavoriteCourses, createAssignmentDocument, getIdToken, getAssignmentRubric, getCanvasCredentials } from '@/services/api';
import { googleDocsService } from '@/services/googleDocsService';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { SubmissionDetails } from '@/components/SubmissionDetails';
import { SubmissionForm } from '@/components/SubmissionForm';
import { FeedbackChat } from '@/components/FeedbackChat';
import { CourseHeader } from '@/components/shared/CourseHeader';
import { CourseTabSlider } from '@/components/CourseTabSlider';
import { NamePromptModal } from '@/components/NamePromptModal';
import { NotificationBanner } from '@/components/NotificationBanner';
import { RubricModal } from '@/components/RubricModal';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import { Loader2, Edit3, ClipboardList, ExternalLink, Lock } from 'lucide-react';
import Link from 'next/link';
import { isDiscussionAssignment, getDiscussionRoute } from '@/utils/discussionUtils';
import { getDefaultCourseColor } from '@/lib/utils';
import { storeUserName } from '@/services/userNameService';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

// Define API response interface
interface AssignmentResponse {
  assignment: Assignment;
}

// Define the assignment interface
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
    attempt?: number | null;
  };
  // Canvas submission restriction properties
  locked_for_user?: boolean;
  lock_explanation?: string;
  lock_at?: string | null;
  allowed_attempts?: number; // -1 = unlimited, positive number = limited
  submission?: {
    attempt?: number;
    submitted_at?: string | null;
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

// Define favorite course interface
interface FavoriteCourse {
  id: number;
  color?: string;
  displayName?: string;
}

// Define draft interface
interface Draft {
  id: string;
  title: string;
  status: string;
  url?: string;
  created_at?: string;
  updated_at?: string;
  type?: string;
  format?: string;
  createdAt?: string;
  savedAt?: string;
  error?: string;
  warning?: string;
  documentUrl?: string;
}

export default function AssignmentDetailsPage({ params }: { params: Promise<{ courseId: string, assignmentId: string }> }) {
  // Use the 'use' hook to unwrap the params Promise
  const resolvedParams = use(params);
  const courseId = parseInt(resolvedParams.courseId);
  const assignmentId = parseInt(resolvedParams.assignmentId);
  const searchParams = useSearchParams();
  const fromContext = searchParams.get('from');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissionMessage, setSubmissionMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'description' | 'draft' | 'submission' | 'feedback'>('description');
  const [courseColor, setCourseColor] = useState<string>(() => getDefaultCourseColor(courseId));
  const [canvasUrl, setCanvasUrl] = useState<string>('');
  const [creatingDoc, setCreatingDoc] = useState<string | null>(null);
  const [pendingDocCreation, setPendingDocCreation] = useState<{format: string, assignmentId: string} | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [showNewAttemptForm, setShowNewAttemptForm] = useState(false);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);

  // Draft state for submission form (like discussion)
  const [submissionDraftText, setSubmissionDraftText] = useState<string>('');
  const [submissionDraftUrl, setSubmissionDraftUrl] = useState<string>('');
  const [submissionDraftComment, setSubmissionDraftComment] = useState<string>('');
  const [hasUnsavedSubmission, setHasUnsavedSubmission] = useState(false);

  // Rubric state
  const [showRubricModal, setShowRubricModal] = useState(false);
  const [rubricData, setRubricData] = useState<any>(null);
  const [rubricLoading, setRubricLoading] = useState(false);

  const { user } = useAuth() as AuthContextType;
  const router = useRouter();

  // Fetch rubric for the assignment
  const fetchRubric = useCallback(async () => {
    if (!user || !courseId || !assignmentId) return;

    try {
      setRubricLoading(true);

      const response = await getAssignmentRubric(courseId, assignmentId);

      if (response.status === 'success' && response.data) {
        setRubricData(response.data);
        setShowRubricModal(true);
      } else {
        throw new Error(response.message || 'No rubric found for this assignment');
      }
    } catch (err: unknown) {
      console.error('Failed to fetch rubric:', err);
      setSubmissionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load rubric'
      });
      setTimeout(() => setSubmissionMessage(null), 5000);
    } finally {
      setRubricLoading(false);
    }
  }, [user, courseId, assignmentId]);

  // Fetch drafts for the assignment
  const fetchDrafts = useCallback(async () => {
    if (!user || !assignmentId) return;

    try {
      setDraftsLoading(true);
      setDraftsError(null);

      const response = await googleDocsService.getAssignmentDrafts(assignmentId.toString()) as { success: boolean; drafts?: Draft[]; message?: string };

      if (response.success) {
        setDrafts(response.drafts || []);
      } else {
        throw new Error(response.message || 'Failed to fetch drafts');
      }
    } catch (err: unknown) {
      console.error('Failed to fetch drafts:', err);
      setDraftsError(err instanceof Error ? err.message : 'Failed to fetch drafts');
      setDrafts([]);
    } finally {
      setDraftsLoading(false);
    }
  }, [user, assignmentId]);

  // Handle name save
  const handleNameSave = useCallback(async (name: string) => {
    try {
      // Store the name
      await storeUserName(name);

      // Close the modal
      setShowNamePrompt(false);

      // Retry document creation if there's a pending request
      if (pendingDocCreation) {
        const result = await createAssignmentDocument(pendingDocCreation.assignmentId, pendingDocCreation.format) as { success: boolean; documentUrl?: string; message?: string };

        if (result.success && result.documentUrl) {
          window.open(result.documentUrl, '_blank');
          setSubmissionMessage({
            type: 'success',
            text: `${pendingDocCreation.format} document created successfully!`
          });
          setTimeout(() => setSubmissionMessage(null), 5000);

          // Refresh drafts to show the new document
          await fetchDrafts();
        }

        // Clear pending state
        setPendingDocCreation(null);
        setCreatingDoc(null);
      }
    } catch (error) {
      console.error('Error saving name:', error);
      setSubmissionMessage({
        type: 'error',
        text: 'Failed to save name. Please try again.'
      });
      setTimeout(() => setSubmissionMessage(null), 5000);
    }
  }, [pendingDocCreation, fetchDrafts]);

  // Handle OAuth success
  const handleOAuthSuccess = useCallback(async (code: string) => {
    if (!user || !pendingDocCreation) return;

    try {
      // Exchange code for tokens
      const token = await getIdToken();
      const response = await fetch('http://localhost:3001/api/google/oauth-callback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ code })
      });

      if (!response.ok) {
        throw new Error('Failed to exchange OAuth code');
      }

      // Now retry the document creation
      const result = await createAssignmentDocument(pendingDocCreation.assignmentId, pendingDocCreation.format) as { success: boolean; documentUrl?: string; message?: string };

      if (result.success && result.documentUrl) {
        window.open(result.documentUrl, '_blank');
        setSubmissionMessage({
          type: 'success',
          text: `${pendingDocCreation.format} document created successfully!`
        });
        setTimeout(() => setSubmissionMessage(null), 5000);

        // Refresh drafts to show the new document
        await fetchDrafts();
      }
    } catch (error) {
      console.error('OAuth callback error:', error);
      setSubmissionMessage({
        type: 'error',
        text: `Failed to complete authentication: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
      setTimeout(() => setSubmissionMessage(null), 5000);
    } finally {
      setPendingDocCreation(null);
      setCreatingDoc(null);
    }
  }, [user, pendingDocCreation, fetchDrafts]);

  // Handle OAuth callback messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
        handleOAuthSuccess(event.data.code);
      } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
        setSubmissionMessage({
          type: 'error',
          text: `OAuth error: ${event.data.error}`
        });
        setTimeout(() => setSubmissionMessage(null), 5000);
        setCreatingDoc(null);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [handleOAuthSuccess, pendingDocCreation]);

  // Fetch favorite course color and Canvas URL
  useEffect(() => {
    const fetchCourseData = async () => {
      try {
        // Fetch course color
        const favorites = await getFavoriteCourses() as FavoriteCourse[];
        const favoriteData = favorites?.find((fav: FavoriteCourse) => fav.id === courseId);

        if (favoriteData?.color) {
          setCourseColor(favoriteData.color);
        } else {
          // Use default color if no custom color is set
          setCourseColor(getDefaultCourseColor(courseId));
        }

        // Fetch Canvas URL from user credentials
        const credentials = await getCanvasCredentials();
        if (credentials?.canvasUrl) {
          setCanvasUrl(credentials.canvasUrl);
        }
      } catch (error) {
        console.error('Error fetching course data:', error);
        // Use default color if fetch fails
        setCourseColor(getDefaultCourseColor(courseId));
      }
    };

    if (user) {
      fetchCourseData();
    }
  }, [user, courseId]);

  // Fetch assignment details function (extracted so we can call it on refresh)
  const fetchAssignmentDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await getAssignmentDetails(courseId, assignmentId) as AssignmentResponse;

      // Check if this is a discussion assignment and redirect to discussion interface
      const assignment = response.assignment;

      if (isDiscussionAssignment(assignment)) {
        const discussionRoute = getDiscussionRoute(courseId, assignment);
        if (discussionRoute) {
          router.push(discussionRoute);
          return;
        }
      }

      // Check if this is a quiz assignment and redirect to quiz interface
      const isQuizAssignment = assignment.submission_types?.includes('online_quiz') || assignment.is_quiz_assignment;

      if (isQuizAssignment) {
        router.push(`/courses/${courseId}/quizzes/${assignmentId}`);
        return;
      }

      setAssignment(assignment);

      // Fetch drafts for this assignment
      await fetchDrafts();
    } catch (err: unknown) {
      console.error('Failed to fetch assignment details:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch assignment details');
    } finally {
      setLoading(false);
    }
  }, [courseId, assignmentId, router, fetchDrafts]);

  // Fetch assignment details when the component mounts
  useEffect(() => {
    if (!user) {
      return;
    }

    fetchAssignmentDetails();
  }, [user, fetchAssignmentDetails]);





  // Submission handlers
  const handleSubmissionSuccess = async () => {
    setSubmissionMessage({ type: 'success', text: 'Assignment submitted successfully!' });
    setShowNewAttemptForm(false);
    // Clear draft
    setSubmissionDraftText('');
    setSubmissionDraftUrl('');
    setSubmissionDraftComment('');
    setHasUnsavedSubmission(false);
    // Refresh assignment details to show updated submission status (no reload!)
    await fetchAssignmentDetails();
  };

  const handleSubmissionError = (error: string) => {
    setSubmissionMessage({ type: 'error', text: error });
  };

  const handleNewAttempt = () => {
    setShowNewAttemptForm(true);
    setSubmissionMessage(null);
  };

  // Handle draft changes (like discussion)
  const handleSubmissionDraftChange = (text: string, url: string, comment: string) => {
    setSubmissionDraftText(text);
    setSubmissionDraftUrl(url);
    setSubmissionDraftComment(comment);
    setHasUnsavedSubmission(text.trim().length > 0 || url.trim().length > 0 || comment.trim().length > 0);
  };

  // Handle creating assignment document
  const handleCreateAssignmentDoc = useCallback(async (format: string) => {
    if (!assignment) return;

    try {
      setCreatingDoc(format);
      const result = await createAssignmentDocument(assignment.id.toString(), format) as { success: boolean; documentUrl?: string; message?: string };

      if (result.success && result.documentUrl) {
        // Open the document in a new tab
        window.open(result.documentUrl, '_blank');
        setSubmissionMessage({
          type: 'success',
          text: `${format} document created successfully!`
        });
        // Clear message after 5 seconds
        setTimeout(() => setSubmissionMessage(null), 5000);

        // Refresh drafts to show the new document
        await fetchDrafts();
      }
    } catch (error: unknown) {
      console.error('Error creating assignment document:', error);

      // Handle user name required error
      const requiresUserName = error && typeof error === 'object' && 'requiresUserName' in error;
      if (requiresUserName) {
        // Set pending creation state so we can retry after name is provided
        setPendingDocCreation({ format, assignmentId: assignment.id.toString() });

        // Show name prompt modal
        setShowNamePrompt(true);

        // Don't clear the creating state yet - wait for name to be provided
        return;
      }

      // Handle Google OAuth error specially
      const isGoogleAuthError = error && typeof error === 'object' && (
        'isGoogleAuthError' in error ||
        'requiresAuth' in error ||
        ('status' in error && (error as { status: number }).status === 401)
      );
      if (isGoogleAuthError) {
        // Set pending creation state so we can retry after OAuth
        setPendingDocCreation({ format, assignmentId: assignment.id.toString() });

        // Show the Google Auth modal for user to authenticate
        setShowGoogleAuthModal(true);

        // Don't clear the creating state yet - wait for OAuth completion
        return;
      } else {
        setSubmissionMessage({
          type: 'error',
          text: `Failed to create ${format} document: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }

      // Clear message after 10 seconds for auth errors, 5 for others
      setTimeout(() => setSubmissionMessage(null), isGoogleAuthError ? 10000 : 5000);
    } finally {
      setCreatingDoc(null);
    }
  }, [assignment, fetchDrafts]);


  // Helper function to format date
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return 'No due date';

    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return 'Invalid date';
    }
  };

  if (!user) {
    return null; // Will redirect in useEffect
  }

  // Determine header title based on where we came from
  const headerTitle = fromContext === 'planning' ? 'Planning' : 'Dashboard';

  return (
    <div>
      <Header title={headerTitle} />
      <Breadcrumb />
      <div className="px-6 py-6 sm:py-6">
        {loading ? (
          <div className="bg-[var(--course-surface)] p-10 rounded-lg shadow-lg flex flex-col items-center justify-center py-12 border border-[var(--border)]">
            <Loader2 className="h-8 w-8 text-[var(--glide-blue)] animate-spin mb-4" />
            <p className="text-[var(--secondary-color)]">Loading assignment details...</p>
          </div>
        ) : error ? (
          <div className="bg-[var(--course-surface)] p-10 rounded-lg shadow-lg border border-[var(--border)]">
            <div className="bg-[var(--muted)] text-[var(--primary-color)] p-4 rounded-md mb-4 border border-[var(--secondary-color)] border-opacity-20">
              <p className="font-medium">Error loading assignment details</p>
              <p className="text-sm mt-1 text-[var(--secondary-color)]">{error}</p>
            </div>
            <Link href={`/courses/${courseId}`} className="text-[var(--glide-blue)] hover:underline">
              Return to course page
            </Link>
          </div>
        ) : assignment ? (
          <div className="space-y-6">

            {/* Integrated Header and Content Container */}
            <div className="shadow-lg overflow-hidden">
              {/* Course Header */}
              <CourseHeader
                title={assignment.name}
                subtitle={(() => {
                  const dueText = `Due: ${formatDate(assignment.due_at)}`;
                  let pointsText = '';

                  if (assignment.points_possible !== undefined && assignment.points_possible !== null) {
                    if (assignment.grade_info?.score !== undefined && assignment.grade_info?.score !== null) {
                      // Graded - show score/total
                      const scoreValue = Number.isInteger(assignment.grade_info.score)
                        ? assignment.grade_info.score
                        : Math.round(assignment.grade_info.score);
                      pointsText = ` • ${scoreValue}/${assignment.points_possible}`;
                    } else {
                      // Not graded - show -/total
                      pointsText = ` • –/${assignment.points_possible}`;
                    }
                  }

                  return dueText + pointsText;
                })()}
                customColor={courseColor}
                grade={assignment.grade_info?.score !== null && assignment.grade_info?.score !== undefined && assignment.points_possible
                  ? (assignment.grade_info.score / assignment.points_possible) * 100
                  : null}
                gradeText={assignment.grade_info?.score !== null && assignment.grade_info?.score !== undefined && assignment.points_possible
                  ? `${assignment.grade_info.score}/${assignment.points_possible}`
                  : undefined}
                isSubmitted={assignment.grade_info?.submitted_at ? true : false}
              />


              {/* Content Container - seamlessly connected */}
              <div className="bg-[var(--course-surface)] rounded-b-lg">
                {/* Tab Slider */}
                <CourseTabSlider
                  tabs={[
                    { id: 'description', label: 'Description' },
                    { id: 'draft', label: 'Your Draft' },
                    { id: 'submission', label: hasUnsavedSubmission ? 'Submission •' : 'Submission' },
                    { id: 'feedback', label: 'Feedback' }
                  ]}
                  activeTab={activeTab}
                  onTabChange={(tabId) => setActiveTab(tabId as 'description' | 'draft' | 'submission' | 'feedback')}
                  customColor={courseColor}
                />

                {/* Tab Content */}
                <div className="px-6 pb-6 pt-4 sm:pt-0">
                {activeTab === 'description' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    {/* External Tool Assignment Notice */}
                    {(assignment.is_external_tool || assignment.submission_types?.includes('external_tool')) && (
                      <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/15 border border-blue-200 dark:border-blue-700/50 rounded-lg">
                        <div className="flex items-start gap-3">
                          <ExternalLink className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <h3 className="font-medium text-blue-900 dark:text-blue-300 mb-1">External Tool Assignment</h3>
                            <p className="text-sm text-blue-700 dark:text-blue-400/90 mb-3">
                              This assignment uses an external tool (like McGraw Hill, Pearson, etc.).
                              Click the button below to open the assignment in a new tab.
                            </p>
                            <a
                              href={assignment.html_url || (canvasUrl ? `${canvasUrl}/courses/${courseId}/assignments/${assignmentId}` : '#')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                            >
                              <ExternalLink className="h-4 w-4" />
                              Open Assignment
                            </a>
                          </div>
                        </div>
                      </div>
                    )}
                    {assignment.description ? (
                      <div
                        className="announcement-content"
                        dangerouslySetInnerHTML={{ __html: assignment.description }}
                      />
                    ) : (
                      <p className="text-[var(--secondary-color)]">No description available.</p>
                    )}
                  </div>
                )}

                {activeTab === 'draft' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-4 sm:p-8">
                    {/* Existing Drafts Section */}
                    {draftsLoading ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        <p className="text-[var(--secondary-color)]">Loading drafts...</p>
                      </div>
                    ) : draftsError ? (
                      <div className="text-center py-8">
                        <p className="text-red-600 mb-4">Error loading drafts: {draftsError}</p>
                        <button
                          onClick={fetchDrafts}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : drafts.length > 0 ? (
                      <div className="mb-8">
                        <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">Your Drafts</h3>
                        <div className="space-y-4">
                          {drafts.map((draft, index) => (
                            <div key={draft.id || index} className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-3 sm:p-4 hover:shadow-md transition-shadow mobile-card w-full">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-medium text-[var(--primary-color)] truncate">{draft.title}</h4>
                                    {/* Status badge - hidden on mobile */}
                                    <span className={`hidden sm:inline-flex text-xs px-2 py-1 rounded-full flex-shrink-0 ${
                                      draft.status === 'available' ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300' :
                                      draft.status === 'deleted' ? 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300' :
                                      'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300'
                                    }`}>
                                      {googleDocsService.getStatusIcon(draft.status)} {draft.status}
                                    </span>
                                  </div>
                                  <div className="text-sm text-[var(--secondary-color)] space-y-1">
                                    <p className="truncate">Type: {googleDocsService.getDocumentTypeDisplay(draft.type || '', draft.format || '')}</p>
                                    {/* Created date - hidden on mobile */}
                                    <p className="hidden sm:block">Created: {googleDocsService.formatDate(draft.createdAt || draft.savedAt || '')}</p>
                                    {draft.error && (
                                      <p className="text-red-600 text-xs">⚠️ {draft.error}</p>
                                    )}
                                    {draft.warning && (
                                      <p className="text-yellow-600 text-xs">⚠️ {draft.warning}</p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex gap-2 flex-shrink-0">
                                  {draft.status === 'available' && draft.documentUrl && (
                                    <>
                                      {/* Desktop: Continue Editing button */}
                                      <a
                                        href={draft.documentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hidden sm:inline-flex px-3 py-1 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                                      >
                                        Continue Editing
                                      </a>
                                      {/* Mobile: Simple edit icon */}
                                      <a
                                        href={draft.documentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="sm:hidden p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors touch-manipulation flex items-center justify-center"
                                        title="Edit draft"
                                      >
                                        <Edit3 className="h-4 w-4" />
                                      </a>
                                    </>
                                  )}
                                  {draft.status === 'deleted' && (
                                    <button
                                      onClick={() => handleCreateAssignmentDoc(draft.format || 'MLA')}
                                      className="px-3 py-1 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors cursor-pointer"
                                    >
                                      Recreate
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <hr className="my-8 border-[var(--border)]" />
                      </div>
                    ) : null}

                    {/* Create New Draft Section */}
                    <div className="text-center py-8">
                      <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                        {drafts.length > 0 ? 'Create New Draft' : 'Create Your First Draft'}
                      </h3>
                      <p className="text-[var(--secondary-color)] mb-8">
                        {drafts.length > 0 ? 'Start a new document for this assignment' : 'Your draft will appear above after you create it'}
                      </p>
                      {/* Desktop: Horizontal layout */}
                      <div className="hidden sm:flex justify-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('MLA')}
                          disabled={creatingDoc === 'MLA'}
                          className="px-6 py-2 border border-[var(--border)] rounded-full text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {creatingDoc === 'MLA' ? 'Creating...' : 'MLA'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('APA')}
                          disabled={creatingDoc === 'APA'}
                          className="px-6 py-2 border border-[var(--border)] rounded-full text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {creatingDoc === 'APA' ? 'Creating...' : 'APA'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('Chicago')}
                          disabled={creatingDoc === 'Chicago'}
                          className="px-6 py-2 border border-[var(--border)] rounded-full text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {creatingDoc === 'Chicago' ? 'Creating...' : 'Chicago'}
                        </button>
                      </div>
                      {/* Mobile: Vertical layout */}
                      <div className="flex flex-col gap-3 sm:hidden max-w-xs mx-auto">
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('MLA')}
                          disabled={creatingDoc === 'MLA'}
                          className="w-full px-6 py-3 border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer touch-manipulation"
                        >
                          {creatingDoc === 'MLA' ? 'Creating...' : 'MLA'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('APA')}
                          disabled={creatingDoc === 'APA'}
                          className="w-full px-6 py-3 border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer touch-manipulation"
                        >
                          {creatingDoc === 'APA' ? 'Creating...' : 'APA'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateAssignmentDoc('Chicago')}
                          disabled={creatingDoc === 'Chicago'}
                          className="w-full px-6 py-3 border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--secondary-color)] hover:bg-[var(--muted)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer touch-manipulation"
                        >
                          {creatingDoc === 'Chicago' ? 'Creating...' : 'Chicago'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'submission' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    {/* Check if assignment is locked for submissions */}
                    {assignment.locked_for_user ? (
                      <div className="text-center py-8">
                        <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full mx-auto mb-4 flex items-center justify-center">
                          <Lock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
                        </div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                          Submissions Locked
                        </h3>
                        <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                          {assignment.lock_explanation || 'This assignment is no longer accepting submissions.'}
                        </p>
                        {assignment.lock_at && (
                          <p className="text-sm text-[var(--text-tertiary)] mt-3">
                            Locked since: {new Date(assignment.lock_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        )}
                        {assignment.html_url && (
                          <a
                            href={assignment.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 mt-4 text-sm text-[var(--glide-blue)] hover:underline"
                          >
                            View in Canvas
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    ) : assignment.grade_info?.submitted_at && !showNewAttemptForm ? (
                      <SubmissionDetails
                        courseId={courseId}
                        assignmentId={assignmentId}
                        onError={(error) => setSubmissionMessage({ type: 'error', text: error })}
                        onNewAttempt={handleNewAttempt}
                        isLocked={assignment.locked_for_user}
                        allowedAttempts={assignment.allowed_attempts}
                        currentAttempt={assignment.submission?.attempt || assignment.grade_info?.attempt}
                      />
                    ) : (
                      <div>
                        {assignment.grade_info?.submitted_at && showNewAttemptForm && (
                          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/15 border border-blue-200 dark:border-blue-700/50 rounded-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-sm font-semibold text-blue-900 dark:text-blue-300">
                                  Submitting New Attempt
                                </p>
                                <p className="text-xs text-blue-700 dark:text-blue-400/90 mt-1">
                                  Your previous submission (Attempt {assignment.submission?.attempt || assignment.grade_info?.attempt || 1}) is saved
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowNewAttemptForm(false)}
                                className="text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 text-sm font-medium hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                        <SubmissionForm
                          courseId={courseId}
                          assignmentId={assignmentId}
                          submissionTypes={assignment.submission_types || []}
                          onSubmissionSuccess={handleSubmissionSuccess}
                          onSubmissionError={handleSubmissionError}
                          draftText={submissionDraftText}
                          draftUrl={submissionDraftUrl}
                          draftComment={submissionDraftComment}
                          onDraftChange={handleSubmissionDraftChange}
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'feedback' && (
                  <FeedbackChat
                    courseId={courseId.toString()}
                    assignmentId={assignmentId.toString()}
                    userId="self"
                    onError={(error) => setError(error)}
                  />
                )}

                  {/* Action buttons */}
                  <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
                    <button
                      onClick={fetchRubric}
                      disabled={rubricLoading}
                      className="course-action-primary px-4 py-2 bg-[var(--card)] dark:bg-[#22314D] border border-[var(--glide-blue)] dark:border-[rgba(255,255,255,0.08)] text-[var(--glide-blue)] dark:text-[#93C5FD] rounded-md text-sm font-medium hover:bg-[var(--muted)] dark:hover:bg-[#26385A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                    >
                      {rubricLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Loading...
                        </>
                      ) : (
                        <>
                          <ClipboardList className="h-4 w-4" />
                          View Rubric
                        </>
                      )}
                    </button>
                    <a
                      href={assignment.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="course-action-primary px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md text-sm font-medium hover:opacity-90 dark:hover:opacity-100 dark:hover:bg-[#26385A] transition-colors text-center"
                    >
                      View in Canvas
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[var(--muted)] p-10 rounded-lg shadow-lg">
            <p className="text-[var(--secondary-color)]">Assignment not found.</p>
          </div>
        )}
      </div>

      {/* Name Prompt Modal */}
      <NamePromptModal
        open={showNamePrompt}
        onOpenChange={setShowNamePrompt}
        onSave={handleNameSave}
        title="Enter Your Name"
        description="We need your name to create documents with proper headers. Please enter your full name."
      />

      {/* Notification Banner */}
      {submissionMessage && (
        <NotificationBanner
          type={submissionMessage.type}
          message={submissionMessage.text}
          onClose={() => setSubmissionMessage(null)}
        />
      )}

      {/* Rubric Modal */}
      <RubricModal
        rubricData={rubricData}
        isOpen={showRubricModal}
        onClose={() => setShowRubricModal(false)}
        assignmentName={assignment?.name}
      />

      {/* Google Auth Modal */}
      <GoogleAuthModal
        isOpen={showGoogleAuthModal}
        onClose={() => {
          setShowGoogleAuthModal(false);
          setPendingDocCreation(null);
          setCreatingDoc(null);
        }}
        onSuccess={async () => {
          setShowGoogleAuthModal(false);
          if (pendingDocCreation) {
            try {
              const result = await createAssignmentDocument(pendingDocCreation.assignmentId, pendingDocCreation.format) as { success: boolean; documentUrl?: string; message?: string };
              if (result.success && result.documentUrl) {
                window.open(result.documentUrl, '_blank');
                setSubmissionMessage({
                  type: 'success',
                  text: `${pendingDocCreation.format} document created successfully!`
                });
                setTimeout(() => setSubmissionMessage(null), 5000);
                await fetchDrafts();
              }
            } catch (retryError) {
              console.error('Error retrying document creation after auth:', retryError);
              setSubmissionMessage({
                type: 'error',
                text: `Failed to create document: ${retryError instanceof Error ? retryError.message : 'Unknown error'}`
              });
              setTimeout(() => setSubmissionMessage(null), 5000);
            } finally {
              setPendingDocCreation(null);
              setCreatingDoc(null);
            }
          }
        }}
        title="Google Authentication Required"
        description="To create assignment documents in Google Docs, please authenticate with Google."
      />
    </div>
  );
}
