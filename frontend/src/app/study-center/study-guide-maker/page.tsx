'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CardBasedDocumentSelection } from '@/components/shared/CardBasedDocumentSelection';
import { DocumentCreationModal } from '@/components/shared/DocumentCreationModal';
import { CompactStepIndicator } from '@/components/shared/StepIndicator';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import { MarkdownContent } from '@/components/MarkdownContent';
import { getAvailableCoursesForStudyGuides, getCourseDocumentsForStudyGuides, generateStudyGuide, saveStudyGuideToGoogleDrive, testAuthentication, uploadFilesToCourse } from '@/services/api';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  BookOpen,
  FileText,
  Sparkles,
  Save,
  ChevronLeft,
  Loader2,
  Check,
  Download,
  Eye,
  EyeOff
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



interface StudyGuideSection {
  title: string;
  content: string;
  subsections?: {
    title: string;
    content: string;
  }[];
}

interface StudyGuide {
  id: string;
  title: string;
  summary: string;
  sections: StudyGuideSection[];
  keyTerms: {
    term: string;
    definition: string;
  }[];
  studyTips: string[];
  practiceQuestions: {
    question: string;
    answer: string;
  }[];
  type: string;
  courseId: string;
  courseName: string;
  documentIds: string[];
  createdAt: string;
  source: string;
}

export default function StudyGuideMaker() {
  const { user } = useTypedAuth();
  const [step, setStep] = useState<'select' | 'generate' | 'review'>('select');

  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [promptOnly, setPromptOnly] = useState(false);
  const [additionalContext, setAdditionalContext] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [studyGuideType, setStudyGuideType] = useState<string>('comprehensive');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [generatedStudyGuide, setGeneratedStudyGuide] = useState<StudyGuide | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showDocumentCreationModal, setShowDocumentCreationModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [studyGuideTitle, setStudyGuideTitle] = useState<string>('');

  // Step definitions for the indicator
  const steps = [
    {
      number: 1,
      label: 'Select Documents',
      shortLabel: 'Select',
      helper: 'Choose assignments or notes to generate a comprehensive study guide from.'
    },
    {
      number: 2,
      label: 'Generate Guide',
      shortLabel: 'Generate',
      helper: 'We assemble your guide and highlight the key concepts.'
    },
    {
      number: 3,
      label: 'Review & Save',
      shortLabel: 'Review',
      helper: 'Review the guide, edit sections, and save.'
    }
  ];

  // Get current step number
  const getCurrentStepNumber = () => {
    switch (step) {
      case 'select': return 1;
      case 'generate': return 2;
      case 'review': return 3;
      default: return 1;
    }
  };

  // Load available courses
  useEffect(() => {
    if (user) {
      loadAvailableCourses();
    }
  }, [user]);

  // Debug: Add test function to window object
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).testAuth = testAuthentication;
    }
  }, []);

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      const response = await getAvailableCoursesForStudyGuides();
      if ((response as any)?.success) {
        setAvailableCourses((response as any).courses.map((course: any) => ({
          ...course,
          isExpanded: false,
          isLoading: false
        })));
      } else {
        setAvailableCourses([]);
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
    if (!course) return;

    if (course.isExpanded) {
      // Collapse course
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isExpanded: false } : c
      ));
    } else {
      // Expand course and load documents if not already loaded
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: true } : c
      ));

      try {
        const response = await getCourseDocumentsForStudyGuides(courseId);
        if ((response as any)?.success) {
          setAvailableCourses(prev => prev.map(c =>
            c.id === courseId ? {
              ...c,
              documents: (response as any)?.documents,
              totalDocuments: (response as any)?.totalDocuments,
              isExpanded: true,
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

  // Removed unused function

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

  const generateStudyGuideFromDocs = async () => {
    if (!promptOnly && selectedDocs.length === 0) return;
    if (promptOnly && !additionalContext.trim()) return;

    try {
      setLoading(true);
      setStep('generate');

      // Ensure selectedCourse is set based on the documents
      if (!promptOnly && !selectedCourse && selectedDocs.length > 0) {
        const courseId = selectedDocs[0].courseId;
        const course = availableCourses.find(c => c.id === courseId);
        if (course) {
          setSelectedCourse(course);
        }
      }

      // Separate OCR docs (inline content) from regular Google Drive docs
      const ocrDocs = promptOnly ? [] : selectedDocs.filter(doc => doc.id.startsWith('ocr_') && doc.content);
      const regularDocs = promptOnly ? [] : selectedDocs.filter(doc => !doc.id.startsWith('ocr_') || !doc.content);
      const documentIds = regularDocs.map(doc => doc.id);
      const inlineDocuments = ocrDocs.map(doc => ({
        id: doc.id,
        name: doc.name,
        content: doc.content,
        type: doc.type,
        courseId: doc.courseId,
        courseName: doc.courseName
      }));

      const studyGuideOptions = {
        studyGuideType,
        customPrompt: studyGuideType === 'custom' ? customPrompt : null,
        promptOnly,
        additionalContext: additionalContext.trim() || undefined,
        ...(inlineDocuments.length > 0 ? { inlineDocuments } : {})
      };

      const response = await generateStudyGuide(documentIds, studyGuideOptions);

      if ((response as any)?.success) {
        setGeneratedStudyGuide((response as any)?.studyGuide);
        // Initialize all sections as expanded
        const initialExpanded: Record<string, boolean> = {};
        (response as any)?.studyGuide?.sections?.forEach((_: StudyGuideSection, index: number) => {
          initialExpanded[`section-${index}`] = true;
        });
        setExpandedSections(initialExpanded);
        setStep('review');
      } else {
        throw new Error('Failed to generate study guide');
      }
    } catch (error: any) {
      console.error('Error generating study guide:', error);

      // Check if this is a Google auth error
      if (error?.message?.includes('Google OAuth required') || error?.message?.includes('GOOGLE_AUTH_EXPIRED')) {
        setShowGoogleAuthModal(true);
        setStep('select');
      } else {
        alert('Failed to generate study guide. Please try again.');
        setStep('select');
      }
    } finally {
      setLoading(false);
    }
  };

  const saveGeneratedStudyGuide = async () => {
    if (!generatedStudyGuide) {
      alert('No study guide to save');
      return;
    }

    if (!selectedCourse) {
      alert('No course selected. Please go back and select a course.');
      return;
    }

    if (!studyGuideTitle.trim()) {
      alert('Please enter a title for the study guide');
      return;
    }

    try {
      setLoading(true);

      // Update the study guide title with the user-provided title
      const studyGuideWithTitle = {
        ...generatedStudyGuide,
        title: studyGuideTitle.trim()
      };

      const response = await saveStudyGuideToGoogleDrive(studyGuideWithTitle, parseInt(selectedCourse.id));

      if ((response as any)?.success) {
        alert('Study guide saved to Google Drive successfully!');
        setShowSaveModal(false);
        setStudyGuideTitle('');
        // Reset the form
        setStep('select');
        setSelectedDocs([]);
        setGeneratedStudyGuide(null);
        setSelectedCourse(null);
      } else {
        throw new Error('Failed to save study guide');
      }
    } catch (error) {
      console.error('Error saving study guide:', error);
      alert(`Failed to save study guide: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const toggleSectionExpanded = (sectionKey: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionKey]: !prev[sectionKey]
    }));
  };

  const handleGoogleAuthSuccess = () => {
    // Retry the study guide generation after successful authentication
    generateStudyGuideFromDocs();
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



  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Study Guide Maker" />
      <Breadcrumb />
      <div className="p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">

          {/* Progress Steps */}
          <CompactStepIndicator
            currentStep={getCurrentStepNumber()}
            steps={steps}
          />

          {/* Step 1: Document Selection */}
          {step === 'select' && (
            <div className="space-y-4 sm:space-y-6">

              {/* Study Guide Type Selection */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4 sm:p-6">
                <h3 className="text-base sm:text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Study Guide Type
                </h3>
                <SegmentedControl
                  options={[
                    { value: 'comprehensive', label: 'Comprehensive', shortLabel: 'Comp', desc: 'Detailed guide covering all topics' },
                    { value: 'exam-prep', label: 'Exam Prep', shortLabel: 'Exam', desc: 'Focused on exam preparation' },
                    { value: 'concept-map', label: 'Concept Map', shortLabel: 'Map', desc: 'Visual organization of concepts' },
                    { value: 'quick-reference', label: 'Quick Reference', shortLabel: 'Quick', desc: 'Concise bullet points' },
                    { value: 'custom', label: 'Custom', shortLabel: 'Custom', desc: 'Use your own prompt' }
                  ]}
                  value={studyGuideType}
                  onChange={setStudyGuideType}
                  columns={5}
                  mobileColumns={2}
                  showDescription={true}
                />

                {/* Custom Prompt Input */}
                {studyGuideType === 'custom' && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Custom Prompt
                    </label>
                    <textarea
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Describe what kind of study guide you want..."
                      className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                      rows={3}
                    />
                  </div>
                )}
              </div>

              {/* Document Selection */}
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

              {/* Generate Button */}
              <div className="flex justify-center">
                <button
                  onClick={generateStudyGuideFromDocs}
                  disabled={promptOnly ? !additionalContext.trim() : (selectedDocs.length === 0 || (studyGuideType === 'custom' && !customPrompt.trim()))}
                  className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  {promptOnly ? 'Generate from Prompt' : `Generate Study Guide (${selectedDocs.length} documents)`}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Generation Loading */}
          {step === 'generate' && (
            <div className="text-center py-16">
              <div className="max-w-md mx-auto">
                <Loader2 className="w-16 h-16 animate-spin text-[var(--glide-blue)] mx-auto mb-6" />
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-4">
                  Generating Your Study Guide
                </h2>
                <p className="text-[var(--secondary-color)] mb-6">
                  Our AI is analyzing your documents and creating a comprehensive study guide...
                </p>
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="space-y-3">
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Check className="w-4 h-4 text-green-500 mr-2" />
                      Processing {selectedDocs.length} documents
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--glide-blue)] mr-2" />
                      Analyzing content and extracting key concepts
                    </div>
                    <div className="flex items-center text-sm text-[var(--text-secondary)]">
                      <div className="w-4 h-4 border border-[var(--border)] rounded mr-2"></div>
                      Organizing information into study guide format
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Review & Save */}
          {step === 'review' && generatedStudyGuide && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                  Review Your Study Guide
                </h2>
                <p className="text-[var(--secondary-color)]">
                  Review the generated study guide and save it to your collection
                </p>
              </div>

              {/* Study Guide Header */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="mb-4">
                  <div className="mb-4">
                    <h3 className="text-lg sm:text-xl font-bold text-[var(--primary-color)] mb-2">
                      {generatedStudyGuide.title}
                    </h3>
                    <p className="text-sm sm:text-base text-[var(--secondary-color)] mb-4">
                      {generatedStudyGuide.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-[var(--secondary-color)]">
                      <span className="flex items-center">
                        <BookOpen className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                        <span className="truncate max-w-32 sm:max-w-none">{generatedStudyGuide.courseName}</span>
                      </span>
                      <span className="flex items-center">
                        <FileText className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                        {generatedStudyGuide.documentIds.length} docs
                      </span>
                      <span className="flex items-center">
                        <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                        {generatedStudyGuide.type}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                    <button
                      onClick={() => setStep('select')}
                      className="flex items-center justify-center px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors text-sm sm:text-base"
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      <span className="hidden sm:inline">Back to Selection</span>
                      <span className="sm:hidden">Back</span>
                    </button>
                    <button
                      onClick={() => setShowSaveModal(true)}
                      disabled={loading}
                      className="flex items-center justify-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm sm:text-base"
                    >
                      <Save className="w-4 h-4 mr-1" />
                      <span className="hidden sm:inline">Save to Google Drive</span>
                      <span className="sm:hidden">Save</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Study Guide Content */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                  {/* Sections */}
                  <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                    <div className="p-4 sm:p-6 border-b border-[var(--border)]">
                      <h4 className="text-base sm:text-lg font-semibold text-[var(--primary-color)]">
                        Study Guide Sections
                      </h4>
                    </div>
                    <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
                      {generatedStudyGuide.sections.map((section, index) => {
                        const sectionKey = `section-${index}`;
                        const isExpanded = expandedSections[sectionKey];

                        return (
                          <div key={index} className="border border-[var(--border)] rounded-lg">
                            <button
                              onClick={() => toggleSectionExpanded(sectionKey)}
                              className="w-full flex items-center justify-between p-3 sm:p-4 text-left hover:bg-[var(--muted)] transition-colors touch-manipulation"
                            >
                              <h5 className="font-medium text-sm sm:text-base text-[var(--primary-color)] pr-2">
                                {section.title}
                              </h5>
                              {isExpanded ? (
                                <EyeOff className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--text-secondary)] flex-shrink-0" />
                              ) : (
                                <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--text-secondary)] flex-shrink-0" />
                              )}
                            </button>
                            {isExpanded && (
                              <div className="px-3 sm:px-4 pb-3 sm:pb-4">
                                <MarkdownContent
                                  content={section.content}
                                  className="text-xs sm:text-sm leading-relaxed"
                                />
                                {section.subsections && section.subsections.length > 0 && (
                                  <div className="mt-3 sm:mt-4 space-y-2 sm:space-y-3">
                                    {section.subsections.map((subsection, subIndex) => (
                                      <div key={subIndex} className="ml-2 sm:ml-4 border-l-2 border-[var(--border)] pl-2 sm:pl-4">
                                        <h6 className="font-medium text-xs sm:text-sm text-[var(--primary-color)] mb-1 sm:mb-2">
                                          {subsection.title}
                                        </h6>
                                        <MarkdownContent
                                          content={subsection.content}
                                          className="text-xs sm:text-sm leading-relaxed"
                                        />
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Practice Questions */}
                  {generatedStudyGuide.practiceQuestions.length > 0 && (
                    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                      <div className="p-6 border-b border-[var(--border)]">
                        <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                          Practice Questions
                        </h4>
                      </div>
                      <div className="p-6 space-y-4">
                        {generatedStudyGuide.practiceQuestions.map((question, index) => (
                          <div key={index} className="border border-[var(--border)] rounded-lg p-4">
                            <h6 className="font-medium text-[var(--primary-color)] mb-2">
                              Q{index + 1}: {question.question}
                            </h6>
                            <MarkdownContent
                              content={question.answer}
                              className="text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Sidebar */}
                <div className="space-y-6">
                  {/* Key Terms */}
                  {generatedStudyGuide.keyTerms.length > 0 && (
                    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                      <div className="p-6 border-b border-[var(--border)]">
                        <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                          Key Terms
                        </h4>
                      </div>
                      <div className="p-6 space-y-3">
                        {generatedStudyGuide.keyTerms.map((term, index) => (
                          <div key={index} className="border-b border-[var(--border)] pb-3 last:border-b-0 last:pb-0">
                            <h6 className="font-medium text-[var(--primary-color)] mb-1">
                              {term.term}
                            </h6>
                            <p className="text-sm text-[var(--secondary-color)]">
                              {term.definition}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Study Tips */}
                  {generatedStudyGuide.studyTips.length > 0 && (
                    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                      <div className="p-6 border-b border-[var(--border)]">
                        <h4 className="text-lg font-semibold text-[var(--primary-color)]">
                          Study Tips
                        </h4>
                      </div>
                      <div className="p-6 space-y-2">
                        {generatedStudyGuide.studyTips.map((tip, index) => (
                          <div key={index} className="flex items-start">
                            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full mt-2 mr-3 flex-shrink-0"></div>
                            <div className="flex-1">
                              <MarkdownContent
                                content={tip}
                                className="text-sm"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                    <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                      Actions
                    </h4>
                    <div className="space-y-3">
                      <button
                        onClick={() => window.print()}
                        className="w-full flex items-center justify-center px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Print Study Guide
                      </button>
                      <button
                        onClick={() => setStep('select')}
                        className="w-full flex items-center justify-center px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        Generate Another
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Google Authentication Modal */}
      <GoogleAuthModal
        isOpen={showGoogleAuthModal}
        onClose={() => setShowGoogleAuthModal(false)}
        onSuccess={handleGoogleAuthSuccess}
        title="Google Authentication Required"
        description="To generate study guides from your Google Docs, please authenticate with Google to allow access to your documents."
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

      {/* Save to Google Drive Modal */}
      <Dialog open={showSaveModal} onOpenChange={setShowSaveModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Study Guide to Google Drive</DialogTitle>
            <DialogDescription>
              Your study guide will be saved to Google Drive in the class notes folder.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Study Guide Title
              </label>
              <input
                type="text"
                value={studyGuideTitle}
                onChange={(e) => setStudyGuideTitle(e.target.value)}
                placeholder="Enter study guide title..."
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            {selectedCourse && (
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700">
                  <span className="font-semibold">Course:</span> {selectedCourse?.name}
                </p>
                {studyGuideTitle && (
                  <p className="text-sm text-blue-700 mt-1">
                    <span className="font-semibold">Title:</span> {studyGuideTitle}
                  </p>
                )}
                <p className="text-sm text-blue-700 mt-1">
                  <span className="font-semibold">Type:</span> {generatedStudyGuide?.type || 'Study Guide'}
                </p>
              </div>
            )}
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowSaveModal(false)}
                disabled={loading}
                className="px-4 py-2 text-[var(--text-primary)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={saveGeneratedStudyGuide}
                disabled={loading || !selectedCourse || !generatedStudyGuide || !studyGuideTitle.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save to Drive
                  </>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
