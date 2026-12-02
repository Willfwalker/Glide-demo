'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getCurrentCoursesData, processImageOCR, saveOCRToGoogleDrive } from '../../../services/api';
import {
  Camera,
  Upload,
  FileText,
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Copy,
  ExternalLink,
  RefreshCw
} from 'lucide-react';

interface Course {
  id: number;
  name: string;
  course_code: string;
  term: string;
}

interface OCRResult {
  text: string;
  confidence: number;
  wordCount: number;
  characterCount: number;
  fileName: string;
  processedAt: string;
}

export default function OCRScannerPage() {
  const { user } = useTypedAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [step, setStep] = useState<'upload' | 'processing' | 'result' | 'saving' | 'saved'>('upload');
  const [showPreview, setShowPreview] = useState(true);
  const [saveResult, setSaveResult] = useState<any>(null);
  const [error, setError] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      loadCourses();
    }
  }, [user]);

  const loadCourses = async () => {
    try {
      setCoursesLoading(true);
      const coursesData = await getCurrentCoursesData();

      // Handle the response structure from getCurrentCoursesData
      let coursesArray = [];
      if (coursesData && Array.isArray((coursesData as any).courses)) {
        coursesArray = (coursesData as any).courses;
      } else if (Array.isArray(coursesData)) {
        coursesArray = coursesData;
      }

      // Filter out invalid courses
      const validCourses = coursesArray.filter((course: any) =>
        course &&
        typeof course === 'object' &&
        course.id !== undefined &&
        course.id !== null &&
        course.name
      );

      setCourses(validCourses);
    } catch (error) {
      console.error('Error loading courses:', error);
      setError('Failed to load courses. Please try again.');
    } finally {
      setCoursesLoading(false);
    }
  };

  const handleFileSelect = async (file: File) => {
    if (!file) return;

    // Validate file type (check MIME type or extension for HEIC since browsers may not set MIME correctly)
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/tiff', 'image/bmp', 'image/heic', 'image/heif'];
    const isHeic = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
    if (!allowedTypes.includes(file.type) && !isHeic) {
      setError('Please select a valid image file (JPEG, PNG, WebP, TIFF, BMP, or HEIC).');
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
    if (!selectedFile || !selectedCourse) {
      setError('Please select an image and course.');
      return;
    }

    try {
      setLoading(true);
      setStep('processing');
      setError('');

      const selectedCourseData = courses.find(c => c.id.toString() === selectedCourse);
      const courseName = selectedCourseData?.name || 'Unknown Course';

      const imageData = {
        file: selectedFile,
        courseId: selectedCourse,
        courseName: courseName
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

  const saveToGoogleDrive = async () => {
    if (!ocrResult || !selectedCourse) {
      setError('No OCR result to save.');
      return;
    }

    try {
      setLoading(true);
      setStep('saving');
      setError('');

      const selectedCourseData = courses.find(c => c.id.toString() === selectedCourse);
      const courseName = selectedCourseData?.name || 'Unknown Course';

      const ocrData = {
        text: ocrResult.text,
        courseId: selectedCourse,
        courseName: courseName,
        fileName: ocrResult.fileName,
        confidence: ocrResult.confidence
      };

      const response = await saveOCRToGoogleDrive(ocrData);

      if ((response as any)?.success) {
        setSaveResult((response as any).result);
        setStep('saved');
      } else {
        setError((response as any)?.error || 'Failed to save to Google Drive. Please try again.');
        setStep('result');
      }
    } catch (error) {
      console.error('Error saving to Google Drive:', error);
      setError(error instanceof Error ? error.message : 'Failed to save to Google Drive. Please try again.');
      setStep('result');
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setOcrResult(null);
    setSaveResult(null);
    setError('');
    setStep('upload');
    setSelectedCourse('');
    
    // Clear file inputs
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const copyToClipboard = async () => {
    if (ocrResult?.text) {
      try {
        await navigator.clipboard.writeText(ocrResult.text);
        // Could add a toast notification here
      } catch (error) {
        console.error('Failed to copy text:', error);
      }
    }
  };

  const openGoogleDoc = () => {
    if (saveResult?.documentUrl) {
      window.open(saveResult.documentUrl, '_blank');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--muted)]">
      <Header />
      <Breadcrumb />
      <div className="max-w-4xl mx-auto px-4 py-8">
        
        <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Camera className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">Scan Your Notes</h1>
              <p className="text-[var(--text-secondary)]">Scan your notes into Glide and save them to Google Drive</p>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {/* Step 1: Upload/Camera */}
          {step === 'upload' && (
            <div className="space-y-6">
              {/* Course Selection */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Select Course
                </label>
                {coursesLoading ? (
                  <div className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-lg">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-[var(--text-secondary)]">Loading courses...</span>
                  </div>
                ) : (
                  <select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Choose a course...</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id.toString()}>
                        {course.name} ({course.course_code})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Image Upload Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* File Upload */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--border)] rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
                >
                  <Upload className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Upload Image</h3>
                  <p className="text-[var(--text-secondary)]">Choose an image file from your device</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                {/* Camera Capture */}
                <div
                  onClick={() => cameraInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--border)] rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
                >
                  <Camera className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Take Photo</h3>
                  <p className="text-[var(--text-secondary)]">Use your device camera to capture notes</p>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleCameraCapture}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Image Preview */}
              {selectedFile && previewUrl && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-medium text-[var(--text-primary)]">Selected Image</h3>
                    <button
                      onClick={() => setShowPreview(!showPreview)}
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-700"
                    >
                      {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      {showPreview ? 'Hide Preview' : 'Show Preview'}
                    </button>
                  </div>
                  
                  {showPreview && (
                    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Selected image"
                        className="w-full max-h-96 object-contain bg-[var(--muted)]"
                      />
                    </div>
                  )}
                  
                  <div className="text-sm text-[var(--text-secondary)]">
                    <p>File: {selectedFile.name}</p>
                    <p>Size: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={processImage}
                      disabled={!selectedCourse || loading}
                      className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <FileText className="w-4 h-4" />
                      Extract Text
                    </button>
                    <button
                      onClick={resetScanner}
                      className="px-4 py-2 border border-[var(--border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)]"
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
            <div className="text-center py-12">
              <Loader2 className="w-16 h-16 text-blue-600 animate-spin mx-auto mb-4" />
              <h3 className="text-xl font-medium text-[var(--text-primary)] mb-2">Processing Image</h3>
              <p className="text-[var(--text-secondary)]">Scanning your notes and extracting text...</p>
            </div>
          )}

          {/* Step 3: OCR Results */}
          {step === 'result' && ocrResult && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-medium text-[var(--text-primary)]">Extracted Text</h3>
                <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <span>Confidence: {ocrResult.confidence.toFixed(1)}%</span>
                  <span>•</span>
                  <span>{ocrResult.wordCount} words</span>
                </div>
              </div>

              <div className="bg-[var(--muted)] border border-[var(--border)] rounded-lg p-4 relative">
                <button
                  onClick={copyToClipboard}
                  className="absolute top-2 right-2 p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] rounded"
                  title="Copy to clipboard"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <pre className="whitespace-pre-wrap text-sm text-[var(--text-primary)] pr-10">
                  {ocrResult.text}
                </pre>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={saveToGoogleDrive}
                  disabled={loading}
                  className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save to Google Drive
                </button>
                <button
                  onClick={resetScanner}
                  className="px-4 py-2 border border-[var(--border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)]"
                >
                  <RefreshCw className="w-4 h-4" />
                  New Scan
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Saving */}
          {step === 'saving' && (
            <div className="text-center py-12">
              <Loader2 className="w-16 h-16 text-green-600 animate-spin mx-auto mb-4" />
              <h3 className="text-xl font-medium text-[var(--text-primary)] mb-2">Saving to Google Drive</h3>
              <p className="text-[var(--text-secondary)]">Creating your OCR document in the class folder...</p>
            </div>
          )}

          {/* Step 5: Saved Successfully */}
          {step === 'saved' && saveResult && (
            <div className="text-center py-12">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-xl font-medium text-[var(--text-primary)] mb-2">Successfully Saved!</h3>
              <p className="text-[var(--text-secondary)] mb-6">Your OCR document has been saved to Google Drive</p>

              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                <h4 className="font-medium text-green-900 mb-2">{saveResult.title}</h4>
                <p className="text-green-700 text-sm">{saveResult.message}</p>
              </div>

              <div className="flex gap-3 justify-center">
                <button
                  onClick={openGoogleDoc}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open in Google Docs
                </button>
                <button
                  onClick={resetScanner}
                  className="px-4 py-2 border border-[var(--border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Scan Another
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Tips Section */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-medium text-blue-900 dark:text-[var(--text-primary)] mb-3">Tips for Better OCR Results</h3>
          <ul className="space-y-2 text-blue-800">
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Ensure good lighting and avoid shadows on the text</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Keep the camera steady and text in focus</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Use high contrast between text and background</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Capture text straight-on, not at an angle</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>For handwritten notes, use clear, legible writing</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
