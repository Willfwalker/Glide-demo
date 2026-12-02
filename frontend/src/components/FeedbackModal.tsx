'use client';

import React, { useState } from 'react';
import { X, Send, Loader2, MessageSquare } from 'lucide-react';

interface FeedbackModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackModal({ open, onOpenChange }: FeedbackModalProps) {
  const [feedback, setFeedback] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!feedback.trim()) {
      setError('Please enter your feedback');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const API_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
      
      const response = await fetch(`${API_URL}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          feedback: feedback.trim(),
          email: email.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit feedback');
      }

      setSuccess(true);
      setFeedback('');
      setEmail('');
      
      // Close modal after 2 seconds
      setTimeout(() => {
        setSuccess(false);
        onOpenChange(false);
      }, 2000);
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setError(err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setFeedback('');
      setEmail('');
      setError(null);
      setSuccess(false);
      onOpenChange(false);
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 backdrop-blur-sm bg-black/50 z-[9999] flex items-center justify-center p-4"
        onClick={handleClose}
      >
        {/* Modal */}
        <div
          className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-lg flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
            <div className="flex items-center space-x-3">
              <MessageSquare className="w-5 h-5 text-[var(--glide-blue)]" />
              <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                Submit Feedback
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <form onSubmit={handleSubmit} className="p-6">
            {success ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-8 h-8 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                  Thank you for your feedback!
                </h3>
                <p className="text-[var(--secondary-color)]">
                  We appreciate you taking the time to help us improve Glide.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="feedback"
                    className="block text-sm font-medium text-[var(--primary-color)] mb-2"
                  >
                    Your Feedback <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="feedback"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Tell us what you think, report a bug, or suggest a feature..."
                    className="w-full px-4 py-3 border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none bg-[var(--white-grey)] text-[var(--primary-color)] placeholder:text-[var(--secondary-color)]"
                    rows={6}
                    disabled={loading}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-[var(--primary-color)] mb-2"
                  >
                    Email (optional)
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@example.com"
                    className="w-full px-4 py-3 border border-[var(--nav-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--white-grey)] text-[var(--primary-color)] placeholder:text-[var(--secondary-color)]"
                    disabled={loading}
                  />
                  <p className="mt-1 text-xs text-[var(--secondary-color)]">
                    Provide your email if you&apos;d like us to follow up with you
                  </p>
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg animate-in fade-in-0 slide-in-from-top-1">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !feedback.trim()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue-50)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Submit Feedback
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </>
  );
}

