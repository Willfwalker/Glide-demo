'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Star, Sparkles, Wrench, Bug, Palette, ChevronRight } from 'lucide-react';
import { usePatchNotesSurvey } from '@/hooks/usePatchNotesSurvey';

interface PatchNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PatchNotesModal({ isOpen, onClose }: PatchNotesModalProps) {
  const [mounted, setMounted] = useState(false);
  const [currentStep, setCurrentStep] = useState<'survey' | 'notes'>('survey');
  const { submitSurvey } = usePatchNotesSurvey();
  const [submitting, setSubmitting] = useState(false);

  // Survey state
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [usedTools, setUsedTools] = useState<string[]>([]);
  const [wouldUseLectureNotetaker, setWouldUseLectureNotetaker] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleClose = async () => {
    // If user closes during survey step, submit empty survey
    if (currentStep === 'survey') {
      try {
        await submitSurvey({
          rating: 0,
          usedTools: [],
          wouldUseLectureNotetaker: '',
          feedback: ''
        });
      } catch (error) {
        console.error('Error submitting empty survey on close:', error);
      }
    }
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const handleToolToggle = (tool: string) => {
    setUsedTools(prev => 
      prev.includes(tool) 
        ? prev.filter(t => t !== tool)
        : [...prev, tool]
    );
  };

  const handleContinue = async () => {
    setSubmitting(true);
    try {
      // Submit survey data to Firebase
      await submitSurvey({
        rating,
        usedTools,
        wouldUseLectureNotetaker,
        feedback
      });

      // Move to patch notes step
      setCurrentStep('notes');
    } catch (error) {
      console.error('Error submitting survey:', error);
      // Still allow them to see patch notes even if submission fails
      setCurrentStep('notes');
    } finally {
      setSubmitting(false);
    }
  };

  const patchNotes = {
    features: [
      { text: 'Complete redesign of the Study Center and all study tools', icon: Palette },
      { text: 'Scan your notes into Glide', icon: Sparkles },
      { text: 'Added GPA calculators on Courses page', icon: Sparkles },
      { text: 'New materials section for course resources', icon: Sparkles },
    ],
    improvements: [
      { text: 'Glide button now brings you to Dashboard', icon: Wrench },
      { text: 'Assignment due header now links to Assignments page', icon: Wrench },
      { text: 'Mobile redesign of Course page, Dashboard, Assignments, Announcements, Calendar and more', icon: Wrench },
      { text: 'Updated sidebar for mobile and Settings page', icon: Wrench },
      { text: 'Redesign of the Planning page', icon: Wrench },
      { text: 'Updated planning logic for better task scheduling', icon: Wrench },
      { text: 'Updated AI prompts for improved responses', icon: Wrench },
      { text: 'Refresh button improvements across the app', icon: Wrench },
    ],
    bugFixes: [
      { text: 'Fixed missing assignments bug on Assignments page', icon: Bug },
      { text: 'Fixed study guide saving bugs', icon: Bug },
      { text: 'Fixed citation generator issues', icon: Bug },
      { text: 'Fixed UI bug on landing page', icon: Bug },
      { text: 'Fixed multiple submission issues', icon: Bug },
    ],
  };

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-300"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {currentStep === 'survey' ? (
          /* Survey Step */
          <>
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
              <h3 className="text-2xl font-bold text-[var(--primary-color)]">
                Quick Survey
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-lg hover:bg-[var(--muted)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Survey Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {/* Rating Question */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                  How would you rate Glide?
                </h4>
                <div className="flex items-center justify-center gap-3 py-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoveredRating(star)}
                      onMouseLeave={() => setHoveredRating(0)}
                      className="transition-all duration-200 cursor-pointer hover:scale-110 active:scale-95"
                    >
                      <Star
                        className={`w-12 h-12 transition-all duration-200 ${
                          star <= (hoveredRating || rating)
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                {rating > 0 && (
                  <p className="text-center text-sm text-[var(--secondary-color)]">
                    {rating === 5 && "Amazing! We're so glad you love Glide! ⭐"}
                    {rating === 4 && "Great! Thanks for your support! 🎉"}
                    {rating === 3 && "Good! We're working to make it even better! 👍"}
                    {rating === 2 && "Thanks for the feedback. We'll keep improving! 💪"}
                    {rating === 1 && "We appreciate your honesty and will work harder! 🙏"}
                  </p>
                )}
              </div>

              {/* AI Tools Question */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                  Which AI tools have you used?
                </h4>
                <p className="text-sm text-[var(--secondary-color)]">
                  Select all that apply
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'flashcard', label: 'Flashcard Maker' },
                    { id: 'practice', label: 'Practice Quiz' },
                    { id: 'citation', label: 'Citation Generator' },
                    { id: 'study-guide', label: 'Study Guide Maker' },
                    { id: 'none', label: 'None of the above' },
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleToolToggle(tool.id)}
                      className={`p-4 rounded-lg border-2 transition-all duration-200 cursor-pointer text-left ${
                        usedTools.includes(tool.id)
                          ? 'border-[var(--glide-blue)] bg-blue-50 text-[var(--glide-blue)]'
                          : 'border-[var(--border)] hover:border-[var(--border)] text-[var(--primary-color)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{tool.label}</span>
                        {usedTools.includes(tool.id) && (
                          <div className="w-5 h-5 rounded-full bg-[var(--glide-blue)] flex items-center justify-center">
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Lecture Notetaker Question */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                  Would you use a Lecture Notetaker feature?
                </h4>
                <p className="text-sm text-[var(--secondary-color)]">
                  Record lectures and automatically generate notes
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'yes', label: 'Yes, definitely!' },
                    { id: 'maybe', label: 'Maybe' },
                    { id: 'no', label: 'No, not interested' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setWouldUseLectureNotetaker(option.id)}
                      className={`p-4 rounded-lg border-2 transition-all duration-200 cursor-pointer text-left ${
                        wouldUseLectureNotetaker === option.id
                          ? 'border-[var(--glide-blue)] bg-blue-50 text-[var(--glide-blue)]'
                          : 'border-[var(--border)] hover:border-[var(--border)] text-[var(--primary-color)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{option.label}</span>
                        {wouldUseLectureNotetaker === option.id && (
                          <div className="w-5 h-5 rounded-full bg-[var(--glide-blue)] flex items-center justify-center">
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Feedback Text Box */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                  Additional Feedback (Optional)
                </h4>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share any thoughts, suggestions, or feedback..."
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none text-sm text-[var(--primary-color)] placeholder:text-[var(--secondary-color)]"
                  rows={4}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-[var(--border)] p-6">
              <button
                type="button"
                onClick={handleContinue}
                disabled={submitting}
                className="w-full px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'Submitting...' : 'Continue to Patch Notes'}
                {!submitting && <ChevronRight className="w-5 h-5" />}
              </button>
            </div>
          </>
        ) : (
          /* Patch Notes Step */
          <>
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
              <h3 className="text-2xl font-bold text-[var(--primary-color)]">
                What&apos;s New in Glide
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-lg hover:bg-[var(--muted)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Patch Notes Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* New Features */}
              <div className="space-y-3">
                <div className="flex items-start gap-3 mb-3">
                  <div className="mt-0.5">
                    <Sparkles className="w-5 h-5 text-purple-600" />
                  </div>
                  <h4 className="text-lg font-bold text-[var(--primary-color)]">New Features</h4>
                </div>
                <div className="space-y-2">
                  {patchNotes.features.map((note, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg bg-purple-50 border border-purple-100"
                    >
                      <p className="text-sm text-[var(--primary-color)]">{note.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Improvements */}
              <div className="space-y-3">
                <div className="flex items-start gap-3 mb-3">
                  <div className="mt-0.5">
                    <Wrench className="w-5 h-5 text-blue-600" />
                  </div>
                  <h4 className="text-lg font-bold text-[var(--primary-color)]">Improvements</h4>
                </div>
                <div className="space-y-2">
                  {patchNotes.improvements.map((note, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg bg-blue-50 border border-blue-100"
                    >
                      <p className="text-sm text-[var(--primary-color)]">{note.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bug Fixes */}
              <div className="space-y-3">
                <div className="flex items-start gap-3 mb-3">
                  <div className="mt-0.5">
                    <Bug className="w-5 h-5 text-green-600" />
                  </div>
                  <h4 className="text-lg font-bold text-[var(--primary-color)]">Bug Fixes</h4>
                </div>
                <div className="space-y-2">
                  {patchNotes.bugFixes.map((note, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg bg-green-50 border border-green-100"
                    >
                      <p className="text-sm text-[var(--primary-color)]">{note.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-[var(--border)] p-6">
              <button
                type="button"
                onClick={onClose}
                className="w-full px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors font-medium cursor-pointer"
              >
                Got it, thanks!
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

