'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ClipboardList, CheckCircle } from 'lucide-react';

interface RubricRating {
  id: string;
  points: number;
  description: string;
  long_description?: string;
}

interface RubricCriterion {
  id: string;
  description: string;
  long_description?: string;
  points: number;
  ratings?: RubricRating[];
  learning_outcome_id?: string;
}

interface RubricAssessment {
  [criterionId: string]: {
    points: number;
    rating_id?: string;
    comments?: string;
  };
}

interface SubmissionComment {
  id: string;
  author_id: number;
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

interface RubricData {
  rubric: RubricCriterion[];
  rubric_settings?: {
    title?: string;
    points_possible?: number;
    free_form_criterion_comments?: boolean;
  };
  use_rubric_for_grading?: boolean;
  points_possible?: number;
  rubric_assessment?: RubricAssessment | null;
  submission_comments?: SubmissionComment[] | null;
}

interface RubricModalProps {
  rubricData: RubricData | null;
  isOpen: boolean;
  onClose: () => void;
  assignmentName?: string;
}

export function RubricModal({ rubricData, isOpen, onClose, assignmentName }: RubricModalProps) {
  const [mounted, setMounted] = useState(false);

  // Ensure component is mounted before rendering portal
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle escape key press
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Handle click outside modal
  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  if (!isOpen || !rubricData || !mounted) return null;

  const rubricTitle = rubricData.rubric_settings?.title || 'Assignment Rubric';
  const totalPoints = rubricData.points_possible || rubricData.rubric_settings?.points_possible || 0;
  const rubricAssessment = rubricData.rubric_assessment;
  const isGraded = rubricAssessment && Object.keys(rubricAssessment).length > 0;

  // Calculate total awarded points if graded
  const awardedPoints = isGraded
    ? Object.values(rubricAssessment!).reduce((sum, assessment) => sum + (assessment.points || 0), 0)
    : null;

  // Render modal using portal to escape parent container constraints
  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9999] flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] rounded-lg shadow-xl w-[90vw] max-w-5xl h-[85vh] max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-[var(--border)]">
          <div className="flex items-center space-x-3">
            <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--glide-blue)]" />
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-[var(--primary-color)]">
                {rubricTitle}
              </h3>
              {assignmentName && (
                <p className="text-sm text-[var(--secondary-color)] mt-1">{assignmentName}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Close rubric"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="overflow-y-auto flex-1 p-4 sm:p-6">
            {/* Rubric Info */}
            <div className={`mb-6 p-4 rounded-lg border ${
              isGraded ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className={`w-5 h-5 ${isGraded ? 'text-green-600' : 'text-blue-600'}`} />
                  {isGraded ? (
                    <span className="font-medium text-green-900">
                      Score: {awardedPoints}/{totalPoints} points
                    </span>
                  ) : (
                    <span className="font-medium text-blue-900">Total Points: {totalPoints}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  {isGraded && (
                    <span className="text-sm text-green-700 bg-green-100 px-3 py-1 rounded-full">
                      Graded
                    </span>
                  )}
                  {rubricData.use_rubric_for_grading && (
                    <span className="text-sm text-blue-700 bg-blue-100 px-3 py-1 rounded-full">
                      Used for grading
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Overall Instructor Comments */}
            {rubricData.submission_comments && rubricData.submission_comments.length > 0 && (
              <div className="mb-6 p-4 rounded-lg border border-purple-200 bg-purple-50 dark:bg-purple-900/15 dark:border-purple-700/50">
                <h3 className="text-base font-semibold text-purple-900 dark:text-purple-300 mb-3 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                  </svg>
                  Instructor Feedback
                </h3>
                <div className="space-y-3">
                  {rubricData.submission_comments.map((comment, index) => (
                    <div key={comment.id || index} className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-purple-100 dark:border-purple-800/30">
                      <div className="flex items-start gap-3">
                        {comment.author?.avatar_image_url && (
                          <img
                            src={comment.author.avatar_image_url}
                            alt={comment.author_name}
                            className="w-8 h-8 rounded-full flex-shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="font-medium text-purple-900 dark:text-purple-300 text-sm">
                              {comment.author?.display_name || comment.author_name}
                            </span>
                            <span className="text-xs text-purple-600 dark:text-purple-400">
                              {new Date(comment.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit'
                              })}
                            </span>
                          </div>
                          <p className="text-sm text-purple-800 dark:text-purple-200 whitespace-pre-wrap break-words">
                            {comment.comment}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Rubric Criteria */}
            <div className="space-y-6">
              {rubricData.rubric && rubricData.rubric.length > 0 ? (
                rubricData.rubric.map((criterion, index) => (
                  <div
                    key={criterion.id || index}
                    className="border border-[var(--border)] rounded-lg overflow-hidden bg-[var(--card)] shadow-sm"
                  >
                    {/* Criterion Header */}
                    <div className={`p-4 border-b border-[var(--border)] ${
                      rubricAssessment?.[criterion.id] ? 'bg-green-50' : 'bg-[var(--muted)]'
                    }`}>
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1">
                          <h4 className="font-semibold text-[var(--primary-color)] text-base sm:text-lg">
                            {criterion.description}
                          </h4>
                          {criterion.long_description && (
                            <p className="text-sm text-[var(--secondary-color)] mt-2">
                              {criterion.long_description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          {rubricAssessment?.[criterion.id] ? (
                            <>
                              <span className="font-semibold text-green-700 text-sm sm:text-base">
                                {rubricAssessment[criterion.id].points} / {criterion.points} pts
                              </span>
                              <span className="text-xs text-green-600">Graded</span>
                            </>
                          ) : (
                            <span className="font-semibold text-[var(--glide-blue)] text-sm sm:text-base">
                              {criterion.points} pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ratings */}
                    {criterion.ratings && criterion.ratings.length > 0 && (
                      <div className="p-4">
                        {/* Desktop: Table view */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-[var(--border)]">
                                <th className="text-left py-2 px-3 text-sm font-semibold text-[var(--primary-color)]">
                                  Rating
                                </th>
                                <th className="text-left py-2 px-3 text-sm font-semibold text-[var(--primary-color)]">
                                  Description
                                </th>
                                <th className="text-right py-2 px-3 text-sm font-semibold text-[var(--primary-color)]">
                                  Points
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {criterion.ratings.map((rating, ratingIndex) => {
                                const assessment = rubricAssessment?.[criterion.id];
                                const isSelected = assessment?.rating_id === rating.id;
                                return (
                                  <tr
                                    key={rating.id || ratingIndex}
                                    className={`border-b border-gray-100 last:border-b-0 transition-colors ${
                                      isSelected
                                        ? 'bg-green-50 hover:bg-green-100 border-green-200'
                                        : 'hover:bg-[var(--muted)]'
                                    }`}
                                  >
                                    <td className="py-3 px-3">
                                      <div className="flex items-center gap-2">
                                        {isSelected && (
                                          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                                        )}
                                        <span className={`font-medium ${
                                          isSelected ? 'text-green-900' : 'text-[var(--primary-color)]'
                                        }`}>
                                          {rating.description}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <span className={`text-sm ${
                                        isSelected ? 'text-green-800' : 'text-[var(--secondary-color)]'
                                      }`}>
                                        {rating.long_description || rating.description}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-right">
                                      <span className={`font-semibold ${
                                        isSelected ? 'text-green-700' : 'text-[var(--glide-blue)]'
                                      }`}>
                                        {rating.points}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile: Card view */}
                        <div className="sm:hidden space-y-3">
                          {criterion.ratings.map((rating, ratingIndex) => {
                            const assessment = rubricAssessment?.[criterion.id];
                            const isSelected = assessment?.rating_id === rating.id;
                            return (
                              <div
                                key={rating.id || ratingIndex}
                                className={`p-3 rounded-lg border ${
                                  isSelected
                                    ? 'bg-green-50 border-green-300'
                                    : 'bg-[var(--muted)] border-[var(--border)]'
                                }`}
                              >
                                <div className="flex justify-between items-start mb-2">
                                  <div className="flex items-center gap-2">
                                    {isSelected && (
                                      <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                                    )}
                                    <span className={`font-medium ${
                                      isSelected ? 'text-green-900' : 'text-[var(--primary-color)]'
                                    }`}>
                                      {rating.description}
                                    </span>
                                  </div>
                                  <span className={`font-semibold ml-2 ${
                                    isSelected ? 'text-green-700' : 'text-[var(--glide-blue)]'
                                  }`}>
                                    {rating.points} pts
                                  </span>
                                </div>
                                {rating.long_description && rating.long_description !== rating.description && (
                                  <p className={`text-sm ${
                                    isSelected ? 'text-green-800' : 'text-[var(--secondary-color)]'
                                  }`}>
                                    {rating.long_description}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Show grading comments if available */}
                        {rubricAssessment?.[criterion.id]?.comments && (
                          <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-700/50 rounded-lg">
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300 mb-1 flex items-center gap-1">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                              </svg>
                              Instructor Notes for this Criterion:
                            </p>
                            <p className="text-sm text-amber-800 dark:text-amber-200 whitespace-pre-wrap">
                              {rubricAssessment[criterion.id].comments}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-[var(--secondary-color)]">
                  No rubric criteria available
                </div>
              )}
            </div>
          </div>

          {/* Fixed Footer */}
          <div className="border-t border-[var(--border)] p-4 bg-[var(--muted)]">
            <button
              type="button"
              onClick={onClose}
              className="w-full px-4 py-2 text-sm font-medium text-white bg-[var(--glide-blue)] rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
