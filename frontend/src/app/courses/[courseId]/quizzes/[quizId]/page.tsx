'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { quizService } from '@/services/quizService';
import { getFavoriteCourses, getCanvasCredentials } from '@/services/api';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CourseHeader } from '@/components/shared/CourseHeader';
import { CourseTabSlider } from '@/components/CourseTabSlider';
import { FeedbackChat } from '@/components/FeedbackChat';
import { Loader2, Clock } from 'lucide-react';
import Link from 'next/link';
import { getDefaultCourseColor } from '@/lib/utils';

interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

interface QuizQuestion {
  id: number;
  question_name: string;
  question_text: string;
  question_type: string;
  points_possible: number;
  answers: QuizAnswer[];
  answer?: string;
  canvas_variable_names?: string[]; // Canvas variable names for fill-in-multiple-blanks
  matches?: QuizMatch[]; // Canvas matches for matching questions
}

interface QuizMatch {
  text?: string;
  match_id?: number;
}

interface QuizAnswer {
  id: number;
  text?: string;
  html?: string;
  answer_text?: string;
  answer_html?: string;
  content?: string;
  answer?: unknown;
  weight?: number;
  blank_id?: string;
  answer_match_left?: string;
  answer_match_right?: string;
  matching_answer_incorrect_matches?: string;
  numerical_answer_type?: string;
  exact?: number;
  margin?: number;
  approximate?: number;
  precision?: number;
  answer_exact?: number;
  answer_error_margin?: number;
  flagged?: boolean;
}

interface QuizSubmission {
  id: number;
  attempt: number;
  attempts_left?: number;
  workflow_state: string;
  quiz_points_possible: number;
  score: number;
  kept_score: number;
  quiz_version: number;
  started_at: string;
  end_at: string;
  finished_at: string;
  extra_attempts: number;
  validation_token: string;
  fudge_points?: number;
}

interface Assignment {
  id: number;
  name: string;
  quiz_id: number;
  description?: string;
  due_at?: string;
  unlock_at?: string;
  lock_at?: string;
  points_possible?: number;
  question_count?: number;
  grading_type?: string;
  assignment_group_id?: number;
  grading_standard_id?: number;
  created_at?: string;
  updated_at?: string;
  peer_reviews?: boolean;
  automatic_peer_reviews?: boolean;
  position?: number;
  grade_group_students_individually?: boolean;
  anonymous_peer_reviews?: boolean;
  group_category_id?: number;
  post_to_sis?: boolean;
  moderated_grading?: boolean;
  omit_from_final_grade?: boolean;
  intra_group_peer_reviews?: boolean;
  anonymous_instructor_annotations?: boolean;
  anonymous_grading?: boolean;
  graders_anonymous_to_graders?: boolean;
  grader_count?: number;
  grader_comments_visible_to_graders?: boolean;
  final_grader_id?: number;
  grader_names_visible_to_final_grader?: boolean;
  allowed_attempts?: number;
  annotatable_attachment_id?: number;
  hide_in_gradebook?: boolean;
  secure_params?: string;
  lti_context_id?: string;
  course_id?: number;
  html_url?: string;
  submissions_download_url?: string;
  assignment_visibility?: string[];
  overrides?: unknown[];
  submission_types?: string[];
  has_submitted_submissions?: boolean;
  due_date_required?: boolean;
  max_name_length?: number;
  in_closed_grading_period?: boolean;
  is_quiz_assignment?: boolean;
  can_duplicate?: boolean;
  original_course_id?: number;
  original_assignment_id?: number;
  original_lti_resource_link_id?: number;
  original_assignment_name?: string;
  original_quiz_id?: number;
  workflow_state?: string;
  important_dates?: boolean;
  muted?: boolean;
  published?: boolean;
  only_visible_to_overrides?: boolean;
  locked_for_user?: boolean;
  submissions?: unknown[];
  discussion_topic?: unknown;
  needs_grading_count?: number;
  needs_grading_count_by_section?: unknown[];
  position_in_module?: number;
  module_ids?: number[];
  module_positions?: number[];
  published_at?: string;
  unpublishable?: boolean;
  submission?: unknown;
  use_rubric_for_grading?: boolean;
  rubric_settings?: unknown;
  rubric?: unknown[];
  assignment_group?: unknown;
  allowed_extensions?: string[];
  turnitin_enabled?: boolean;
  vericite_enabled?: boolean;
  turnitin_settings?: unknown;
  grade_info?: {
    score?: number;
    submitted_at?: string;
  };
  time_limit?: number;
  shuffle_answers?: boolean;
  one_question_at_a_time?: boolean;
  scoring_policy?: string;
}



export default function QuizPage({ params }: { params: Promise<{ courseId: string, quizId: string }> }) {
  const resolvedParams = use(params);
  const courseId = parseInt(resolvedParams.courseId);
  const assignmentId = parseInt(resolvedParams.quizId); // This is actually the assignment ID

  // State management
  const [loading, setLoading] = useState(true);
  const [quizLoading, setQuizLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quiz data
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [submission, setSubmission] = useState<QuizSubmission | null>(null);
  // Allowed attempts from status (prefer this over quiz details when available)
  const [allowedAttempts, setAllowedAttempts] = useState<number | 'unlimited' | undefined>(undefined);

  const [answers, setAnswers] = useState<Record<number, string | string[] | Record<string, string>>>({});
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [isNewQuiz, setIsNewQuiz] = useState(false); // Track if this is a "New Quizzes" (Quizzes.Next) quiz

  // New state for tab system and course color
  const [activeTab, setActiveTab] = useState<'description' | 'quiz' | 'feedback'>('description');
  const [courseColor, setCourseColor] = useState<string>(() => getDefaultCourseColor(courseId));
  const [canvasUrl, setCanvasUrl] = useState<string>('');

  const { user } = useAuth() as AuthContextType;
  const router = useRouter();



  // Helper functions

  const formatTimeLimit = (minutes: number | null | undefined): string => {
    if (!minutes) return 'No time limit';
    if (minutes < 60) return `${minutes} minutes`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours} hour${hours > 1 ? 's' : ''}`;
  };

  const formatScore = (score: number | null | undefined, totalPoints: number | null | undefined): string => {
    if (score === null || score === undefined || totalPoints === null || totalPoints === undefined) {
      return 'Not graded';
    }
    return `${score}/${totalPoints}`;
  };

  const getAnswerText = (answer: QuizAnswer): string => {
    return answer.text || answer.html || 'No answer text available';
  };

  const getDisplayQuestionName = (question: QuizQuestion, index: number) => {
    const questionName = question.question_name;

    // Check if the question name is in Arabic (contains Arabic characters)
    const arabicRegex = /[\u0600-\u06FF]/;
    const isArabic = arabicRegex.test(questionName);

    if (isArabic) {
      // If it's Arabic, provide an English fallback
      return `Question ${index + 1}`;
    }

    // If it's already in English or another Latin script, use it as is
    return questionName || `Question ${index + 1}`;
  };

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

  const getQuestionTypeLabel = (questionType: string) => {
    const questionTypes: { [key: string]: string } = {
      'multiple_choice_question': 'Multiple Choice:',
      'true_false_question': 'True/False:',
      'multiple_answers_question': 'Multiple Answer:',
      'fill_in_multiple_blanks_question': 'Fill in the Blank:',
      'essay_question': 'Essay:',
      'matching_question': 'Matching:',
      'short_answer_question': 'Short Answer:',
      'numerical_question': 'Numerical:',
      'calculated_question': 'Calculated:',
      'multiple_dropdowns_question': 'Multiple Dropdowns:',
      'file_upload_question': 'File Upload:',
      'text_only_question': 'Text Only:'
    };

    return questionTypes[questionType] || 'Question:';
  };

  const handleMultipleAnswerChange = (questionId: number, answerId: string) => {
    setAnswers(prev => {
      const currentAnswers = prev[questionId] || [];
      const answerArray = Array.isArray(currentAnswers) ? currentAnswers : [];

      if (answerArray.includes(answerId)) {
        // Remove answer if already selected
        return {
          ...prev,
          [questionId]: answerArray.filter(id => id !== answerId)
        };
      } else {
        // Add answer if not selected
        return {
          ...prev,
          [questionId]: [...answerArray, answerId]
        };
      }
    });
  };

  const handleTextAnswerChange = (questionId: number, value: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  // Helper function to clean HTML entities and artifacts from text
  const cleanHtmlText = (text: string): string => {
    if (!text) return '';

    return text
      // First, remove all HTML tags completely (including malformed ones)
      .replace(/<[^>]*>/g, '')
      // Remove any remaining input tag artifacts that might be malformed
      .replace(/input\s+[^>]*>/g, '')
      .replace(/input\s+[^=]*=[^=]*=/g, '')
      // Convert HTML entities to regular characters (more comprehensive)
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      // Remove any remaining HTML artifacts and malformed tags
      .replace(/["'>]+/g, '')
      // Remove any leftover angle brackets or malformed HTML
      .replace(/[<>]/g, '')
      // Remove CSS-like artifacts (class=, style=, etc.)
      .replace(/\b(class|style|name|type|autocomplete|width)\s*=\s*[^=\s]*/g, '')
      // Remove remaining CSS value artifacts like "text 120px; value="
      .replace(/\b(text|width|height|px|value)\s*[0-9]*\s*(px)?\s*;?\s*=?\s*/g, '')
      // Remove specific artifacts like ": &nbsp; \"" patterns
      .replace(/:\s*&nbsp;\s*["\u201C\u201D]/g, ':')
      .replace(/&nbsp;\s*["\u201C\u201D]/g, ' ')
      // Clean up extra whitespace and normalize spaces
      .replace(/\s+/g, ' ')
      .trim();
  };

  const handleFillInBlankChange = (questionId: number, blankId: string, value: string) => {
    setAnswers(prev => {
      const currentAnswers = prev[questionId] || {};
      const answersObj = typeof currentAnswers === 'object' && !Array.isArray(currentAnswers) ? currentAnswers : {};

      // Extract hash from full variable name for submission
      const hashMatch = blankId.match(/question_\d+_([a-f0-9]+)/);
      const hashKey = hashMatch ? hashMatch[1] : blankId;

      return {
        ...prev,
        [questionId]: {
          ...answersObj,
          [hashKey]: value
        }
      };
    });
  };

  const renderQuestionByType = (question: QuizQuestion) => {
    const questionType = question.question_type;

    switch (questionType) {
      case 'multiple_choice_question':
      case 'true_false_question':
        return (
          <div className="space-y-2">
            {question.answers && question.answers.length > 0 && question.answers.map((answer) => (
              <label key={answer.id} className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name={`question_${question.id}`}
                  value={answer.id.toString()}
                  checked={answers[question.id] === answer.id.toString()}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  className="h-4 w-4 text-[var(--glide-blue)] focus:ring-[var(--glide-blue)]"
                />
                <span className="text-[var(--primary-color)]">
                  {getAnswerText(answer)}
                </span>
              </label>
            ))}
          </div>
        );

      case 'multiple_answers_question':
        return (
          <div className="space-y-2">
            <p className="text-sm text-[var(--text-secondary)] mb-2">(Select all that apply)</p>
            {question.answers && question.answers.length > 0 && question.answers.map((answer) => {
              const currentAnswers = answers[question.id] || [];
              const answerArray = Array.isArray(currentAnswers) ? currentAnswers : [];
              return (
                <label key={answer.id} className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={answerArray.includes(answer.id.toString())}
                    onChange={() => handleMultipleAnswerChange(question.id, answer.id.toString())}
                    className="h-4 w-4 text-[var(--glide-blue)] focus:ring-[var(--glide-blue)]"
                  />
                  <span className="text-[var(--primary-color)]">
                    {getAnswerText(answer)}
                  </span>
                </label>
              );
            })}
          </div>
        );

      case 'essay_question':
        return (
          <div className="space-y-2">
            <textarea
              value={typeof answers[question.id] === 'string' ? answers[question.id] as string : ''}
              onChange={(e) => handleTextAnswerChange(question.id, e.target.value)}
              placeholder="Enter your essay response here..."
              className="w-full h-32 p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-vertical"
            />
          </div>
        );

      case 'short_answer_question':
      case 'numerical_question':
        return (
          <div className="space-y-2">
            <input
              type="text"
              value={typeof answers[question.id] === 'string' ? answers[question.id] as string : ''}
              onChange={(e) => handleTextAnswerChange(question.id, e.target.value)}
              placeholder="Enter your answer..."
              className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
            />
          </div>
        );

      case 'fill_in_multiple_blanks_question':

        // Extract variable names from Canvas HTML inputs
        const questionText = question.question_text || '';
        const inputMatches = questionText.match(/name="(question_\d+_[a-f0-9]+)"/g) || [];
        const variableNames = inputMatches.map(match => {
          const nameMatch = match.match(/name="(question_\d+_[a-f0-9]+)"/);
          return nameMatch ? nameMatch[1] : '';
        }).filter(Boolean);


        // Use Canvas variable names from API if available, otherwise use extracted ones
        const finalVariableNames = question.canvas_variable_names && question.canvas_variable_names.length > 0
          ? question.canvas_variable_names
          : variableNames;


        const blankAnswers = answers[question.id] || {};
        const blankAnswersObj = typeof blankAnswers === 'object' && !Array.isArray(blankAnswers) ? blankAnswers : {};

        // Split question text into parts and create inline inputs
        const parts = questionText.split(/\{\{question_\d+_[a-f0-9]+\}\}/);
        const questionElements: React.ReactNode[] = [];

        parts.forEach((part, index) => {
          // Add the text part (cleaned of HTML entities and artifacts)
          if (part) {
            const cleanedText = cleanHtmlText(part);
            if (cleanedText) {
              questionElements.push(
                <span key={`text-${index}`}>{cleanedText}</span>
              );
            }
          }

          // Add input field if there's a corresponding variable
          if (index < finalVariableNames.length) {
            const variableName = finalVariableNames[index];
            // Extract hash from full variable name for answer lookup
            const hashMatch = variableName.match(/question_\d+_([a-f0-9]+)/);
            const hashKey = hashMatch ? hashMatch[1] : variableName;

            questionElements.push(
              <input
                key={`input-${variableName}`}
                type="text"
                value={blankAnswersObj[hashKey] || ''}
                onChange={(e) => {
                  handleFillInBlankChange(question.id, variableName, e.target.value);
                }}
                placeholder=""
                aria-label={`Fill in blank ${index + 1}`}
                className="inline-block mx-1 px-2 py-1 border-2 border-[#4169E1] rounded bg-[#f8f9ff] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent min-w-[100px] max-w-[200px]"
              />
            );
          }
        });

        return (
          <div className="space-y-4">
            <div className="text-[var(--primary-color)] mb-4 leading-relaxed">
              {questionElements}
            </div>
          </div>
        );

      case 'matching_question':
        // Parse Canvas matching data structure
        const parseMatchingData = () => {
          if (!question.answers || !question.matches) {
            return { leftItems: [], rightOptions: [] };
          }

          // Based on Canvas API structure:
          // - answers array contains the categories/concepts (left-side items to match)
          // - matches array contains all the options (right-side options to choose from)

          // Left items are the categories from answers array
          const leftItems = question.answers.map(answer => ({
            id: answer.id,
            text: getAnswerText(answer),
            answer_match_left: getAnswerText(answer)
          }));

          // Right options are all the options from matches array (no filtering)
          const rightOptions = question.matches
            .filter(match => match.text) // Only filter out empty/null text
            .map(match => ({
              id: match.match_id,
              text: match.text || ''
            }));

          return { leftItems, rightOptions };
        };

        const { leftItems, rightOptions } = parseMatchingData();

        // If no proper matching data found, show error
        if (leftItems.length === 0 || rightOptions.length === 0) {
          return (
            <div className="p-4 border border-red-300 rounded bg-red-50">
              <p className="text-red-600">
                Matching question data not properly configured.
                Left items: {leftItems.length}, Right options: {rightOptions.length}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm">Debug Info</summary>
                <pre className="text-xs mt-1 bg-[var(--muted)] p-2 rounded">
                  {JSON.stringify({ answers: question.answers, matches: question.matches }, null, 2)}
                </pre>
              </details>
            </div>
          );
        }

        const matchingAnswers = answers[question.id] || {};
        const matchingAnswersObj = typeof matchingAnswers === 'object' && !Array.isArray(matchingAnswers) ? matchingAnswers : {};

        return (
          <div className="space-y-4">
            <div
              dangerouslySetInnerHTML={{ __html: question.question_text }}
              className="text-[var(--primary-color)] mb-4"
            />
            <p className="text-sm text-[var(--text-secondary)] mb-4">Match each item on the left with the correct answer on the right:</p>
            <div className="space-y-3">
              {leftItems.map((leftItem, index) => (
                <div key={leftItem.id || index} className="flex items-center space-x-4 p-3 border border-[var(--border)] rounded-lg">
                  <div className="flex-1 font-medium text-[var(--primary-color)]">
                    {leftItem.text}
                  </div>
                  <div className="flex-1">
                    <select
                      value={leftItem.id ? (matchingAnswersObj[leftItem.id] || '') : ''}
                      onChange={(e) => {
                        if (leftItem.id) {
                          handleFillInBlankChange(question.id, leftItem.id.toString(), e.target.value);
                        }
                      }}
                      className="w-full p-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                      aria-label={`Match for ${leftItem.text}`}
                    >
                      <option value="">Select a match...</option>
                      {rightOptions.map((option, optIndex) => (
                        <option key={optIndex} value={option.id}>
                          {option.text}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'file_upload_question':
        return (
          <div className="space-y-2">
            <label className="block">
              <span className="text-sm font-medium text-[var(--primary-color)] mb-2 block">
                Upload your file:
              </span>
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleTextAnswerChange(question.id, file.name);
                  }
                }}
                className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                aria-label="Upload file for answer"
              />
            </label>
            <p className="text-sm text-[var(--text-secondary)]">Upload a file for your answer</p>
          </div>
        );

      case 'text_only_question':
        return (
          <div className="space-y-2">
            <p className="text-[var(--text-secondary)] italic">This is an informational question - no answer required.</p>
          </div>
        );

      default:
        // Fallback for unknown question types
        return (
          <div className="space-y-2">
            <p className="text-red-600">Unsupported question type: {questionType}</p>
            {question.answers && question.answers.length > 0 && question.answers.map((answer) => (
              <label key={answer.id} className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name={`question_${question.id}`}
                  value={answer.id.toString()}
                  checked={answers[question.id] === answer.id.toString()}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  className="h-4 w-4 text-[var(--glide-blue)] focus:ring-[var(--glide-blue)]"
                />
                <span className="text-[var(--primary-color)]">
                  {getAnswerText(answer)}
                </span>
              </label>
            ))}
          </div>
        );
    }
  };

  // Helper functions that need access to state
  const loadQuestions = useCallback(async (quizId: number, submissionId?: number) => {
    try {
        setQuizLoading(true);
        const questionsData = await quizService.getQuizQuestions(courseId, quizId, submissionId);
        const questionsList = questionsData.data?.questions?.quiz_submission_questions ||
                             questionsData.data?.quiz_submission_questions || [];

        // Debug: Log the structure of questions and answers
        if (questionsList.length > 0) {
          if (questionsList[0].answers && questionsList[0].answers.length > 0) {
          }
        }

        setQuestions(questionsList);

        // Load existing answers
        const existingAnswers: Record<number, string> = {};
        questionsList.forEach((q: QuizQuestion) => {
          if (q.answer) {
            existingAnswers[q.id] = q.answer;
          }
        });
        setAnswers(existingAnswers);

      } catch (err: unknown) {
        setError('Failed to load quiz questions: ' + (err instanceof Error ? err.message : 'Unknown error'));
      } finally {
        setQuizLoading(false);
      }
  }, [courseId, setQuizLoading, setQuestions, setAnswers, setError]);

  const checkSubmissionStatus = useCallback(async (quizId: number) => {
    try {
      const status = await quizService.getCurrentSubmissionStatus(courseId, quizId);

      // Handle both direct quiz_submissions and nested submissionStatus
      const submissions = status.quiz_submissions || status.submissionStatus?.quiz_submissions || [];

      // Prefer quiz.allowed_attempts from status if present
      const statusQuiz = status.quiz || status.submissionStatus?.quiz;
      if (statusQuiz && typeof statusQuiz.allowed_attempts === 'number') {
        setAllowedAttempts(statusQuiz.allowed_attempts === 0 ? 'unlimited' : statusQuiz.allowed_attempts);
      }

      if (submissions.length > 0) {
        const latestSubmission = submissions[submissions.length - 1];
        setSubmission(latestSubmission);

        // If attempts_left exists, derive total = used + left
        if (typeof latestSubmission.attempts_left === 'number') {
          setAllowedAttempts((latestSubmission.attempt ?? 0) + latestSubmission.attempts_left);
        }

        if (latestSubmission.workflow_state === 'complete') {
          setQuizCompleted(true);
          // Check if there are more attempts available
          if (latestSubmission.extra_attempts > 0) {
            setQuizStarted(false); // Allow retaking
          }
        } else if (['untaken', 'pending_review'].includes(latestSubmission.workflow_state)) {
          // Do not auto-start or load questions on status check; wait for explicit user action
          // Users will click 'Start Quiz' or 'Resume Attempt' to proceed
        }

        return latestSubmission;
      } else {
        setSubmission(null);
        return null;
      }
    } catch (err) {
      console.error('Error checking submission status:', err);
      // Don't reset submission state on error, as we might have valid data from quiz start
      return null;
    }
  }, [courseId]);

  // Initialize quiz data
  useEffect(() => {
    if (!user) {
      return;
    }

    const fetchQuizData = async () => {
      try {
        setLoading(true);
        setError(null);

        const data = await quizService.getQuiz(courseId, assignmentId);
        const assignmentData = data.assignment || data;

        // Check if this is a New Quiz (Quizzes.Next) - they use external_tool submission type
        const isNewQuizType = assignmentData.submission_types?.includes('external_tool') ||
                              assignmentData.external_tool_tag_attributes ||
                              assignmentData.is_quiz_lti_assignment;

        if (isNewQuizType) {
          setIsNewQuiz(true);
          setAssignment(assignmentData);
          // Don't return error, just set flag and let UI handle it
        } else if (!assignmentData.submission_types?.includes('online_quiz')) {
          setError('This assignment is not a quiz.');
          return;
        } else {
          setAssignment(assignmentData);
        }

        // Check submission status (use actual quiz_id, not assignmentId)
        if (assignmentData.quiz_id) {
          await checkSubmissionStatus(assignmentData.quiz_id);
        }

      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
        setError(`Failed to load quiz: ${errorMessage}`);
        console.error('Quiz loading error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizData();
  }, [user, router, courseId, assignmentId, checkSubmissionStatus]);

  // Fetch course color and Canvas URL
  useEffect(() => {
    const fetchCourseData = async () => {
      try {
        // Fetch course color
        const favorites = await getFavoriteCourses();
        const favoriteData = favorites?.find((fav) => fav.id === courseId);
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

  const startQuiz = async () => {
    if (!assignment?.quiz_id) return;

    try {
      setQuizLoading(true);
      setError(null);

      // Always refresh status first
      const current = await checkSubmissionStatus(assignment.quiz_id);

      const used = current?.attempt ?? submission?.attempt ?? 0;
      const left = current?.attempts_left ?? submission?.attempts_left;
      const totalAllowed = typeof left === 'number' ? used + left : (typeof allowedAttempts === 'number' ? allowedAttempts : assignment.allowed_attempts);

      const canStartNew = (
        (current?.workflow_state === 'complete' || current?.workflow_state === 'pending_review')
        || (!current && !submission)
      ) && (
        assignment.allowed_attempts === 0 || // unlimited
        (typeof left === 'number' ? left > 0 : (typeof totalAllowed === 'number' ? used < totalAllowed : true))
      );

      if (canStartNew) {
        await quizService.startQuiz(courseId, assignment.quiz_id);
        const latest = await checkSubmissionStatus(assignment.quiz_id);
        if (latest) await loadQuestions(assignment.quiz_id, latest.id);
      } else if (current) {
        await loadQuestions(assignment.quiz_id, current.id);
      } else if (submission) {
        await loadQuestions(assignment.quiz_id, submission.id);
      } else {
        // Fallback: try opening a new one
        await quizService.startQuiz(courseId, assignment.quiz_id);
        const latest = await checkSubmissionStatus(assignment.quiz_id);
        if (latest) await loadQuestions(assignment.quiz_id, latest.id);
      }

      setQuizStarted(true);
      setQuizCompleted(false); // Reset completion state for new attempt

    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      if (errorMessage.includes('409') || errorMessage.includes('already exists')) {
        // Submission already exists, try to load it
        const latest = await checkSubmissionStatus(assignment.quiz_id);
        if (latest) {
          await loadQuestions(assignment.quiz_id, latest.id);
          setQuizStarted(true);
        }
      } else if (errorMessage.includes('501')) {
        // 501 means Canvas doesn't support this API - likely a New Quiz (Quizzes.Next)
        setIsNewQuiz(true);
        setError('This appears to be a "New Quiz" (Quizzes.Next) which must be taken directly in Canvas. Click the button below to open it in Canvas.');
      } else {
        setError('Failed to start quiz: ' + errorMessage);
      }
    } finally {
      setQuizLoading(false);
    }
  };

  const retakeQuiz = async () => {
    if (!assignment?.quiz_id || !submission?.extra_attempts) return;

    const confirmRetake = window.confirm(
      `Are you sure you want to start a new attempt? You have ${submission.extra_attempts} attempt(s) remaining.`
    );

    if (!confirmRetake) return;

    try {
      setQuizLoading(true);
      setError(null);
      setQuizCompleted(false);
      setQuizStarted(false);
      setAnswers({});

      await quizService.startQuiz(courseId, assignment.quiz_id);
      await checkSubmissionStatus(assignment.quiz_id);

      setQuizStarted(true);

    } catch (err: unknown) {
      setError('Failed to start new attempt: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setQuizLoading(false);
    }
  };

  const handleAnswerChange = (questionId: number, answerId: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answerId
    }));
  };

  const saveAnswers = async () => {
    if (!submission || !assignment) return;

    try {
      setSubmitting(true);

      const quizQuestions = Object.entries(answers).map(([questionId, answerId]) => {
        const question = questions.find(q => q.id === parseInt(questionId));
        const questionType = question?.question_type;


        let formattedAnswer: string | number | number[] | Record<string, string> | Array<{answer_id: number; match_id: string}>;

        switch (questionType) {
          case 'multiple_choice_question':
          case 'true_false_question':
            // Canvas expects: { "answer": answer_id } where answer_id is an integer
            formattedAnswer = parseInt(String(answerId));
            break;

          case 'multiple_answers_question':
            // Canvas expects: { "answer": [answer_id1, answer_id2] } array of integers
            if (Array.isArray(answerId)) {
              formattedAnswer = answerId.map(id => parseInt(String(id)));
            } else {
              formattedAnswer = [];
            }
            break;

          case 'fill_in_multiple_blanks_question':
            // Canvas expects: { "answer": { "variable": "Answer string." } }
            // Use Canvas variable names extracted from the API
            if (typeof answerId === 'object' && !Array.isArray(answerId)) {
              formattedAnswer = {};
              const userAnswers = answerId as Record<string, string | null>;

              // Extract hash values from Canvas HTML inputs and get Canvas variable names from answer object
              const questionText = question?.question_text || '';
              const inputMatches = questionText.match(/name="question_\d+_([a-f0-9]+)"/g) || [];
              const hashValues = inputMatches.map(match => {
                const hashMatch = match.match(/name="question_\d+_([a-f0-9]+)"/);
                return hashMatch ? hashMatch[1] : '';
              }).filter(Boolean);

              // Get Canvas variable names from the answer object (these are the keys Canvas expects)
              const canvasVariableNames = question?.answer && typeof question.answer === 'object'
                ? Object.keys(question.answer)
                : [];



              const extractedVariableNames = canvasVariableNames;

              // Use Canvas variable names from API if available, otherwise use extracted ones
              const finalVariableNames = question?.canvas_variable_names && question.canvas_variable_names.length > 0
                ? question.canvas_variable_names
                : extractedVariableNames;


              if (finalVariableNames.length > 0) {

                // Map user answers to Canvas variable names using the Canvas answer object keys
                // Create mapping from hash values to Canvas variable names (both should be in same order)
                const hashToCanvasMapping: Record<string, string> = {};
                hashValues.forEach((hash, index) => {
                  if (index < canvasVariableNames.length) {
                    hashToCanvasMapping[hash] = canvasVariableNames[index];
                  }
                });



                // Map user answers using the Canvas variable names
                finalVariableNames.forEach((canvasVariableName) => {
                  // Find the hash that corresponds to this Canvas variable name
                  const hashKey = Object.keys(hashToCanvasMapping).find(hash =>
                    hashToCanvasMapping[hash] === canvasVariableName
                  );

                  if (hashKey) {
                    const userValue = userAnswers[hashKey] || '';
                    if (userValue) { // Only include non-empty values
                      (formattedAnswer as Record<string, string>)[canvasVariableName] = String(userValue);
                    }
                  }
                });

              } else {
                // Fallback: try to map hash keys to generic variable names
                const hashKeys = Object.keys(userAnswers).filter(key => key.match(/^[a-f0-9]{32}$/));
                hashKeys.forEach((hashKey, index) => {
                  const value = userAnswers[hashKey];
                  if (value) {
                    // Use generic variable names as fallback
                    const fallbackVariableName = `blank_${index + 1}`;
                    (formattedAnswer as Record<string, string>)[fallbackVariableName] = String(value);
                  }
                });
              }
            } else {
              formattedAnswer = {};
            }
            break;

          case 'matching_question':
            // Canvas expects: { "answer": [{ "answer_id": id, "match_id": id }] }
            if (typeof answerId === 'object' && !Array.isArray(answerId)) {
              formattedAnswer = Object.entries(answerId).map(([answerId, matchValue]) => ({
                answer_id: parseInt(answerId),
                match_id: String(matchValue) // This might need to be converted to proper match_id
              }));
            } else {
              formattedAnswer = [];
            }
            break;

          case 'essay_question':
          case 'short_answer_question':
          case 'numerical_question':
          case 'calculated_question':
            // Canvas expects: { "answer": "Answer text." } or number for numerical
            if (questionType === 'numerical_question' || questionType === 'calculated_question') {
              const numValue = parseFloat(String(answerId));
              formattedAnswer = isNaN(numValue) ? String(answerId) : numValue;
            } else {
              formattedAnswer = String(answerId || '');
            }
            break;

          default:
            // Fallback to string
            formattedAnswer = String(answerId || '');
            break;
        }

        const questionData = {
          id: parseInt(questionId),
          answer: formattedAnswer
        };

        return questionData;
      });


      await quizService.submitQuizAnswers(
        submission.id,
        submission.attempt,
        submission.validation_token,
        quizQuestions
      );

    } catch (err: unknown) {
      setError('Failed to save answers: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  const submitQuiz = async () => {
    if (!submission || !assignment) return;

    const unansweredQuestions = questions.filter(q => !answers[q.id]);
    if (unansweredQuestions.length > 0) {
      const proceed = window.confirm(
        `You have ${unansweredQuestions.length} unanswered question(s). Are you sure you want to submit?`
      );
      if (!proceed) return;
    }

    try {
      setSubmitting(true);

      // First save answers
      await saveAnswers();

      // Then complete the quiz (with freshest submission data for the SAME submission id)
      const status = await quizService.getCurrentSubmissionStatus(courseId, assignment.quiz_id);
      const subs = status.quiz_submissions || status.submissionStatus?.quiz_submissions || [];
      const same = subs.find((s: QuizSubmission) => String(s.id) === String(submission.id)) || submission;

      await quizService.completeQuizSubmission(
        courseId,
        assignment.quiz_id,
        same.id,
        same.attempt,
        same.validation_token
      );

      setQuizCompleted(true);

    } catch (err: unknown) {
      setError('Failed to submit quiz: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  const stopQuiz = async () => {
    const confirmStop = window.confirm(
      'Are you sure you want to stop the quiz? This will reset your progress and you can start over.'
    );

    if (!confirmStop) return;

    try {
      setQuizLoading(true);
      setError(null);

      // Reset all quiz state
      setQuizStarted(false);
      setQuizCompleted(false);
      setQuestions([]);
      setAnswers({});
      setSubmission(null);

    } catch (err: unknown) {
      setError('Failed to stop quiz: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setQuizLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div>
      <Header />
      <Breadcrumb />
      <div className="px-6 py-6">
        {/* Loading State */}
        {loading && (
          <div className="bg-[var(--muted)] p-10 rounded-lg shadow-lg flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 text-[var(--glide-blue)] animate-spin mb-4" />
            <p className="text-[var(--secondary-color)]">Loading quiz details...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-[var(--muted)] p-10 rounded-lg shadow-lg">
            <div className="bg-[var(--muted)] text-[var(--primary-color)] p-4 rounded-md mb-4 border border-[var(--secondary-color)] border-opacity-20">
              <p className="font-medium">Error loading quiz details</p>
              <p className="text-sm mt-1 text-[var(--secondary-color)]">{error}</p>
            </div>
            <Link href={`/courses/${courseId}`} className="text-[var(--glide-blue)] hover:underline cursor-pointer">
              Return to course page
            </Link>
          </div>
        )}



        {/* Quiz Content */}
        {assignment && !loading && (
          <div className="shadow-lg overflow-hidden">
            {/* Course Header */}
            <CourseHeader
              title={assignment.name}
              subtitle={`Due: ${formatDate(assignment.due_at)}`}
              customColor={courseColor}
              {...(() => {
                const totalPoints = assignment.points_possible ?? submission?.quiz_points_possible ?? assignment.question_count ?? null;
                const rawScore = (assignment.grade_info?.score ?? (submission?.kept_score ?? submission?.score)) as number | undefined;
                const gradingType = assignment.grading_type;
                if (gradingType === 'percent') {
                  if (rawScore == null || totalPoints == null) return {};
                  const percent = Math.round((rawScore / totalPoints) * 100);
                  return { grade: percent };
                }
                if (rawScore == null || totalPoints == null) return {};
                const scoreValue = Number.isInteger(rawScore) ? rawScore : Math.round(rawScore);
                return { gradeText: `${scoreValue}/${totalPoints}` };
              })()}
              isSubmitted={assignment.grade_info?.submitted_at ? true : false}
            />

            {/* Content Container - seamlessly connected */}
            <div className="bg-[var(--course-surface)] rounded-b-lg">
              {/* Tab Slider */}
              <CourseTabSlider
                tabs={[
                  { id: 'description', label: 'Description' },
                  { id: 'quiz', label: 'Take Quiz' },
                  { id: 'feedback', label: 'Feedback' }
                ]}
                activeTab={activeTab}
                onTabChange={(tabId) => setActiveTab(tabId as 'description' | 'quiz' | 'feedback')}
                customColor={courseColor}
              />

              {/* Tab Content */}
              <div className="px-6 pb-6 pt-4 sm:pt-0">
                {activeTab === 'description' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    {/* Quiz Description */}
                    {assignment?.description && (
                      <div className="announcement-content mb-6" dangerouslySetInnerHTML={{ __html: assignment.description }} />
                    )}

                    {/* Quiz Details & Settings */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-0 md:gap-0">
                      {/* Quiz Details */}
                      <div className="md:border-r border-[var(--border)] md:pr-8">
                        <h4 className="text-lg font-medium text-[var(--primary-color)] mb-4">Quiz Details</h4>
                        <ul className="space-y-3 text-sm">
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Due Date</span>
                            <span className="font-medium text-[var(--primary-color)]">{formatDate(assignment?.due_at)}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Points</span>
                            <span className="font-medium text-[var(--primary-color)]">{assignment?.points_possible || 'Not specified'}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Time Limit</span>
                            <span className="font-medium text-[var(--primary-color)]">{formatTimeLimit(assignment?.time_limit)}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Attempts</span>
                            <span className="font-medium text-[var(--primary-color)]">
                              {(() => {
                                const used = submission?.attempt ?? 0;
                                const attemptsLeft = submission?.attempts_left;
                                const allowedRaw = assignment?.allowed_attempts;
                                if (typeof attemptsLeft === 'number') {
                                  const total = used + attemptsLeft;
                                  return `${used} of ${total}`;
                                }
                                if (typeof allowedAttempts === 'number') {
                                  return `${used} of ${allowedAttempts}`;
                                }
                                if (allowedAttempts === 'unlimited') {
                                  return `${used} of Unlimited`;
                                }
                                if (typeof allowedRaw === 'number') {
                                  if (allowedRaw === 0) return `${used} of Unlimited`;
                                  return `${used} of ${allowedRaw}`;
                                }
                                return `${used} of —`;
                              })()}
                            </span>
                          </li>
                        </ul>
                      </div>

                      {/* Quiz Settings */}
                      <div className="md:pl-8 mt-6 md:mt-0 border-t md:border-t-0 border-[var(--border)] pt-6 md:pt-0">
                        <h4 className="text-lg font-medium text-[var(--primary-color)] mb-4">Quiz Settings</h4>
                        <ul className="space-y-3 text-sm">
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Allowed Attempts</span>
                            <span className="font-medium text-[var(--primary-color)]">{assignment?.allowed_attempts || 'Unlimited'}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Scoring Policy</span>
                            <span className="font-medium text-[var(--primary-color)]">{assignment?.scoring_policy || 'Keep Highest'}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">Shuffle Answers</span>
                            <span className="font-medium text-[var(--primary-color)]">{assignment?.shuffle_answers ? 'Yes' : 'No'}</span>
                          </li>
                          <li className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">One at a Time</span>
                            <span className="font-medium text-[var(--primary-color)]">{assignment?.one_question_at_a_time ? 'Yes' : 'No'}</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'quiz' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    {/* Points Available Display */}
                    <div className="bg-[var(--glide-blue)] text-white p-4 rounded-lg mb-6 text-center">
                      <h3 className="text-lg font-semibold">Points Available: {assignment?.points_possible || 'Not specified'}</h3>
                    </div>

                    {/* New Quiz (Quizzes.Next) Message */}
                    {isNewQuiz && (
                      <div className="text-center">
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-6">
                          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <h3 className="text-lg font-semibold text-amber-800 mb-3">New Quiz Format Detected</h3>
                          <p className="text-amber-700 mb-4">
                            This quiz uses Canvas&apos;s &quot;New Quizzes&quot; (Quizzes.Next) format, which must be taken directly in Canvas.
                          </p>
                          <p className="text-amber-600 text-sm mb-6">
                            New Quizzes use a different system that isn&apos;t accessible through the API. Please click the button below to open this quiz in Canvas.
                          </p>
                        </div>
                        <a
                          href={assignment?.html_url || (canvasUrl ? `${canvasUrl}/courses/${courseId}/quizzes/${assignment?.quiz_id}` : `https://canvas.instructure.com/courses/${courseId}/quizzes/${assignment?.quiz_id}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                          Open Quiz in Canvas
                        </a>
                      </div>
                    )}

                    {/* Quiz Status and Actions */}
                    {!quizStarted && !quizCompleted && !isNewQuiz && (
                      <div className="text-center">
                        <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">Ready to Start?</h3>
                        <p className="text-[var(--secondary-color)] mb-6">
                          Click the button below to begin your quiz. Make sure you have enough time to complete it.
                        </p>
                        <button
                          type="button"
                          onClick={startQuiz}
                          disabled={quizLoading}
                          className="inline-flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                        >
                          {quizLoading ? (
                            <>
                              <Loader2 className="animate-spin h-4 w-4 mr-2" />
                              Starting Quiz...
                            </>
                          ) : (
                            'Start Quiz'
                          )}
                        </button>
                      </div>
                    )}

                    {/* Quiz Questions */}
                    {quizStarted && !quizCompleted && questions.length > 0 && (
                      <div className="space-y-6">
                        <div className="mb-6">
                          <h3 className="text-lg font-semibold text-[var(--primary-color)]">Quiz Questions</h3>
                        </div>

                        {/* Question List */}
                        {questions && questions.length > 0 && questions.map((question, index) => (
                          <div key={question.id} className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6">
                            <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                              {getDisplayQuestionName(question, index)}
                            </h4>
                            <div className="mb-4">
                              <p className="text-[var(--text-primary)] mb-4">
                                <strong>{getQuestionTypeLabel(question.question_type)}</strong> {cleanHtmlText(question.question_text) || 'No question text available'}
                              </p>
                            </div>

                            {/* Render question based on type */}
                            {renderQuestionByType(question)}
                          </div>
                        ))}

                        {/* Quiz Action Buttons - Moved to bottom */}
                        <div className="flex justify-center gap-2 pt-6 border-t border-[var(--border)]">
                          <button
                            type="button"
                            onClick={stopQuiz}
                            disabled={quizLoading}
                            className="inline-flex items-center px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {quizLoading ? (
                              <>
                                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                                Stopping...
                              </>
                            ) : (
                              'Stop Quiz'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={saveAnswers}
                            disabled={submitting}
                            className="inline-flex items-center px-4 py-2 bg-gray-500 text-white rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {submitting ? (
                              <>
                                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                                Saving...
                              </>
                            ) : (
                              'Save Answers'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={submitQuiz}
                            disabled={submitting}
                            className="inline-flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                          >
                            {submitting ? (
                              <>
                                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                                Submitting...
                              </>
                            ) : (
                              'Submit Quiz'
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quiz Completed */}
                    {quizCompleted && (
                      <div className="text-center space-y-6">
                        {/* Success Message Card */}
                        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-8 shadow-sm">
                          <div className="mb-6">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                            <h3 className="text-2xl font-semibold text-[var(--primary-color)] mb-3">Quiz Completed!</h3>
                            <p className="text-[var(--secondary-color)] text-lg mb-4">
                              Your quiz has been submitted successfully.
                            </p>
                          </div>

                          {/* Score Display */}
                          {submission && (
                            <div className="bg-[var(--muted)] rounded-lg p-4 mb-6">
                              <p className="text-[var(--secondary-color)] text-sm font-medium mb-1">Your Score</p>
                              <p className="text-2xl font-bold text-[var(--primary-color)]">
                                {formatScore(submission.score, submission.quiz_points_possible)}
                              </p>
                            </div>
                          )}

                          {/* Return Button */}
                          <button
                            type="button"
                            onClick={() => router.push(`/courses/${courseId}`)}
                            className="inline-flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            Return to Course
                          </button>
                        </div>

                        {/* Retake Button */}
                        {submission && submission.extra_attempts > 0 && (
                          <button
                            type="button"
                            onClick={retakeQuiz}
                            disabled={quizLoading}
                            className="inline-flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                          >
                            {quizLoading ? (
                              <>
                                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                                Starting New Attempt...
                              </>
                            ) : (
                              `Retake Quiz (${submission.extra_attempts} attempts remaining)`
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'feedback' && (
                  <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
                    <FeedbackChat
                      courseId={courseId.toString()}
                      assignmentId={assignmentId.toString()}
                      userId="self"
                      onError={(error) => setError(error)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
