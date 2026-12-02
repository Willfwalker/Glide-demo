'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Check, Target, BookOpen, ChevronRight } from 'lucide-react';

interface FeedbackData {
  score: {
    correct: number;
    total: number;
    percentage: number;
  };
  overallFeedback: string;
  strengths: string[];
  areasForImprovement: string[];
  studyRecommendations: string[];
  nextSteps: string[];
  encouragement: string;
  specificFeedback?: Array<{
    questionNumber: number;
    feedback: string;
    studyTip: string;
  }>;
}

interface PracticeQuizFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  feedback: FeedbackData | null;
}

export function PracticeQuizFeedbackModal({ isOpen, onClose, feedback }: PracticeQuizFeedbackModalProps) {
  // Handle escape key press
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen || !feedback) return null;

  // Render modal using portal
  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9999] flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] rounded-lg shadow-xl w-[90vw] max-w-3xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
          <div className="flex items-center space-x-3">
            <Sparkles className="w-6 h-6 text-[var(--glide-blue)]" />
            <div>
              <h3 className="text-xl font-semibold text-[var(--primary-color)]">
                AI Feedback & Analysis
              </h3>
              <p className="text-sm text-[var(--secondary-color)] mt-1">
                Score: {feedback.score.correct}/{feedback.score.total} ({feedback.score.percentage}%)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors rounded-lg hover:bg-[var(--muted)]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Overall Feedback */}
          <div className="mb-6">
            <h4 className="font-medium text-[var(--primary-color)] mb-2">Overall Performance</h4>
            <p className="text-[var(--secondary-color)] mb-4">{feedback.overallFeedback}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Strengths */}
              {feedback.strengths && feedback.strengths.length > 0 && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h5 className="font-medium text-green-800 mb-2">Strengths</h5>
                  <ul className="text-sm text-green-700 space-y-1">
                    {feedback.strengths.map((strength: string, index: number) => (
                      <li key={index} className="flex items-start">
                        <Check className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                        {strength}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Areas for Improvement */}
              {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <h5 className="font-medium text-yellow-800 mb-2">Areas for Improvement</h5>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {feedback.areasForImprovement.map((area: string, index: number) => (
                      <li key={index} className="flex items-start">
                        <Target className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                        {area}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Study Recommendations */}
          {feedback.studyRecommendations && feedback.studyRecommendations.length > 0 && (
            <div className="mb-6">
              <h4 className="font-medium text-[var(--primary-color)] mb-2">Study Recommendations</h4>
              <ul className="text-sm text-[var(--secondary-color)] space-y-2">
                {feedback.studyRecommendations.map((recommendation: string, index: number) => (
                  <li key={index} className="flex items-start">
                    <BookOpen className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    {recommendation}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Next Steps */}
          {feedback.nextSteps && feedback.nextSteps.length > 0 && (
            <div className="mb-6">
              <h4 className="font-medium text-[var(--primary-color)] mb-2">Next Steps</h4>
              <ul className="text-sm text-[var(--secondary-color)] space-y-2">
                {feedback.nextSteps.map((step: string, index: number) => (
                  <li key={index} className="flex items-start">
                    <ChevronRight className="w-4 h-4 mr-2 mt-0.5 text-[var(--glide-blue)] flex-shrink-0" />
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Encouragement */}
          {feedback.encouragement && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h4 className="font-medium text-blue-800 mb-2">Keep Going!</h4>
              <p className="text-blue-700">{feedback.encouragement}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end p-6 border-t border-[var(--border)]">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

