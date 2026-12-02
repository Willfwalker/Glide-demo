'use client';

import React, { useState, useRef } from 'react';
import { Link, FileText, Send, Loader2, X, Upload } from 'lucide-react';
import { submitAssignment, uploadSubmissionFile } from '@/services/api';
import { RichTextEditor } from './RichTextEditor';
import confetti from 'canvas-confetti';

// Type definition for upload function
type UploadSubmissionFileFunction = (
  courseId: number,
  assignmentId: number,
  userId: string | number,
  file: File
) => Promise<{ upload: { file_id: number } }>;

interface SubmissionFormProps {
  courseId: number;
  assignmentId: number;
  submissionTypes: string[];
  onSubmissionSuccess: () => void;
  onSubmissionError: (error: string) => void;
  // Draft state props (like discussion)
  draftText?: string;
  draftUrl?: string;
  draftComment?: string;
  onDraftChange?: (text: string, url: string, comment: string) => void;
}

export function SubmissionForm({
  courseId,
  assignmentId,
  submissionTypes,
  onSubmissionSuccess,
  onSubmissionError,
  draftText = '',
  draftUrl = '',
  draftComment = '',
  onDraftChange
}: SubmissionFormProps) {
  // Get available submission types
  const availableTypes = submissionTypes.filter(type =>
    ['online_text_entry', 'online_url', 'online_upload'].includes(type)
  );

  // Auto-select submission type if there's only one option
  const [submissionType, setSubmissionType] = useState<string>(
    availableTypes.length === 1 ? availableTypes[0] : ''
  );

  // Use controlled values from parent (like discussion)
  const textContent = draftText;
  const urlContent = draftUrl;
  const comment = draftComment;

  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [fileUploadStatus, setFileUploadStatus] = useState<Record<string, { progress: number; status: 'pending' | 'uploading' | 'complete' | 'error'; error?: string }>>({});
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const submitButtonRef = useRef<HTMLButtonElement>(null);

  // Handle field changes and notify parent
  const handleTextChange = (value: string) => {
    onDraftChange?.(value, urlContent, comment);
  };

  const handleUrlChange = (value: string) => {
    onDraftChange?.(textContent, value, comment);
  };

  const handleCommentChange = (value: string) => {
    onDraftChange?.(textContent, urlContent, value);
  };

  // File validation constants
  const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
  const ALLOWED_FILE_TYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif'
  ];

  // Validate individual file
  const validateFile = (file: File): { valid: boolean; error?: string } => {
    if (file.size > MAX_FILE_SIZE) {
      return { valid: false, error: `File size exceeds 100MB limit` };
    }
    if (!ALLOWED_FILE_TYPES.includes(file.type) && file.type !== '') {
      return { valid: false, error: `File type not supported` };
    }
    return { valid: true };
  };

  // Handle file selection
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    addFiles(selectedFiles);
    // Reset input so same file can be selected again
    event.target.value = '';
  };

  // Add files with validation
  const addFiles = (newFiles: File[]) => {
    const validFiles: File[] = [];
    const errors: string[] = [];

    newFiles.forEach(file => {
      const validation = validateFile(file);
      if (validation.valid) {
        // Check for duplicates
        const isDuplicate = files.some(f => f.name === file.name && f.size === file.size);
        if (!isDuplicate) {
          validFiles.push(file);
        } else {
          errors.push(`${file.name} is already selected`);
        }
      } else {
        errors.push(`${file.name}: ${validation.error}`);
      }
    });

    if (validFiles.length > 0) {
      setFiles(prev => [...prev, ...validFiles]);
    }

    if (errors.length > 0) {
      onSubmissionError(errors.join('\n'));
    }
  };

  // Remove individual file
  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Handle drag and drop
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(event.dataTransfer.files);
    addFiles(droppedFiles);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    // Only set to false if we're leaving the drop zone itself, not child elements
    if (event.currentTarget === event.target) {
      setIsDragging(false);
    }
  };

  // Submit the assignment
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!submissionType) {
      onSubmissionError('Please select a submission type');
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(0);

    try {
      const submissionData: {
        submission_type: string;
        comment?: string;
        body?: string;
        url?: string;
        file_ids?: number[];
      } = {
        submission_type: submissionType,
        comment: comment || undefined
      };

      // Handle different submission types
      if (submissionType === 'online_text_entry') {
        if (!textContent.trim()) {
          onSubmissionError('Please enter text content for your submission');
          return;
        }
        submissionData.body = textContent;
      } else if (submissionType === 'online_url') {
        if (!urlContent.trim()) {
          onSubmissionError('Please enter a URL for your submission');
          return;
        }
        submissionData.url = urlContent;
      } else if (submissionType === 'online_upload') {
        if (files.length === 0) {
          onSubmissionError('Please select files to upload');
          return;
        }

        // Initialize upload status for all files
        const initialStatus: Record<string, { progress: number; status: 'pending' | 'uploading' | 'complete' | 'error'; error?: string }> = {};
        files.forEach((file, index) => {
          initialStatus[`${file.name}-${index}`] = { progress: 0, status: 'pending' };
        });
        setFileUploadStatus(initialStatus);

        // Upload files first
        const fileIds: number[] = [];
        const failedFiles: string[] = [];

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const fileKey = `${file.name}-${i}`;
          setUploadProgress((i / files.length) * 50); // First 50% for uploads

          // Mark file as uploading
          setFileUploadStatus(prev => ({
            ...prev,
            [fileKey]: { progress: 0, status: 'uploading' }
          }));

          try {
            const uploadResult = await (uploadSubmissionFile as UploadSubmissionFileFunction)(courseId, assignmentId, 'self', file);

            // Use the actual file ID from Canvas
            if (uploadResult.upload && uploadResult.upload.file_id) {
              fileIds.push(uploadResult.upload.file_id);

              // Mark file as complete
              setFileUploadStatus(prev => ({
                ...prev,
                [fileKey]: { progress: 100, status: 'complete' }
              }));
            } else {
              throw new Error('No file ID received from upload');
            }
          } catch (error) {
            console.error('File upload failed:', error);
            failedFiles.push(file.name);

            // Mark file as error
            setFileUploadStatus(prev => ({
              ...prev,
              [fileKey]: {
                progress: 0,
                status: 'error',
                error: error instanceof Error ? error.message : 'Upload failed'
              }
            }));
          }
        }

        // Check if all files failed
        if (failedFiles.length === files.length) {
          onSubmissionError(`All file uploads failed: ${failedFiles.join(', ')}`);
          return;
        }

        // Check if some files failed
        if (failedFiles.length > 0) {
          onSubmissionError(`Some files failed to upload: ${failedFiles.join(', ')}. Proceeding with successful uploads.`);
        }

        submissionData.file_ids = fileIds;
      }

      setUploadProgress(75); // 75% for submission

      // Submit the assignment
      const result = await submitAssignment(courseId, assignmentId, submissionData);

      setUploadProgress(100);

      // Trigger confetti from submit button position
      if (submitButtonRef.current) {
        const rect = submitButtonRef.current.getBoundingClientRect();
        const x = (rect.left + rect.width / 2) / window.innerWidth;
        const y = (rect.top + rect.height / 2) / window.innerHeight;

        confetti({
          particleCount: 100,
          spread: 70,
          origin: { x, y },
          colors: ['#4169E1', '#10b981', '#fbbf24', '#f59e0b', '#ec4899']
        });
      }

      onSubmissionSuccess();

      // Reset form
      setSubmissionType('');
      onDraftChange?.('', '', '');
      setFiles([]);
      setFileUploadStatus({});

    } catch (error) {
      console.error('Submission failed:', error);
      onSubmissionError(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(0);
    }
  };

  if (availableTypes.length === 0) {
    return (
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
        <p className="text-[var(--secondary-color)]">
          This assignment does not support online submissions through this interface.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Submission Type Selection - only show dropdown if multiple options */}
      {availableTypes.length > 1 && (
        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)] mb-3">
            Submission Type
          </label>
          <select
            value={submissionType}
            onChange={(e) => setSubmissionType(e.target.value)}
            className="w-full px-4 py-3 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] transition-colors"
            required
            aria-label="Select submission type"
          >
            <option value="">Select submission type...</option>
            {availableTypes.includes('online_text_entry') && (
              <option value="online_text_entry">Text Entry</option>
            )}
            {availableTypes.includes('online_url') && (
              <option value="online_url">Website URL</option>
            )}
            {availableTypes.includes('online_upload') && (
              <option value="online_upload">File Upload</option>
            )}
          </select>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Text Entry */}
        {submissionType === 'online_text_entry' && (
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-3">
              <FileText className="inline w-4 h-4 mr-2 text-[var(--glide-blue)]" />
              Text Submission
            </label>
            <RichTextEditor
              value={textContent}
              onChange={handleTextChange}
              placeholder="Enter your submission text here..."
              disabled={isSubmitting}
              minHeight="300px"
            />
          </div>
        )}

        {/* URL Entry */}
        {submissionType === 'online_url' && (
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-3">
              <Link className="inline w-4 h-4 mr-2 text-[var(--glide-blue)]" />
              Website URL
            </label>
            <input
              type="url"
              value={urlContent}
              onChange={(e) => handleUrlChange(e.target.value)}
              className="w-full px-4 py-3 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] transition-colors"
              placeholder="https://example.com"
              required
            />
          </div>
        )}

        {/* File Upload */}
        {submissionType === 'online_upload' && (
          <div className="py-4">
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-3">
              <Upload className="inline w-4 h-4 mr-2 text-[var(--glide-blue)]" />
              Upload Files
            </label>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              className={`relative rounded-xl p-10 mb-6 border-2 border-dashed transition-all duration-300 cursor-pointer ${
                isDragging
                  ? 'border-[var(--glide-blue)] bg-blue-50 dark:bg-blue-900/20 scale-[1.02] shadow-lg'
                  : 'border-[var(--border)] bg-[#f3f4f6] dark:bg-[var(--course-surface)] hover:border-[var(--glide-blue)] hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:shadow-md'
              }`}
              onClick={() => document.getElementById('file-input')?.click()}
            >
              <input
                id="file-input"
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif"
                aria-label="Upload assignment files"
              />
              <div className="text-center">
                <div className={`w-20 h-20 bg-[var(--card)] dark:bg-[#22314D] rounded-2xl mx-auto mb-5 flex items-center justify-center shadow-sm transition-all duration-300 ${
                  isDragging ? 'scale-110 shadow-md' : ''
                }`}>
                  <Upload className={`w-10 h-10 transition-colors ${
                    isDragging ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)]'
                  }`} />
                </div>
                {files.length > 0 ? (
                  <div>
                    <p className="text-[var(--text-primary)] font-bold text-lg mb-2">
                      {files.length} file{files.length > 1 ? 's' : ''} ready to upload
                    </p>
                    <p className="text-[var(--text-secondary)] text-sm font-medium">
                      Click or drag to add more files
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-[var(--text-primary)] mb-2 font-bold text-lg">
                      {isDragging ? '📁 Drop your files here' : 'Drag & drop your files here'}
                    </p>
                    <p className="text-[var(--text-secondary)] text-sm font-medium mb-3">
                      {isDragging ? '' : 'or click to browse'}
                    </p>
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--card)] dark:bg-[#22314D] rounded-lg border border-[var(--border)] text-xs text-[var(--text-secondary)]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Supported: PDF, DOC, DOCX, TXT, JPG, PNG, GIF • Max 100MB per file</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* File List with Remove Buttons */}
            {files.length > 0 && (
              <div className="space-y-3 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    Selected Files ({files.length})
                  </h4>
                  {files.length > 1 && !isSubmitting && (
                    <button
                      type="button"
                      onClick={() => setFiles([])}
                      className="text-xs text-red-600 hover:text-red-700 hover:underline transition-colors cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>
                {files.map((file, index) => {
                  const fileKey = `${file.name}-${index}`;
                  const status = fileUploadStatus[fileKey];

                  return (
                    <div
                      key={index}
                      className="bg-[var(--card)] rounded-lg p-4 border-2 border-[var(--border)] flex items-center gap-3 hover:border-[var(--glide-blue)] hover:shadow-md transition-all group"
                    >
                      {/* File Icon/Status */}
                      <div className="flex-shrink-0">
                        {status?.status === 'uploading' && (
                          <Loader2 className="w-6 h-6 text-[var(--glide-blue)] animate-spin" />
                        )}
                        {status?.status === 'complete' && (
                          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                        {status?.status === 'error' && (
                          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
                            <X className="w-4 h-4 text-white" />
                          </div>
                        )}
                        {(!status || status.status === 'pending') && (
                          <div className="w-6 h-6 rounded-lg bg-blue-50 flex items-center justify-center">
                            <FileText className="w-4 h-4 text-[var(--glide-blue)]" />
                          </div>
                        )}
                      </div>

                      {/* File Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[var(--text-primary)] truncate text-sm">
                          {file.name}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)] mt-1">
                          <span className="font-medium">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                          {status?.status === 'uploading' && (
                            <span className="text-[var(--glide-blue)] font-semibold">• Uploading...</span>
                          )}
                          {status?.status === 'complete' && (
                            <span className="text-green-600 font-semibold">• Uploaded ✓</span>
                          )}
                          {status?.status === 'error' && (
                            <span className="text-red-600 font-semibold">• {status.error || 'Failed'}</span>
                          )}
                        </div>
                      </div>

                      {/* Remove Button */}
                      {!isSubmitting && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFile(index);
                          }}
                          className="flex-shrink-0 w-8 h-8 rounded-full bg-[var(--muted)] hover:bg-red-100 text-[var(--text-secondary)] hover:text-red-600 transition-all flex items-center justify-center group-hover:scale-110 cursor-pointer"
                          aria-label={`Remove ${file.name}`}
                          title="Remove file"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Comment */}
        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)] mb-3">
            Comment (Optional)
          </label>
          <textarea
            value={comment}
            onChange={(e) => handleCommentChange(e.target.value)}
            rows={3}
            className="w-full px-4 py-3 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] transition-colors resize-vertical"
            placeholder="Add a comment to your submission..."
          />
        </div>

        {/* Progress Bar */}
        {isSubmitting && uploadProgress > 0 && (
          <div className="w-full bg-[var(--light-grey)] rounded-full h-3 overflow-hidden">
            <div
              className="bg-[var(--glide-blue)] h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}

        {/* Submit Button */}
        <div className="text-center pt-4">
          <button
            ref={submitButtonRef}
            type="submit"
            disabled={!submissionType || isSubmitting}
            className={`px-8 py-3 rounded-full font-semibold transition-all duration-300 flex items-center mx-auto smooth-transition ${
              submissionType && !isSubmitting
                ? 'bg-[var(--glide-blue)] text-white hover:bg-[var(--blue-accent-hover)] hover:shadow-lg transform hover:scale-105 cursor-pointer'
                : 'bg-[var(--light-grey)] border border-[var(--border)] text-[var(--text-tertiary)] cursor-not-allowed'
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            ) : (
              <Send className="w-5 h-5 mr-2" />
            )}
            {isSubmitting ? 'Submitting...' : 'Submit Assignment'}
          </button>
        </div>
      </form>
    </div>
  );
}
