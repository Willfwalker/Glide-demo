import React, { useState, useRef } from 'react';
import { Upload, Image, X, Loader2 } from 'lucide-react';

interface LatexFileUploadProps {
  onUpload: (fileUrl: string, fileName: string) => void;
  documentId: string;
}

export function LatexFileUpload({ onUpload, documentId }: LatexFileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);

    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      setError('Invalid file type. Please upload PNG, JPG, GIF, WebP, or PDF files.');
      return;
    }

    // Validate file size (100MB max)
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      setError('File size exceeds 100MB limit.');
      return;
    }

    setIsUploading(true);

    try {
      // Create form data
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentId', documentId);

      // Upload file (using existing math notes upload endpoint)
      const response = await fetch('/api/google/upload-math-notes-file', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Upload failed');
      }

      const data = await response.json();

      if (data.success && data.fileUrl) {
        // Call parent callback with file URL
        onUpload(data.fileUrl, file.name);
      } else {
        throw new Error('Upload failed: No file URL returned');
      }
    } catch (err) {
      console.error('File upload error:', err);
      setError(err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setIsUploading(false);
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="p-3 border-t border-[var(--border)] bg-[var(--card)]">
      <div
        className={`relative border-2 border-dashed rounded-lg p-4 transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
            : 'border-[var(--border)] hover:border-[var(--text-tertiary)]'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,application/pdf"
          onChange={handleChange}
          className="hidden"
        />

        {isUploading ? (
          <div className="flex flex-col items-center justify-center py-2">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-2" />
            <p className="text-sm text-[var(--text-secondary)]">Uploading...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-2">
            <div className="flex items-center justify-center w-12 h-12 bg-[var(--muted)] rounded-full mb-2">
              {dragActive ? (
                <Upload className="w-6 h-6 text-blue-600" />
              ) : (
                <Image className="w-6 h-6 text-[var(--text-secondary)]" />
              )}
            </div>
            <p className="text-sm text-[var(--text-primary)] mb-1">
              {dragActive ? 'Drop file here' : 'Upload Image or PDF'}
            </p>
            <p className="text-xs text-[var(--text-tertiary)] mb-3">
              Drag and drop or click to browse
            </p>
            <button
              onClick={handleButtonClick}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              Choose File
            </button>
            <p className="text-xs text-[var(--text-tertiary)] mt-2">
              Supported: PNG, JPG, GIF, WebP, PDF (max 10MB)
            </p>
          </div>
        )}

        {error && (
          <div className="mt-3 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded">
            <div className="flex items-start gap-2">
              <X className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-[var(--text-tertiary)] mt-2">
        After upload, a LaTeX <code className="px-1 py-0.5 bg-[var(--muted)] rounded">\includegraphics</code> command will be inserted at your cursor.
      </p>
    </div>
  );
}
