'use client';

import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Camera, Upload, Loader2, AlertCircle, Copy, Check, RefreshCw, FileText } from 'lucide-react';
import { processImageOCR } from '../../services/api';

interface OCRModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses?: Array<{ id: string; name: string }>;
  onOCRComplete?: (document: any) => void;
}

interface OCRResult {
  text: string;
  fileName: string;
  confidence: number;
  wordCount: number;
  characterCount: number;
}

export function OCRModal({ isOpen, onClose, onOCRComplete }: OCRModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'upload' | 'processing' | 'result'>('upload');
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File) => {
    // Validate file type (check MIME type or extension for HEIC since browsers may not set MIME correctly)
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/tiff', 'image/bmp', 'image/heic', 'image/heif'];
    const isHeic = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
    if (!validTypes.includes(file.type) && !isHeic) {
      setError('Please select a valid image file (JPEG, PNG, WEBP, TIFF, BMP, or HEIC).');
      return;
    }

    // Validate file size (100MB limit)
    if (file.size > 100 * 1024 * 1024) {
      setError('File size must be less than 100MB.');
      return;
    }

    setSelectedFile(file);
    setError('');

    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setStep('upload');
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleCameraCapture = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const processImage = async () => {
    if (!selectedFile) {
      setError('Please select an image.');
      return;
    }

    try {
      setLoading(true);
      setStep('processing');
      setError('');

      const imageData = {
        file: selectedFile,
        courseId: 'ocr_scan',
        courseName: 'OCR Scan'
      };

      const response = await processImageOCR(imageData);

      if ((response as any)?.success) {
        setOcrResult((response as any).ocrResult);
        setStep('result');
      } else {
        setError((response as any)?.error || 'Failed to process image. Please try again.');
        setStep('upload');
      }
    } catch (error) {
      console.error('Error processing image:', error);
      setError(error instanceof Error ? error.message : 'Failed to process image. Please try again.');
      setStep('upload');
    } finally {
      setLoading(false);
    }
  };

  const useDocument = () => {
    if (!ocrResult) return;

    if (onOCRComplete) {
      onOCRComplete({
        id: `ocr_${Date.now()}`,
        name: ocrResult.fileName || 'Scanned Notes',
        type: 'note',
        content: ocrResult.text,
        wordCount: ocrResult.wordCount,
        createdDate: new Date().toISOString()
      });
    }

    resetScanner();
  };

  const resetScanner = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setOcrResult(null);
    setError('');
    setStep('upload');
    setCopied(false);

    // Clear file inputs
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleClose = () => {
    resetScanner();
    onClose();
  };

  const copyToClipboard = async () => {
    if (!ocrResult?.text) return;

    try {
      await navigator.clipboard.writeText(ocrResult.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for contexts where clipboard API is unavailable
      try {
        const textarea = document.createElement('textarea');
        textarea.value = ocrResult.text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackError) {
        console.error('Failed to copy text:', fallbackError);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden p-0 border-[var(--nav-border)] bg-[var(--white-grey)]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[var(--nav-border)]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[var(--glide-blue-20)] rounded-lg">
              <Camera className="w-5 h-5 text-[var(--glide-blue)]" />
            </div>
            <div>
              <DialogTitle className="text-xl font-semibold text-[var(--text-primary)]">
                Scan Your Notes
              </DialogTitle>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Extract text from images to use as a source document
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="overflow-y-auto px-6 py-4" style={{ maxHeight: 'calc(85vh - 140px)' }}>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Step 1: Upload */}
          {step === 'upload' && (
            <div className="space-y-4">
              {/* File Upload Options */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[var(--nav-border)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-[var(--glide-blue-20)] transition-all cursor-pointer"
                >
                  <Upload className="w-8 h-8 text-[var(--glide-blue)] mb-2" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Upload Image</span>
                  <span className="text-xs text-[var(--text-secondary)] mt-1">From your device</span>
                </button>

                <button
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[var(--nav-border)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-[var(--glide-blue-20)] transition-all cursor-pointer"
                >
                  <Camera className="w-8 h-8 text-[var(--glide-blue)] mb-2" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Take Photo</span>
                  <span className="text-xs text-[var(--text-secondary)] mt-1">Use your camera</span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleCameraCapture}
                className="hidden"
              />

              {/* Preview */}
              {previewUrl && (
                <div className="mt-4">
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                    Preview
                  </label>
                  <div className="relative rounded-lg overflow-hidden border border-[var(--nav-border)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="w-full h-auto max-h-64 object-contain bg-[var(--muted)]"
                    />
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={processImage}
                      disabled={loading}
                      className="flex-1 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
                    >
                      Process Image
                    </button>
                    <button
                      onClick={resetScanner}
                      className="px-4 py-2 border border-[var(--nav-border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--light-grey)] transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Processing */}
          {step === 'processing' && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-12 h-12 text-[var(--glide-blue)] animate-spin mb-4" />
              <p className="text-lg font-medium text-[var(--text-primary)]">Processing Image...</p>
              <p className="text-sm text-[var(--text-secondary)] mt-2">Extracting text from your image</p>
            </div>
          )}

          {/* Step 3: Result */}
          {step === 'result' && ocrResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Extracted Text</h3>
                <button
                  onClick={copyToClipboard}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm border border-[var(--nav-border)] rounded-lg hover:bg-[var(--light-grey)] transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="p-4 bg-[var(--card)] border border-[var(--nav-border)] rounded-lg max-h-64 overflow-y-auto">
                <pre className="whitespace-pre-wrap text-sm text-[var(--text-primary)] font-mono">
                  {ocrResult.text}
                </pre>
              </div>

              <div className="grid grid-cols-3 gap-4 p-4 bg-[var(--light-grey)] rounded-lg">
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Words</p>
                  <p className="text-lg font-semibold text-[var(--text-primary)]">{ocrResult.wordCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Characters</p>
                  <p className="text-lg font-semibold text-[var(--text-primary)]">{ocrResult.characterCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Confidence</p>
                  <p className="text-lg font-semibold text-[var(--text-primary)]">{ocrResult.confidence}%</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={useDocument}
                  className="flex-1 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue)]/90 font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Use This Document
                </button>
                <button
                  onClick={resetScanner}
                  className="px-4 py-2 border border-[var(--nav-border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--light-grey)] transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
