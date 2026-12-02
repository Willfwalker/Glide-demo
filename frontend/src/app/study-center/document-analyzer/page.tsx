'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CardBasedDocumentSelection } from '@/components/shared/CardBasedDocumentSelection';
import { DocumentCreationModal } from '@/components/shared/DocumentCreationModal';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import { getAvailableCoursesForFlashcards, getCourseDocumentsForFlashcards, getDocumentContent, analyzeDocumentContent, uploadFilesToCourse } from '@/services/api';
import {
  BookOpen,
  FileText,
  FileEdit,
  Loader2,
  ArrowLeft,
  Sparkles,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  FileSearch,
  Eye,
  BarChart3
} from 'lucide-react';

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  dueDate?: string;
  points?: number;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}

interface CourseDocuments {
  notes: Document[];
  materials: Document[];
}

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
  totalDocuments?: number;
  documents?: CourseDocuments;
  isExpanded?: boolean;
  isLoading?: boolean;
}



interface AnalysisResult {
  overallScore: number;
  structureAnalysis: {
    score: number;
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
  };
  contentGaps: {
    score: number;
    identifiedGaps: string[];
    missingElements: string[];
    recommendations: string[];
  };
  flowAndCoherence: {
    score: number;
    strengths: string[];
    issues: string[];
    improvements: string[];
  };
  priorityAreas: string[];
  summary: string;
}

export default function DocumentAnalyzerPage() {
  const auth = useAuth();
  const user = (auth as any).user;
  const [step, setStep] = useState<'select' | 'view' | 'analyze'>('select');
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [promptOnly, setPromptOnly] = useState(false);
  const [additionalContext, setAdditionalContext] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [documentContent, setDocumentContent] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showDocumentCreationModal, setShowDocumentCreationModal] = useState(false);

  useEffect(() => {
    if (user) {
      loadAvailableCourses();
    }
  }, [user]);

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      const response = await getAvailableCoursesForFlashcards() as any;
      if (response.success) {
        setAvailableCourses(response.courses.map((course: any) => ({
          ...course,
          isExpanded: false,
          isLoading: false
        })));
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setAvailableCourses([]);
    } finally {
      setLoadingDocs(false);
    }
  };



  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course || course.documents) return;

    if (!course.isLoading) {
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: true } : c
      ));

      try {
        const response = await getCourseDocumentsForFlashcards(courseId) as any;

        if (response.success) {
          setAvailableCourses(prev => prev.map(c =>
            c.id === courseId ? {
              ...c,
              documents: response.documents,
              totalDocuments: response.totalDocuments,
              isExpanded: true,
              isLoading: false
            } : c
          ));
        } else {
          console.error(`[DEBUG] Course ${courseId} API returned success: false`, response);
        }
      } catch (error) {
        console.error(`Error loading documents for course ${courseId}:`, error);
        setAvailableCourses(prev => prev.map(c =>
          c.id === courseId ? { ...c, isLoading: false } : c
        ));
      }
    }
  };

  const handleDocumentToggle = (doc: Document) => {
    setSelectedDocs(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [doc]; // Only allow one document at a time for analysis
      }
    });
  };

  const handleFileUpload = async (files: File[], courseId: string) => {
    try {

      // Find course name
      const course = availableCourses.find(c => c.id === courseId);
      const courseName = course?.name || '';

      // Upload files to Google Drive
      const result = await uploadFilesToCourse(files, courseId, courseName);

      if (result.success) {
        // Refresh documents for this course to show newly uploaded files
        await handleCourseExpand(courseId);

        // Auto-select the newly uploaded documents
        if (result.files && result.files.length > 0) {
          const newDocs = result.files.map(file => ({
            id: file.id,
            name: file.name,
            type: file.type as any,
            courseId: file.courseId,
            courseName: file.courseName,
            url: file.url,
            size: file.size,
            contentType: file.mimeType,
            createdDate: file.createdDate
          }));

          // Add new documents to selected documents
          setSelectedDocs(prev => [...prev, ...newDocs]);
        }

        // Show success message
        const successCount = result.files?.length || 0;
        const errorCount = result.errors?.length || 0;

        if (errorCount > 0) {
          alert(`Uploaded ${successCount} of ${files.length} file(s). ${errorCount} file(s) failed.`);
        } else {
          alert(`Successfully uploaded ${successCount} file(s) to ${courseName}!`);
        }
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Error uploading files:', error);
      if (error?.requiresAuth || error?.authUrl || error?.status === 401 || error?.message?.includes('GOOGLE_AUTH_EXPIRED')) {
        setShowGoogleAuthModal(true);
        return;
      }
      alert(`Failed to upload files: ${error.message}`);
    }
  };

  const handleScanNotes = (courseId: string) => {
    // Navigate to OCR scanner with pre-selected course
    window.location.href = `/study-center/ocr-scanner?courseId=${courseId}`;
  };

  const handleDocumentSelect = async (doc: Document) => {
    try {
      setLoading(true);
      setSelectedDoc(doc);
      setStep('view');

      // Fetch document content
      const response = await getDocumentContent(doc.id) as any;
      if (response.success) {
        setDocumentContent(response.content);
      } else {
        setDocumentContent('Content not available for this document.');
      }
    } catch (error) {
      console.error('Error loading document content:', error);
      setDocumentContent('Error loading document content.');
    } finally {
      setLoading(false);
    }
  };

  const proceedWithSelectedDocument = () => {
    if (selectedDocs.length === 1) {
      handleDocumentSelect(selectedDocs[0]);
    }
  };

  const handleAnalyzeDocument = async () => {
    if (!selectedDoc || !documentContent) return;

    try {
      setLoading(true);
      setStep('analyze');

      const response = await analyzeDocumentContent(selectedDoc.id, { content: documentContent }) as any;
      if (response.success) {
        setAnalysisResult(response.analysis);
      } else {
        throw new Error('Failed to analyze document');
      }
    } catch (error) {
      console.error('Error analyzing document:', error);

      // Check if it's a service overload error
      if ((error instanceof Error && error.message?.includes('overloaded')) || (error instanceof Error && error.message?.includes('503'))) {
        alert('The AI analysis service is temporarily overloaded. Please try again in a few minutes.');
      } else {
        alert('Failed to analyze document. Please try again.');
      }

      setStep('view');
    } finally {
      setLoading(false);
    }
  };

  const resetToSelection = () => {
    setStep('select');
    setSelectedDocs([]);
    setSelectedDoc(null);
    setDocumentContent('');
    setAnalysisResult(null);

    // Reload courses
    loadAvailableCourses();
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600';
    if (score >= 6) return 'text-yellow-600';
    return 'text-red-600';
  };

  const handleCreateDocument = () => {
    setShowDocumentCreationModal(true);
  };

  const handleDocumentCreated = () => {
    // Refresh the available courses to show the new document
    loadAvailableCourses();
  };

  const handleGoogleAuthRequired = () => {
    setShowGoogleAuthModal(true);
  };

  const handleGoogleAuthSuccess = () => {
    // If we were trying to create a document, reopen the modal
    if (showDocumentCreationModal) {
      setShowDocumentCreationModal(true);
    }
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 8) return 'bg-green-100';
    if (score >= 6) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Document Analyzer" />
      <Breadcrumb />
      <div className="p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">

          {/* Step 1: Document Selection */}
          {step === 'select' && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                  Select Document to Analyze
                </h2>
                <p className="text-[var(--secondary-color)]">
                  Choose a single document to analyze its structure, content gaps, and flow
                </p>
              </div>

              {/* Document Selection */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4 sm:p-6">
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

              {/* Proceed Button */}
              {selectedDocs.length === 1 && (
                <div className="flex justify-center">
                  <button
                    onClick={proceedWithSelectedDocument}
                    className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    <Eye className="w-5 h-5 mr-2" />
                    Analyze Selected Document
                  </button>
                </div>
              )}

              {selectedDocs.length > 1 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <p className="text-yellow-800 text-center">
                    Please select only one document for analysis. You have {selectedDocs.length} documents selected.
                  </p>
                </div>
              )}

              {/* No courses found */}
              {availableCourses.length === 0 && !loadingDocs && (
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-12">
                  <div className="text-center">
                    <FileText className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-4" />
                    <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                      No Courses Found
                    </h3>
                    <p className="text-[var(--secondary-color)]">
                      No courses with documents available for analysis.
                    </p>
                    <p className="text-sm text-[var(--text-secondary)] mt-2">
                      Create some notes or assignments first to analyze content.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Document Content View */}
          {step === 'view' && selectedDoc && (
            <div className="space-y-4 sm:space-y-6">
              <div className="text-center">
                <h2 className="text-lg sm:text-2xl font-bold text-[var(--primary-color)] mb-2">
                  Review Document Content
                </h2>
                <p className="text-sm sm:text-base text-[var(--secondary-color)] px-4">
                  Review the document content before analysis
                </p>
              </div>

              {/* Document Info */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4 sm:p-6">
                <div className="mb-4">
                  <div className="flex items-start space-x-3 mb-3">
                    {selectedDoc.type === 'note' && <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-green-500 mt-0.5" />}
                    {selectedDoc.type === 'material' && <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 mt-0.5" />}
                    {(selectedDoc.type === 'lecture_notes' || selectedDoc.type === 'guided_notes' || selectedDoc.type === 'math_notes') && <FileEdit className="w-5 h-5 sm:w-6 sm:h-6 text-purple-500 mt-0.5" />}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base sm:text-lg font-semibold text-[var(--primary-color)] truncate">
                        {selectedDoc.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--secondary-color)]">
                        {selectedDoc.courseName} • {selectedDoc.type.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={resetToSelection}
                    className="flex items-center px-3 py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm sm:text-base touch-manipulation"
                  >
                    <ArrowLeft className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">Back to Selection</span>
                    <span className="sm:hidden">Back</span>
                  </button>
                </div>

                {/* Document Content */}
                <div className="border border-[var(--border)] rounded-lg p-3 sm:p-4 bg-[var(--muted)] max-h-64 sm:max-h-96 overflow-y-auto">
                  {loading ? (
                    <div className="flex items-center justify-center py-6 sm:py-8">
                      <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-[var(--glide-blue)]" />
                      <span className="ml-2 text-xs sm:text-sm text-[var(--secondary-color)]">Loading content...</span>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                      {documentContent || 'No content available for this document.'}
                    </div>
                  )}
                </div>

                {/* Analyze Button */}
                <div className="mt-4 sm:mt-6 flex justify-center">
                  <button
                    onClick={handleAnalyzeDocument}
                    disabled={loading || !documentContent}
                    className="flex items-center w-full sm:w-auto px-4 sm:px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm sm:text-base touch-manipulation justify-center"
                  >
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                    {loading ? 'Analyzing...' : 'Analyze Document'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Analysis Loading or Results */}
          {step === 'analyze' && (
            <>
              {/* Loading State */}
              {loading && (
                <div className="space-y-6">
                  <div className="text-center">
                    <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                      Analyzing Document
                    </h2>
                    <p className="text-[var(--secondary-color)]">
                      AI is analyzing your document for structure, gaps, and flow...
                    </p>
                  </div>

                  <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-12">
                    <div className="flex flex-col items-center justify-center space-y-6">
                      <div className="relative">
                        <Loader2 className="w-16 h-16 animate-spin text-[var(--glide-blue)]" />
                        <Sparkles className="w-8 h-8 text-yellow-500 absolute -top-2 -right-2 animate-pulse" />
                      </div>

                      <div className="text-center space-y-2">
                        <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                          Analyzing Document Content
                        </h3>
                        <p className="text-[var(--secondary-color)] max-w-md">
                          Our AI is carefully examining your document&apos;s structure, identifying content gaps,
                          and evaluating flow and coherence. This may take a moment...
                        </p>
                      </div>

                      <div className="flex items-center space-x-4 text-sm text-[var(--text-secondary)]">
                        <div className="flex items-center space-x-2">
                          <BarChart3 className="w-4 h-4" />
                          <span>Structure Analysis</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <FileSearch className="w-4 h-4" />
                          <span>Content Gaps</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <TrendingUp className="w-4 h-4" />
                          <span>Flow & Coherence</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Analysis Results */}
              {!loading && analysisResult && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                  Document Analysis Results
                </h2>
                <p className="text-[var(--secondary-color)]">
                  AI-powered analysis of structure, gaps, and flow
                </p>
              </div>

              {/* Overall Score */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="text-center">
                  <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full text-2xl font-bold ${getScoreBgColor(analysisResult.overallScore)} ${getScoreColor(analysisResult.overallScore)}`}>
                    {analysisResult.overallScore}/10
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mt-4 mb-2">
                    Overall Document Quality
                  </h3>
                  <p className="text-[var(--secondary-color)]">
                    {analysisResult.summary}
                  </p>
                </div>
              </div>

              {/* Analysis Sections */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Structure Analysis */}
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-center mb-4">
                    <BarChart3 className="w-6 h-6 text-blue-500 mr-3" />
                    <div>
                      <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                        Structure Analysis
                      </h3>
                      <div className={`text-sm font-medium ${getScoreColor(analysisResult.structureAnalysis.score)}`}>
                        Score: {analysisResult.structureAnalysis.score}/10
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {analysisResult.structureAnalysis.strengths.length > 0 && (
                      <div>
                        <h4 className="font-medium text-green-600 mb-2 flex items-center">
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Strengths
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.structureAnalysis.strengths.map((strength, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-green-500 mr-2">•</span>
                              {strength}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.structureAnalysis.weaknesses.length > 0 && (
                      <div>
                        <h4 className="font-medium text-red-600 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Areas for Improvement
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.structureAnalysis.weaknesses.map((weakness, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-red-500 mr-2">•</span>
                              {weakness}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.structureAnalysis.suggestions.length > 0 && (
                      <div>
                        <h4 className="font-medium text-blue-600 mb-2 flex items-center">
                          <TrendingUp className="w-4 h-4 mr-1" />
                          Suggestions
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.structureAnalysis.suggestions.map((suggestion, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-blue-500 mr-2">•</span>
                              {suggestion}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Content Gaps Analysis */}
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-center mb-4">
                    <FileSearch className="w-6 h-6 text-orange-500 mr-3" />
                    <div>
                      <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                        Content Gaps
                      </h3>
                      <div className={`text-sm font-medium ${getScoreColor(analysisResult.contentGaps.score)}`}>
                        Score: {analysisResult.contentGaps.score}/10
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {analysisResult.contentGaps.identifiedGaps.length > 0 && (
                      <div>
                        <h4 className="font-medium text-red-600 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Identified Gaps
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.contentGaps.identifiedGaps.map((gap, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-red-500 mr-2">•</span>
                              {gap}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.contentGaps.missingElements.length > 0 && (
                      <div>
                        <h4 className="font-medium text-orange-600 dark:text-orange-300 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Missing Elements
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.contentGaps.missingElements.map((element, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-orange-500 mr-2">•</span>
                              {element}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.contentGaps.recommendations.length > 0 && (
                      <div>
                        <h4 className="font-medium text-blue-600 mb-2 flex items-center">
                          <TrendingUp className="w-4 h-4 mr-1" />
                          Recommendations
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.contentGaps.recommendations.map((recommendation, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-blue-500 mr-2">•</span>
                              {recommendation}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Flow and Coherence Analysis */}
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-center mb-4">
                    <TrendingUp className="w-6 h-6 text-purple-500 mr-3" />
                    <div>
                      <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                        Flow & Coherence
                      </h3>
                      <div className={`text-sm font-medium ${getScoreColor(analysisResult.flowAndCoherence.score)}`}>
                        Score: {analysisResult.flowAndCoherence.score}/10
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {analysisResult.flowAndCoherence.strengths.length > 0 && (
                      <div>
                        <h4 className="font-medium text-green-600 mb-2 flex items-center">
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Strengths
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.flowAndCoherence.strengths.map((strength, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-green-500 mr-2">•</span>
                              {strength}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.flowAndCoherence.issues.length > 0 && (
                      <div>
                        <h4 className="font-medium text-red-600 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Flow Issues
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.flowAndCoherence.issues.map((issue, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-red-500 mr-2">•</span>
                              {issue}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysisResult.flowAndCoherence.improvements.length > 0 && (
                      <div>
                        <h4 className="font-medium text-blue-600 mb-2 flex items-center">
                          <TrendingUp className="w-4 h-4 mr-1" />
                          Improvements
                        </h4>
                        <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                          {analysisResult.flowAndCoherence.improvements.map((improvement, index) => (
                            <li key={index} className="flex items-start">
                              <span className="text-blue-500 mr-2">•</span>
                              {improvement}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Priority Areas */}
              {analysisResult.priorityAreas.length > 0 && (
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                    <AlertCircle className="w-6 h-6 text-red-500 mr-3" />
                    Priority Areas for Improvement
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {analysisResult.priorityAreas.map((area, index) => (
                      <div key={index} className="flex items-start p-3 bg-red-50 border border-red-200 rounded-lg">
                        <span className="text-red-500 font-bold mr-2">{index + 1}.</span>
                        <span className="text-red-700">{area}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-center space-x-4">
                <button
                  onClick={resetToSelection}
                  className="flex items-center px-6 py-3 border border-[var(--border)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 mr-2" />
                  Analyze Another Document
                </button>
              </div>
            </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Google Authentication Modal */}
      <GoogleAuthModal
        isOpen={showGoogleAuthModal}
        onClose={() => setShowGoogleAuthModal(false)}
        onSuccess={handleGoogleAuthSuccess}
        title="Google Authentication Required"
        description="To create documents, please authenticate with Google to allow access to your Google Drive."
      />

      {/* Document Creation Modal */}
      <DocumentCreationModal
        open={showDocumentCreationModal}
        onOpenChange={setShowDocumentCreationModal}
        onDocumentCreated={handleDocumentCreated}
        availableCourses={availableCourses}
        onGoogleAuthRequired={handleGoogleAuthRequired}
        useAIToolsAPI={true}
      />
    </div>
  );
}
