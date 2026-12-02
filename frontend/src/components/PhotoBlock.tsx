'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, FileText, Image as ImageIcon, Loader2, RefreshCw } from 'lucide-react';
import { MathBlock } from './MathNotesBlocks';
import { auth } from '../config/firebase';

interface PhotoBlockProps {
  block: MathBlock;
  onUpdate: (id: string, updates: Partial<MathBlock>) => void;
  placeholder?: string;
}

// Separate ImageWithFallback component to prevent re-creation on parent re-renders
const ImageWithFallback = React.memo(({ src, directUrl, alt, className }: {
  src: string;
  directUrl?: string;
  alt: string;
  className: string;
}) => {
  const [imgSrc, setImgSrc] = React.useState(src);
  const [hasError, setHasError] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [retryCount, setRetryCount] = React.useState(0);

  // Reset states when src changes
  React.useEffect(() => {
    setImgSrc(src);
    setHasError(false);
    setIsLoading(true);
    setRetryCount(0);
  }, [src]);

  const handleError = () => {
    // Only try directUrl once, and only if we haven't already tried it
    if (!hasError && directUrl && imgSrc !== directUrl && retryCount === 0) {
      setImgSrc(directUrl);
      setRetryCount(1);
      setIsLoading(true);
    } else {
      setHasError(true);
      setIsLoading(false);
    }
  };

  const handleLoad = () => {
    setIsLoading(false);
    setHasError(false);
  };

  const handleManualReload = () => {
    setHasError(false);
    setIsLoading(true);
    setRetryCount(0);
    // Force reload by adding timestamp
    const urlWithTimestamp = `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`;
    setImgSrc(urlWithTimestamp);
  };

  if (hasError) {
    return (
      <div className="flex items-center justify-center h-48 bg-[var(--muted)] border rounded">
        <div className="text-center">
          <ImageIcon className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-2" />
          <p className="text-sm text-[var(--text-secondary)] mb-3">Image preview unavailable</p>
          <div className="space-y-2">
            <button
              onClick={handleManualReload}
              className="flex items-center gap-2 px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors mx-auto"
            >
              <RefreshCw className="w-3 h-3" />
              Retry Loading
            </button>
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs text-blue-600 hover:text-blue-800"
            >
              View in Google Drive
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--muted)] rounded">
          <Loader2 className="w-6 h-6 text-[var(--text-secondary)] animate-spin" />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imgSrc}
        alt={alt}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        onError={handleError}
        onLoad={handleLoad}
        referrerPolicy="no-referrer"
      />
    </div>
  );
});
ImageWithFallback.displayName = 'ImageWithFallback';

export function PhotoBlock({ block, onUpdate, placeholder }: PhotoBlockProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Inline upload function
  const uploadFile = async (file: File) => {
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');

    const token = await user.getIdToken();
    const formData = new FormData();
    formData.append('file', file);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const response = await fetch(`${API_URL}/google/math-notes/upload-file`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || errorData.details || `API error: ${response.status}`);
    }

    return await response.json();
  };

  const handleFileSelect = async (file: File) => {
    if (!file) return;

    // Validate file type (images and common document types)
    const allowedTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf', 'text/plain', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowedTypes.includes(file.type)) {
      alert('Please select an image file (JPG, PNG, GIF, WebP) or document (PDF, TXT, DOC, DOCX)');
      return;
    }

    // Validate file size (100MB limit)
    if (file.size > 100 * 1024 * 1024) {
      alert('File size must be less than 100MB');
      return;
    }

    setUploading(true);

    try {
      // Upload using the inline function
      const result = await uploadFile(file);

      // Update block with file information
      onUpdate(block.id, {
        imageUrl: result.publicUrl,
        previewUrl: result.previewUrl,
        directUrl: result.directUrl,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        content: block.content || `Uploaded: ${file.name}`
      });

    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Failed to upload file. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const removeFile = () => {
    onUpdate(block.id, {
      imageUrl: undefined,
      previewUrl: undefined,
      directUrl: undefined,
      fileName: undefined,
      fileSize: undefined,
      mimeType: undefined,
      content: ''
    });
  };

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate(block.id, { content: e.target.value });
  };

  const isImage = block.fileName && /\.(jpg|jpeg|png|gif|webp)$/i.test(block.fileName);
  const isPdf = block.fileName && /\.pdf$/i.test(block.fileName);



  return (
    <div className="space-y-4">
      {/* File Upload Area */}
      {!block.imageUrl ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            dragOver
              ? 'border-blue-500 bg-blue-50'
              : 'border-[var(--border)] hover:border-gray-400 hover:bg-[var(--muted)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            accept="image/*,.pdf,.txt,.doc,.docx"
            className="hidden"
          />
          
          {uploading ? (
            <div className="flex flex-col items-center">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
              <p className="text-sm text-[var(--text-secondary)]">Uploading...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <Upload className="w-8 h-8 text-[var(--text-secondary)] mb-2" />
              <p className="text-sm text-[var(--text-secondary)] mb-1">
                Click to upload or drag and drop
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Images (JPG, PNG, GIF, WebP) or Documents (PDF, TXT, DOC, DOCX)
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Max file size: 100MB</p>
            </div>
          )}
        </div>
      ) : (
        /* File Preview */
        <div className="border rounded-lg p-4 bg-[var(--muted)]">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center space-x-3">
              {isImage ? (
                <ImageIcon className="w-5 h-5 text-blue-500" />
              ) : (
                <FileText className="w-5 h-5 text-[var(--text-secondary)]" />
              )}
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">{block.fileName}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {block.fileSize ? `${(block.fileSize / 1024).toFixed(1)} KB` : ''}
                </p>
              </div>
            </div>
            <button
              onClick={removeFile}
              className="p-1 text-[var(--text-secondary)] hover:text-red-600 rounded"
              title="Remove file"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* File Preview */}
          {block.imageUrl && (
            <div className="mb-3">
              {isImage ? (
                <div className="border rounded-lg overflow-hidden bg-[var(--card)]">
                  <div className="bg-[var(--muted)] p-2">
                    <ImageWithFallback
                      src={block.imageUrl}
                      directUrl={block.directUrl}
                      alt={block.fileName || 'Uploaded image'}
                      className="w-full h-auto max-h-96 object-contain rounded"
                    />
                  </div>
                </div>
              ) : isPdf ? (
                <div className="border rounded-lg overflow-hidden bg-[var(--card)]">
                  <div className="flex items-center justify-between p-3 bg-[var(--muted)] border-b">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-5 h-5 text-red-600" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">PDF Preview</span>
                    </div>
                    <a
                      href={block.imageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      Open in new tab
                    </a>
                  </div>
                  <div className="relative" style={{ height: '400px' }}>
                    <iframe
                      src={block.previewUrl || block.imageUrl}
                      className="w-full h-full"
                      title={`Preview of ${block.fileName}`}
                      frameBorder="0"
                    />
                  </div>
                </div>
              ) : (
                <div className="border rounded-lg p-6 bg-[var(--muted)]">
                  <div className="text-center">
                    <FileText className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3" />
                    <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Document Uploaded</p>
                    <p className="text-xs text-[var(--text-secondary)] mb-4">Preview not available for this file type</p>
                    <a
                      href={block.imageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Open Document
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Description/Caption */}
      <div>
        <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
          Description/Caption
        </label>
        <textarea
          value={block.content}
          onChange={handleDescriptionChange}
          placeholder={placeholder || 'Add a description or caption for this file...'}
          rows={3}
          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>
    </div>
  );
}
