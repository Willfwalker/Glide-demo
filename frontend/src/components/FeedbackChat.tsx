'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Send, Loader2, MessageSquare } from 'lucide-react';
import { getSubmissionDetails, addSubmissionComment } from '@/services/api';

// Type definitions for API functions
type GetSubmissionDetailsFunction = (
  courseId: number,
  assignmentId: number,
  userId?: string | number
) => Promise<{ status: string; submission?: SubmissionDetails }>;

// Define interfaces for submission data
interface SubmissionComment {
  id: number;
  comment: string;
  created_at: string;
  author_name: string;
}

interface SubmissionDetails {
  id: number;
  assignment_id: number;
  user_id: number;
  submission_type: string;
  submitted_at: string;
  submission_comments?: SubmissionComment[];
  attempt: number;
  late: boolean;
  missing: boolean;
  workflow_state: string;
}

interface FeedbackChatProps {
  courseId: string;
  assignmentId: string;
  userId?: string | number;
  onError?: (error: string) => void;
}

export function FeedbackChat({ courseId, assignmentId, userId = 'self', onError }: FeedbackChatProps) {
  const [loading, setLoading] = useState(true);
  const [submissionDetails, setSubmissionDetails] = useState<SubmissionDetails | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fetch submission details to get comments
  useEffect(() => {
    const fetchSubmissionDetails = async () => {
      try {
        setLoading(true);
        const response = await (getSubmissionDetails as GetSubmissionDetailsFunction)(parseInt(courseId), parseInt(assignmentId), userId);

        if (response.status === 'success' && response.submission) {
          setSubmissionDetails(response.submission);
        } else {
          setSubmissionDetails(null);
        }
      } catch (error) {
        console.error('Failed to fetch submission details:', error);
        if (onError) {
          onError(error instanceof Error ? error.message : 'Failed to fetch submission details');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchSubmissionDetails();
  }, [courseId, assignmentId, userId, onError]);

  // Auto-scroll to bottom when comments change
  useEffect(() => {
    if (chatContainerRef.current && submissionDetails?.submission_comments) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [submissionDetails?.submission_comments]);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      const textarea = textareaRef.current;
      textarea.style.height = 'auto';
      const newHeight = Math.max(48, textarea.scrollHeight);
      textarea.style.height = newHeight + 'px';
    }
  }, [replyText]);

  // Handle sending a new reply
  const handleSendReply = async () => {
    if (!replyText.trim() || !submissionDetails) return;

    try {
      setSendingReply(true);
      
      // Add comment to submission using the current submission's attempt number
      await addSubmissionComment(
        parseInt(courseId),
        parseInt(assignmentId),
        userId,
        replyText.trim(),
        submissionDetails.attempt
      );

      // Refresh submission details to show the new comment
      const response = await (getSubmissionDetails as GetSubmissionDetailsFunction)(parseInt(courseId), parseInt(assignmentId), userId);
      if (response.status === 'success' && response.submission) {
        setSubmissionDetails(response.submission);
      }

      // Reset reply text
      setReplyText('');
      
    } catch (error) {
      console.error('Failed to send reply:', error);
      if (onError) {
        onError(error instanceof Error ? error.message : 'Failed to send reply');
      }
    } finally {
      setSendingReply(false);
    }
  };

  // Determine if a comment is from the current user (student)
  const isStudentComment = (comment: SubmissionComment): boolean => {
    // Check if the comment author contains email format (student) vs name format (teacher)
    return comment.author_name.includes('@') || comment.author_name.toLowerCase().includes('testingglide');
  };

  if (loading) {
    return (
      <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 text-[var(--glide-blue)] animate-spin mr-2" />
          <span className="text-[var(--secondary-color)]">Loading feedback...</span>
        </div>
      </div>
    );
  }

  if (!submissionDetails || !submissionDetails.submission_comments || submissionDetails.submission_comments.length === 0) {
    return (
      <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
        <div className="text-center py-12">
          <MessageSquare className="h-12 w-12 text-[var(--text-secondary)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">No Feedback Available</h3>
          <p className="text-[var(--secondary-color)]">
            Submit your assignment to receive feedback from your instructor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--white-grey)] rounded-xl border border-[var(--border)] p-8">
      {/* Chat Messages */}
      <div
        ref={chatContainerRef}
        className="space-y-4 mb-6 max-h-96 overflow-y-auto"
      >
        {submissionDetails.submission_comments.map((comment) => {
          const isStudent = isStudentComment(comment);
          
          return (
            <div key={comment.id} className={`flex ${isStudent ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs lg:max-w-md ${isStudent ? 'order-2' : 'order-1'}`}>
                {/* Author and timestamp */}
                <div className={`text-xs text-[var(--text-tertiary)] mb-1 ${isStudent ? 'text-right' : 'text-left'}`}>
                  {comment.author_name} • {new Date(comment.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit'
                  })}
                </div>
                
                {/* Message bubble */}
                <div className={`rounded-lg p-3 ${
                  isStudent 
                    ? 'bg-[var(--glide-blue)] text-white' 
                    : 'bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)]'
                }`}>
                  <p className="text-sm leading-relaxed">{comment.comment}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reply Input */}
      <div className="border-t border-[var(--border)] pt-4">
        <div className="flex gap-3 items-stretch">
          <textarea
            ref={textareaRef}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Type your response..."
            className="flex-1 p-3 text-sm border border-[var(--border)] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent min-h-[3rem] max-h-32 overflow-hidden"
            disabled={sendingReply}
          />
          <button
            type="button"
            onClick={handleSendReply}
            disabled={sendingReply || !replyText.trim()}
            className="px-6 py-3 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2 min-w-[100px] justify-center self-stretch"
          >
            {sendingReply ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Send</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
