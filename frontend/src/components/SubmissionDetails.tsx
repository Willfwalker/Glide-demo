'use client';

import React, { useState, useEffect } from 'react';
import { Download, FileText, Link as LinkIcon, MessageSquare, Calendar, Loader2, RefreshCw, Lock, CheckCircle } from 'lucide-react';
import { getSubmissionDetails, downloadSubmissionFile } from '@/services/api';
import {
  SubmissionDetails as SubmissionDetailsType,
  SubmissionDetailsResponse,
  CategorizedAttachments
} from '@/types/submissions';

// Type definitions for API functions
type GetSubmissionDetailsFunction = (
  courseId: number,
  assignmentId: number,
  userId?: string | number
) => Promise<SubmissionDetailsResponse>;

type DownloadSubmissionFileFunction = (
  courseId: number,
  assignmentId: number,
  userId: string | number,
  fileId: number
) => Promise<Blob>;

interface SubmissionDetailsProps {
  courseId: number;
  assignmentId: number;
  userId?: string | number;
  onError?: (error: string) => void;
  onNewAttempt?: () => void;
  isLocked?: boolean;
  allowedAttempts?: number; // -1 or undefined = unlimited
  currentAttempt?: number | null;
}

export function SubmissionDetails({ courseId, assignmentId, userId = 'self', onError, onNewAttempt, isLocked, allowedAttempts, currentAttempt }: SubmissionDetailsProps) {
  const [loading, setLoading] = useState(true);
  const [submissionDetails, setSubmissionDetails] = useState<SubmissionDetailsType | null>(null);
  const [categorizedAttachments, setCategorizedAttachments] = useState<CategorizedAttachments | null>(null);
  const [downloadingFiles, setDownloadingFiles] = useState<Set<number>>(new Set());

  useEffect(() => {
    const fetchSubmissionDetails = async () => {
      try {
        setLoading(true);
        const response = await (getSubmissionDetails as GetSubmissionDetailsFunction)(courseId, assignmentId, userId);


        if (response.status === 'success' && response.submission) {
          setSubmissionDetails(response.submission);

          // Extract and set categorized attachments if available
          if (response.submission.categorized_attachments) {
            setCategorizedAttachments(response.submission.categorized_attachments);
          } else {
            setCategorizedAttachments(null);
          }
        } else {
          setSubmissionDetails(null);
          setCategorizedAttachments(null);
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

  const handleFileDownload = async (fileId: number, filename: string) => {
    try {
      setDownloadingFiles(prev => new Set(prev).add(fileId));

      const blob = await (downloadSubmissionFile as DownloadSubmissionFileFunction)(courseId, assignmentId, userId, fileId);

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download file:', error);
      if (onError) {
        onError(`Failed to download ${filename}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } finally {
      setDownloadingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(fileId);
        return newSet;
      });
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getSubmissionTypeDisplay = (type: string): string => {
    switch (type) {
      case 'online_text_entry':
        return 'Text Entry';
      case 'online_url':
        return 'Website URL';
      case 'online_upload':
        return 'File Upload';
      case 'media_recording':
        return 'Media Recording';
      default:
        return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
  };

  if (loading) {
    return (
      <div className="bg-[var(--white-grey)] p-6 rounded-lg">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 text-[var(--glide-blue)] animate-spin mr-2" />
          <span className="text-[var(--secondary-color)]">Loading submission details...</span>
        </div>
      </div>
    );
  }

  if (!submissionDetails) {
    return null; // Don't show anything if no submission exists
  }

  return (
    <div className="space-y-6">
      {/* Submission Status - Clean and minimal */}
      <div className="flex items-center justify-between p-4 bg-gay-50 rounded-lg border border-[var(--border)]">
        <div className="flex items-center">
          <Calendar className="h-5 w-5 text-[var(--glide-blue)] mr-3" />
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Submitted on {new Date(submissionDetails.submitted_at).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit'
              })}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {getSubmissionTypeDisplay(submissionDetails.submission_type)}
              {submissionDetails.attempt > 1 && ` • Attempt ${submissionDetails.attempt}`}
            </p>
          </div>
        </div>
        {submissionDetails.late && (
          <span className="px-3 py-1 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-medium rounded-full border border-red-200 dark:border-red-700/50">
            Late Submission
          </span>
        )}
      </div>

      {/* Submission Content */}
      <div className="space-y-4">
        {/* Text Entry */}
        {submissionDetails.submission_type === 'online_text_entry' && submissionDetails.body && (
          <div className="bg-gay-50 rounded-lg border border-[var(--border)] p-4">
            <div className="flex items-center mb-3">
              <MessageSquare className="h-4 w-4 text-[var(--glide-blue)] mr-2" />
              <span className="text-sm font-medium text-[var(--text-primary)]">Submitted Text</span>
            </div>
            <div
              className="text-sm text-[var(--text-primary)] leading-relaxed"
              dangerouslySetInnerHTML={{ __html: submissionDetails.body }}
            />
          </div>
        )}

        {/* URL Submission */}
        {submissionDetails.submission_type === 'online_url' && submissionDetails.url && (
          <div className="bg-gay-50 rounded-lg border border-[var(--border)] p-4">
            <div className="flex items-center mb-3">
              <LinkIcon className="h-4 w-4 text-[var(--glide-blue)] mr-2" />
              <span className="text-sm font-medium text-[var(--text-primary)]">Submitted URL</span>
            </div>
            <a
              href={submissionDetails.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--glide-blue)] hover:underline break-all text-sm"
            >
              {submissionDetails.url}
            </a>
          </div>
        )}

        {/* File Uploads */}
        {submissionDetails.submission_type === 'online_upload' && (
          <>
            {/* Annotated Feedback Section (Instructor Comments on PDFs) */}
            {categorizedAttachments?.annotatedFeedback && categorizedAttachments.annotatedFeedback.length > 0 && (
              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
                <div className="flex items-center mb-3">
                  <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                  <span className="text-base font-semibold text-blue-900 dark:text-blue-100">
                    Instructor Feedback ({categorizedAttachments.annotatedFeedback.length})
                  </span>
                </div>
                <div className="space-y-3">
                  {categorizedAttachments.annotatedFeedback.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 rounded-lg border border-blue-300 dark:border-blue-700 shadow-sm">
                      <div className="flex items-center flex-1 min-w-0">
                        <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-3 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-blue-900 dark:text-blue-100 truncate flex items-center">
                            <span className="mr-2">{file.display_name || file.filename}</span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
                              Annotated
                            </span>
                          </div>
                          <div className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                            {formatFileSize(file.size)} • Added {new Date(file.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleFileDownload(file.id, file.filename)}
                        disabled={downloadingFiles.has(file.id)}
                        className="ml-3 flex items-center px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        title="Download annotated feedback"
                      >
                        {downloadingFiles.has(file.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : (
                          <Download className="h-4 w-4 mr-1" />
                        )}
                        <span>Download</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Student Submissions Section (filtered to exclude annotated feedback) */}
            {categorizedAttachments?.studentSubmissions && categorizedAttachments.studentSubmissions.length > 0 && (
              <>
                <div className="flex items-center mb-3">
                  <FileText className="h-4 w-4 text-[var(--glide-blue)] mr-2" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    Your Submitted Files ({categorizedAttachments.studentSubmissions.length})
                  </span>
                </div>
                {categorizedAttachments.studentSubmissions.map((file) => (
                  <div key={file.id} className="flex items-center justify-between p-4 bg-gay-50 rounded-lg border border-[var(--border)] mb-3">
                    <div className="flex items-center flex-1 min-w-0">
                      <FileText className="h-4 w-4 text-[var(--text-secondary)] mr-3 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {file.display_name || file.filename}
                        </div>
                        <div className="text-xs text-[var(--text-tertiary)]">
                          {formatFileSize(file.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFileDownload(file.id, file.filename)}
                      disabled={downloadingFiles.has(file.id)}
                      className="course-action-primary ml-3 flex items-center px-3 py-2 bg-[var(--glide-blue)] text-white text-xs font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] hover:text-white transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                      title="Download file"
                    >
                      {downloadingFiles.has(file.id) ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <Download className="h-4 w-4 mr-1" />
                      )}
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </>
            )}

            {/* Fallback: Show uncategorized attachments if categorization not available */}
            {!categorizedAttachments && submissionDetails.attachments && submissionDetails.attachments.length > 0 && (
              <>
                <div className="flex items-center mb-3">
                  <FileText className="h-4 w-4 text-[var(--glide-blue)] mr-2" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    Submitted Files ({submissionDetails.attachments.length})
                  </span>
                </div>
                {submissionDetails.attachments.map((file) => (
                  <div key={file.id} className="flex items-center justify-between p-4 bg-gay-50 rounded-lg border border-[var(--border)] mb-3">
                    <div className="flex items-center flex-1 min-w-0">
                      <FileText className="h-4 w-4 text-[var(--text-secondary)] mr-3 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {file.display_name || file.filename}
                        </div>
                        <div className="text-xs text-[var(--text-tertiary)]">
                          {formatFileSize(file.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFileDownload(file.id, file.filename)}
                      disabled={downloadingFiles.has(file.id)}
                      className="course-action-primary ml-3 flex items-center px-3 py-2 bg-[var(--glide-blue)] text-white text-xs font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] hover:text-white transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                      title="Download file"
                    >
                      {downloadingFiles.has(file.id) ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <Download className="h-4 w-4 mr-1" />
                      )}
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        )}


      </div>

      {/* New Attempt Button */}
      {onNewAttempt && (() => {
        const attemptNumber = currentAttempt || submissionDetails.attempt || 1;
        const isUnlimited = allowedAttempts === undefined || allowedAttempts === null || allowedAttempts === -1;

        if (isLocked) {
          return (
            <div className="pt-4 border-t border-[var(--border)]">
              <div className="flex items-center justify-center gap-2 px-6 py-3 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 rounded-lg border border-amber-200 dark:border-amber-700/50">
                <Lock className="w-5 h-5" />
                <span className="font-medium">Submissions are locked</span>
              </div>
              <p className="text-xs text-[var(--text-tertiary)] text-center mt-2">
                This assignment is no longer accepting new submissions
              </p>
            </div>
          );
        }

        if (!isUnlimited && attemptNumber >= allowedAttempts) {
          return (
            <div className="pt-4 border-t border-[var(--border)]">
              <div className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-50 dark:bg-gray-800 text-[var(--text-secondary)] rounded-lg border border-[var(--border)]">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Maximum attempts reached</span>
              </div>
              <p className="text-xs text-[var(--text-tertiary)] text-center mt-2">
                You have used {attemptNumber} of {allowedAttempts} allowed attempt{allowedAttempts !== 1 ? 's' : ''}
              </p>
            </div>
          );
        }

        return (
          <div className="pt-4 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onNewAttempt}
              className="course-action-primary w-full flex items-center justify-center gap-2 px-6 py-3 bg-[var(--glide-blue)] text-white font-semibold rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" />
              <span>Submit New Attempt</span>
            </button>
            <p className="text-xs text-[var(--text-tertiary)] text-center mt-2">
              Your previous submission will be saved as Attempt {attemptNumber}
              {!isUnlimited && ` • ${allowedAttempts - attemptNumber} attempt${allowedAttempts - attemptNumber !== 1 ? 's' : ''} remaining`}
            </p>
          </div>
        );
      })()}
    </div>
  );
}
