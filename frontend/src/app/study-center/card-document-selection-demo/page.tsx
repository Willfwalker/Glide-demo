'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CardBasedDocumentSelection } from '@/components/shared/CardBasedDocumentSelection';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import {
  getAvailableCoursesForStudyGuides,
  getCourseDocumentsForStudyGuides,
  testAuthentication
} from '@/services/api';
import { ArrowRight } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}


export default function CardDocumentSelectionDemo() {
  const router = useRouter();
  const { user } = useTypedAuth();

  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [promptOnly, setPromptOnly] = useState(false);
  const [additionalContext, setAdditionalContext] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [googleAuthUrl, setGoogleAuthUrl] = useState('');

  // Load available courses on mount
  useEffect(() => {
    if (user) {
      loadAvailableCourses();
      checkGoogleAuth();
    }
  }, [user]);

  const checkGoogleAuth = async () => {
    try {
      const response = await testAuthentication() as any;
      if (!response.authenticated) {
        setShowGoogleAuthModal(true);
        if (response.authUrl) {
          setGoogleAuthUrl(response.authUrl);
        }
      }
    } catch (error) {
      console.error('Error checking Google authentication:', error);
    }
  };

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      const response = await getAvailableCoursesForStudyGuides() as any;
      if (response.success) {
        setAvailableCourses(response.courses || []);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course || course.documents) return;

    // Set loading state
    setAvailableCourses(prev => prev.map(c =>
      c.id === courseId ? { ...c, isLoading: true } : c
    ));

    try {
      const response = await getCourseDocumentsForStudyGuides(courseId) as any;
      if (response.success && response.course) {
        setAvailableCourses(prev => prev.map(c =>
          c.id === courseId ? {
            ...c,
            documents: response.course.documents,
            totalDocuments: response.course.totalDocuments,
            isLoading: false
          } : c
        ));
      }
    } catch (error) {
      console.error(`Error loading documents for course ${courseId}:`, error);
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: false } : c
      ));
    }
  };

  const handleDocumentToggle = (doc: Document) => {
    setSelectedDocs(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [...prev, doc];
      }
    });
  };

  const handleFileUpload = async (files: File[], courseId: string) => {
    // TODO: Implement file upload to Google Drive
    // This would call an API endpoint to upload files to the selected course folder
    alert(`File upload not yet implemented. Would upload ${files.length} file(s) to course ${courseId}`);
  };

  const handleScanNotes = (courseId: string) => {
    // Navigate to OCR scanner with pre-selected course
    router.push(`/study-center/ocr-scanner?courseId=${courseId}`);
  };

  const handleCreateDocument = (courseId: string) => {
    // TODO: Implement document creation
    alert(`Document creation not yet implemented for course ${courseId}`);
  };

  const handleGoogleAuthComplete = () => {
    setShowGoogleAuthModal(false);
    loadAvailableCourses();
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--white-grey)]">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-64px)]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--white-grey)]">
      <Header />
      <Breadcrumb />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        <div className="mt-6">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-2">
              Card-Based Document Selection Demo
            </h1>
            <p className="text-[var(--secondary-color)]">
              New intuitive interface for selecting and uploading documents
            </p>
          </div>

          {/* Card-Based Document Selection */}
          <div className="mb-8 bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4 sm:p-6">
            <CardBasedDocumentSelection
              availableCourses={availableCourses}
              selectedDocs={selectedDocs}
              onDocumentToggle={handleDocumentToggle}
              onCourseExpand={handleCourseExpand}
              loading={loadingDocs}
              onFileUpload={handleFileUpload}
              onScanNotes={handleScanNotes}
              onCreateDocument={handleCreateDocument}
              promptOnly={promptOnly}
              onPromptOnlyChange={setPromptOnly}
              additionalContext={additionalContext}
              onAdditionalContextChange={setAdditionalContext}
            />
          </div>

          {/* Selected Documents Summary */}
          {selectedDocs.length > 0 && (
            <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                    Selected Documents ({selectedDocs.length})
                  </h3>
                  <div className="space-y-1">
                    {selectedDocs.slice(0, 5).map(doc => (
                      <p key={doc.id} className="text-sm text-[var(--secondary-color)]">
                        • {doc.name}
                      </p>
                    ))}
                    {selectedDocs.length > 5 && (
                      <p className="text-sm text-[var(--text-secondary)]">
                        + {selectedDocs.length - 5} more...
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => alert('Proceed with selected documents')}
                  className="flex items-center gap-2 px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors font-medium"
                >
                  Continue
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Instructions */}
          <div className="mt-8 bg-blue-50 border border-blue-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-blue-900 dark:text-[var(--text-primary)] mb-3">
              How to Use
            </h3>
            <ul className="space-y-2 text-sm text-blue-800">
              <li>• <strong>Add New Document:</strong> Upload files with drag-and-drop or browse</li>
              <li>• <strong>Lecture Notes:</strong> Select from your AI-generated lecture notes from recordings</li>
              <li>• <strong>Course Materials:</strong> Choose PDFs, slides, and files from Canvas</li>
              <li>• <strong>Scan Handwritten Notes:</strong> Use OCR to extract text from images</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Google Auth Modal */}
      <GoogleAuthModal
        open={showGoogleAuthModal}
        onOpenChange={setShowGoogleAuthModal}
        authUrl={googleAuthUrl}
        onAuthComplete={handleGoogleAuthComplete}
      />
    </div>
  );
}
