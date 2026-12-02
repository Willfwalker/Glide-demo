'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  BookOpen,
  FileText,
  Camera,
  Plus,
  Loader2,
  X,
  Check,
  ChevronRight,
  FileEdit,
  Mic,
  ClipboardList,
  GraduationCap,
  HelpCircle,
  MessageSquarePlus
} from 'lucide-react';
import { DocumentSelectionTable } from './DocumentSelectionTable';
import { OCRModal } from './OCRModal';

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

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
  totalDocuments?: number;
  documents?: {
    notes: Document[];
    materials: Document[];
  };
}

interface CardBasedDocumentSelectionProps {
  availableCourses: Course[];
  selectedDocs: Document[];
  onDocumentToggle: (doc: Document) => void;
  onCourseExpand: (courseId: string) => void;
  loading?: boolean;
  onFileUpload?: (files: File[], courseId: string) => Promise<void>;
  onScanNotes?: (courseId: string) => void;
  onCreateDocument?: (courseId: string) => void;
  maxCharacters?: number; // Maximum character count to prevent context window issues
  promptOnly?: boolean;
  onPromptOnlyChange?: (value: boolean) => void;
  additionalContext?: string;
  onAdditionalContextChange?: (value: string) => void;
}

type ActiveCard = 'upload' | 'notes' | 'materials' | 'scan' | null;

export function CardBasedDocumentSelection({
  availableCourses,
  selectedDocs,
  onDocumentToggle,
  onCourseExpand,
  loading = false,
  onFileUpload,
  onScanNotes,
  onCreateDocument,
  maxCharacters = 500000, // Default 500K characters to prevent context window issues
  promptOnly = false,
  onPromptOnlyChange,
  additionalContext = '',
  onAdditionalContextChange
}: CardBasedDocumentSelectionProps) {
  const [activeCard, setActiveCard] = useState<ActiveCard>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNotes, setShowNotes] = useState(true);
  const [showMaterials, setShowMaterials] = useState(true);
  const [isOCRModalOpen, setIsOCRModalOpen] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const [showExpandedContent, setShowExpandedContent] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Track whether expanded content should be visible (with animation)
  const hasExpandedContent = !promptOnly && activeCard !== null;

  useEffect(() => {
    if (hasExpandedContent) {
      // Opening: show immediately
      setShowExpandedContent(true);
      setIsCollapsing(false);
    } else if (showExpandedContent) {
      // Closing: animate out then hide
      setIsCollapsing(true);
      const timer = setTimeout(() => {
        setShowExpandedContent(false);
        setIsCollapsing(false);
      }, 250); // match CSS transition duration
      return () => clearTimeout(timer);
    }
  }, [hasExpandedContent]);

  // Estimate character count for a document
  const estimateCharacterCount = (doc: Document): number => {
    // If content is available, use actual length
    if (doc.content) {
      return doc.content.length;
    }
    // If word count is available, estimate (avg 6 chars per word)
    if (doc.wordCount) {
      return doc.wordCount * 6;
    }
    // For materials with size in bytes
    if (doc.size) {
      return doc.size;
    }
    // Default estimate for unknown documents
    return 5000;
  };

  // Calculate total character count of selected documents
  const totalCharacters = selectedDocs.reduce((sum, doc) => sum + estimateCharacterCount(doc), 0);

  // Format character count for display (e.g., "450K" or "1.2M")
  const formatCharCount = (count: number): string => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
      return `${Math.round(count / 1000)}K`;
    }
    return count.toString();
  };

  // Get document icon based on type
  const getDocumentIcon = (type: string, className: string = 'w-5 h-5') => {
    switch (type) {
      case 'lecture_notes':
        return <Mic className={`${className} text-purple-500 dark:text-purple-400`} />;
      case 'guided_notes':
        return <FileEdit className={`${className} text-blue-500 dark:text-blue-400`} />;
      case 'math_notes':
        return <FileText className={`${className} text-green-500 dark:text-green-400`} />;
      case 'study_guide':
        return <GraduationCap className={`${className} text-indigo-500 dark:text-indigo-400`} />;
      case 'practice_quiz':
        return <HelpCircle className={`${className} text-orange-500 dark:text-orange-400`} />;
      case 'assignment':
        return <ClipboardList className={`${className} text-red-500 dark:text-red-400`} />;
      case 'material':
        return <FileText className={`${className} text-[var(--text-secondary)]`} />;
      default:
        return <BookOpen className={`${className} text-blue-500 dark:text-blue-400`} />;
    }
  };

  // Format document type label
  const getDocumentTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      lecture_notes: 'Lecture Notes',
      guided_notes: 'Guided Notes',
      math_notes: 'Math Notes',
      study_guide: 'Study Guide',
      practice_quiz: 'Practice Quiz',
      assignment: 'Assignment',
      material: 'Material',
      note: 'Note'
    };
    return labels[type] || type;
  };

  // Format date - currently unused but kept for potential future use
  // const formatDate = (dateString?: string) => {
  //   if (!dateString) return '';
  //   const date = new Date(dateString);
  //   return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  // };

  // Handle drag and drop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (!selectedCourse || !onFileUpload) return;

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      setUploadingFiles(true);
      try {
        await onFileUpload(files, selectedCourse.id);
      } finally {
        setUploadingFiles(false);
      }
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedCourse || !onFileUpload) return;

    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setUploadingFiles(true);
      try {
        await onFileUpload(files, selectedCourse.id);
      } finally {
        setUploadingFiles(false);
      }
    }
  };

  const handleCardClick = (card: ActiveCard) => {
    // Special handling for scan card - open OCR modal
    if (card === 'scan') {
      setIsOCRModalOpen(true);
      return;
    }

    // Toggle off if clicking the already-active card
    if (activeCard === card) {
      setActiveCard(null);
      setSelectedCourse(null);
      setSearchTerm('');
      return;
    }

    setActiveCard(card);
    setSelectedCourse(null);
    setSearchTerm('');

    // Set filter states based on card type
    if (card === 'notes') {
      setShowNotes(true);
      setShowMaterials(false);
    } else if (card === 'materials') {
      setShowNotes(false);
      setShowMaterials(true);
    }
  };

  // Determine if a card should show as active based on filter state
  const isCardActive = (card: 'upload' | 'notes' | 'materials' | 'scan') => {
    if (card === 'upload') {
      return activeCard === 'upload';
    } else if (card === 'notes') {
      // Notes card is active if showNotes is true (regardless of showMaterials)
      return showNotes && (activeCard === 'notes' || activeCard === 'materials');
    } else if (card === 'materials') {
      // Materials card is active if showMaterials is true (regardless of showNotes)
      return showMaterials && (activeCard === 'notes' || activeCard === 'materials');
    } else if (card === 'scan') {
      return activeCard === 'scan';
    }
    return false;
  };

  const handleCourseSelect = (course: Course) => {
    setSelectedCourse(course);
    onCourseExpand(course.id);
  };

  const handleCourseSelectForTable = (course: Course) => {
    // Select all documents from the course
    if (course.documents) {
      const allDocs = [...(course.documents.notes || []), ...(course.documents.materials || [])];
      allDocs.forEach(doc => {
        if (!selectedDocs.some(d => d.id === doc.id)) {
          onDocumentToggle(doc);
        }
      });
    }
  };

  // Remove a selected document
  const handleRemoveSelectedDoc = (docId: string) => {
    const doc = selectedDocs.find(d => d.id === docId);
    if (doc) {
      onDocumentToggle(doc);
    }
  };

  // Handle OCR completion - auto-select the document
  const handleOCRComplete = (document: Document) => {
    // Add the OCR document to selected documents
    onDocumentToggle(document);
    // Close the modal
    setIsOCRModalOpen(false);
  };

  return (
    <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--muted)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-[var(--primary-color)]">
              Select Documents
            </h3>
            <p className="text-xs text-[var(--secondary-color)] mt-0.5">
              {promptOnly
                ? 'Prompt only mode — generate from your prompt without documents'
                : `${selectedDocs.length} selected • ${formatCharCount(totalCharacters)} / ${formatCharCount(maxCharacters)} chars`
              }
            </p>
          </div>
          {/* Prompt Only Toggle */}
          <button
            onClick={() => onPromptOnlyChange?.(!promptOnly)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer ${
              promptOnly
                ? 'bg-[var(--glide-blue)] text-white'
                : 'bg-[var(--card)] border border-[var(--border)] text-[var(--secondary-color)] hover:border-[var(--glide-blue)] hover:text-[var(--glide-blue)]'
            }`}
          >
            <div className={`relative w-8 h-4 rounded-full transition-colors duration-200 ${promptOnly ? 'bg-white/30' : 'bg-[var(--border)]'}`}>
              <div className={`absolute top-0.5 w-3 h-3 rounded-full transition-all duration-200 ${
                promptOnly ? 'left-4.5 bg-white translate-x-[2px]' : 'left-0.5 bg-[var(--white-grey)]'
              }`} />
            </div>
            <span>Prompt Only</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* 4 Cards - Single Row Layout */}
        <div className="relative">
          {/* Prompt Only Overlay */}
          {promptOnly && (
            <div
              className="absolute inset-0 z-10 bg-[var(--card)]/60 dark:bg-[var(--card)]/70 backdrop-blur-[1px] rounded-xl flex items-center justify-center cursor-not-allowed"
              title="Prompt only mode — disable toggle to select documents"
            >
              <span className="px-4 py-2 bg-[var(--muted)] border border-[var(--border)] rounded-full text-sm font-medium text-[var(--secondary-color)] shadow-sm">
                Prompt Only Mode
              </span>
            </div>
          )}

          <div className={`grid grid-cols-2 md:grid-cols-4 gap-4 ${promptOnly ? 'opacity-40 pointer-events-none' : ''}`}>
            {/* Card 1: Upload New Document */}
            <button
              onClick={() => handleCardClick('upload')}
              disabled={promptOnly}
              className={`group relative bg-[var(--card)] border-2 rounded-xl p-5 hover:shadow-md transition-all duration-200 cursor-pointer text-left ${
                isCardActive('upload')
                  ? 'border-[var(--glide-blue)] shadow-md ring-2 ring-[var(--glide-blue)] ring-opacity-20'
                  : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
              }`}
            >
              {isCardActive('upload') && (
                <div className="absolute top-2.5 right-2.5">
                  <div className="w-5 h-5 bg-[var(--glide-blue)] rounded-full flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
              )}
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
                  <Upload className="w-6 h-6 text-[var(--glide-blue)]" />
                </div>
                <h4 className="text-base font-semibold text-[var(--primary-color)] mb-0.5">
                  Upload
                </h4>
                <p className="text-xs text-[var(--secondary-color)] leading-tight">
                  PDF, DOCX, Images
                </p>
              </div>
            </button>

            {/* Card 2: Lecture Notes */}
            <button
              onClick={() => handleCardClick('notes')}
              disabled={promptOnly}
              className={`group relative bg-[var(--card)] border-2 rounded-xl p-5 hover:shadow-md transition-all duration-200 cursor-pointer text-left ${
                isCardActive('notes')
                  ? 'border-[var(--glide-blue)] shadow-md ring-2 ring-[var(--glide-blue)] ring-opacity-20'
                  : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
              }`}
            >
              {isCardActive('notes') && (
                <div className="absolute top-2.5 right-2.5">
                  <div className="w-5 h-5 bg-[var(--glide-blue)] rounded-full flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
              )}
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/20 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
                  <Mic className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                </div>
                <h4 className="text-base font-semibold text-[var(--primary-color)] mb-0.5">
                  Lecture Notes
                </h4>
                <p className="text-xs text-[var(--secondary-color)] leading-tight">
                  AI-generated notes
                </p>
              </div>
            </button>

            {/* Card 3: Course Materials */}
            <button
              onClick={() => handleCardClick('materials')}
              disabled={promptOnly}
              className={`group relative bg-[var(--card)] border-2 rounded-xl p-5 hover:shadow-md transition-all duration-200 cursor-pointer text-left ${
                isCardActive('materials')
                  ? 'border-[var(--glide-blue)] shadow-md ring-2 ring-[var(--glide-blue)] ring-opacity-20'
                  : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
              }`}
            >
              {isCardActive('materials') && (
                <div className="absolute top-2.5 right-2.5">
                  <div className="w-5 h-5 bg-[var(--glide-blue)] rounded-full flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
              )}
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
                  <FileText className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <h4 className="text-base font-semibold text-[var(--primary-color)] mb-0.5">
                  Materials
                </h4>
                <p className="text-xs text-[var(--secondary-color)] leading-tight">
                  PDFs, slides, Canvas
                </p>
              </div>
            </button>

            {/* Card 4: Scan Handwritten Notes */}
            <button
              onClick={() => handleCardClick('scan')}
              disabled={promptOnly}
              className={`group relative bg-[var(--card)] border-2 rounded-xl p-5 hover:shadow-md transition-all duration-200 cursor-pointer text-left ${
                isCardActive('scan')
                  ? 'border-[var(--glide-blue)] shadow-md ring-2 ring-[var(--glide-blue)] ring-opacity-20'
                  : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
              }`}
            >
              {isCardActive('scan') && (
                <div className="absolute top-2.5 right-2.5">
                  <div className="w-5 h-5 bg-[var(--glide-blue)] rounded-full flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
              )}
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-orange-50 dark:bg-orange-900/20 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
                  <Camera className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                </div>
                <h4 className="text-base font-semibold text-[var(--primary-color)] mb-0.5">
                  Scan Notes
                </h4>
                <p className="text-xs text-[var(--secondary-color)] leading-tight">
                  OCR text extraction
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Additional Context / Prompt Text Area */}
        <div className="mt-4">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquarePlus className="w-4 h-4 text-[var(--secondary-color)]" />
            {promptOnly ? (
              <label className="text-sm font-medium text-[var(--primary-color)]">
                Enter your prompt
              </label>
            ) : (
              <>
                <label className="text-sm font-medium text-[var(--primary-color)]">
                  Additional Context
                </label>
                <span className="text-xs text-[var(--text-secondary)]">(optional)</span>
              </>
            )}
          </div>
          <textarea
            value={additionalContext}
            onChange={(e) => onAdditionalContextChange?.(e.target.value)}
            placeholder={promptOnly
              ? "Describe what you want to generate..."
              : "Add any extra instructions or context for the AI..."
            }
            rows={promptOnly ? 4 : 3}
            className="w-full px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl text-sm text-[var(--primary-color)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none transition-all"
          />
        </div>

        {/* Expanded Content Sections - with collapse animation */}
        {showExpandedContent && (
          <div
            className={`transition-all duration-250 ease-in-out overflow-hidden ${
              isCollapsing ? 'opacity-0 max-h-0 mt-0' : 'opacity-100 max-h-[2000px] mt-6'
            }`}
          >
            {/* Selected Documents Section - Shows above document list */}
            {activeCard && selectedDocs.length > 0 && (
              <div className="mb-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-[var(--primary-color)]">
                      Selected Documents ({selectedDocs.length})
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--secondary-color)]">
                        {formatCharCount(totalCharacters)} / {formatCharCount(maxCharacters)}
                      </span>
                      {totalCharacters >= maxCharacters && (
                        <span className="text-xs bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 px-2 py-1 rounded-full">
                          Limit reached
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between bg-[var(--card)] rounded-lg px-3 py-2 border border-blue-200 dark:border-blue-800"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {getDocumentIcon(doc.type, 'w-4 h-4')}
                          <span className="text-sm text-[var(--primary-color)] truncate">
                            {doc.name}
                          </span>
                          <span className="text-xs px-2 py-0.5 bg-[var(--muted)] rounded-full text-[var(--text-secondary)] flex-shrink-0">
                            {getDocumentTypeLabel(doc.type)}
                          </span>
                        </div>
                        <button
                          onClick={() => handleRemoveSelectedDoc(doc.id)}
                          className="flex-shrink-0 ml-2 p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-colors"
                          title="Remove"
                        >
                          <X className="w-4 h-4 text-[var(--text-secondary)] hover:text-red-500 dark:hover:text-red-400" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Warning when limit is reached */}
            {activeCard && totalCharacters >= maxCharacters && (
              <div className="mb-4">
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    <strong>Character limit reached:</strong> You've reached the maximum of {formatCharCount(maxCharacters)} characters ({totalCharacters.toLocaleString()} chars).
                    Remove some documents to select others.
                  </p>
                </div>
              </div>
            )}

            {/* Course Selection View (for upload and scan) */}
            {(activeCard === 'upload' || activeCard === 'scan') && !selectedCourse && (
              <div className="space-y-3">
                <p className="text-sm text-[var(--secondary-color)] mb-4">
                  Select a course to continue
                </p>
                {availableCourses.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 text-sm text-[var(--text-secondary)]">
                    No courses found. If this looks wrong, confirm your Canvas connection and that the AI tools service is running.
                  </div>
                ) : (
                  availableCourses.map((course) => (
                    <button
                      key={course.id}
                      onClick={() => handleCourseSelect(course)}
                      className="w-full flex items-center justify-between p-4 bg-[var(--card)] border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                          <BookOpen className="w-5 h-5 text-[var(--glide-blue)]" />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-[var(--primary-color)]">
                            {course.name}
                          </p>
                          <p className="text-xs text-[var(--secondary-color)]">
                            {course.code}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[var(--text-secondary)]" />
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Upload View */}
            {activeCard === 'upload' && selectedCourse && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                      <BookOpen className="w-4 h-4 text-[var(--glide-blue)]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--primary-color)]">{selectedCourse.name}</p>
                      <p className="text-xs text-[var(--secondary-color)]">{selectedCourse.code}</p>
                    </div>
                  </div>
                  {onCreateDocument && (
                    <button
                      onClick={() => onCreateDocument(selectedCourse.id)}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-white bg-[var(--glide-blue)] rounded-lg hover:bg-blue-600 dark:hover:bg-blue-700 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Create New Doc
                    </button>
                  )}
                </div>

                <div
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200 ${
                    isDragging
                      ? 'border-[var(--glide-blue)] bg-blue-50 dark:bg-blue-900/20 scale-[1.02]'
                      : 'border-[var(--border)] hover:border-[var(--glide-blue)] hover:bg-blue-50 dark:hover:bg-blue-900/20'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif"
                  />
                  <div className={`w-20 h-20 bg-[var(--card)] rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-sm transition-transform ${
                    isDragging ? 'scale-110' : ''
                  }`}>
                    <Upload className={`w-10 h-10 ${isDragging ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)]'}`} />
                  </div>
                  {uploadingFiles ? (
                    <div className="flex flex-col items-center">
                      <Loader2 className="w-6 h-6 text-[var(--glide-blue)] animate-spin mb-2" />
                      <p className="text-sm font-medium text-[var(--primary-color)]">Uploading files...</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-base font-semibold text-[var(--primary-color)] mb-2">
                        {isDragging ? 'Drop your files here' : 'Drag & drop your files here'}
                      </p>
                      <p className="text-sm text-[var(--secondary-color)] mb-3">
                        {isDragging ? '' : 'or click to browse'}
                      </p>
                      <div className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--card)] rounded-lg border border-[var(--border)] text-xs text-[var(--text-secondary)]">
                        <span>Supported: PDF, DOC, DOCX, TXT, JPG, PNG, GIF • Max 50MB per file</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Scan View */}
            {activeCard === 'scan' && selectedCourse && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--primary-color)]">{selectedCourse.name}</p>
                    <p className="text-xs text-[var(--secondary-color)]">{selectedCourse.code}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    onClick={() => {
                      if (onScanNotes) {
                        onScanNotes(selectedCourse.id);
                      }
                    }}
                    className="border-2 border-dashed border-[var(--border)] rounded-xl p-8 text-center cursor-pointer hover:border-[var(--glide-blue)] hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all"
                  >
                    <Camera className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
                    <h4 className="text-base font-medium text-[var(--primary-color)] mb-2">Use Camera</h4>
                    <p className="text-sm text-[var(--secondary-color)]">Take a photo of your notes</p>
                  </button>

                  <button
                    onClick={() => {
                      if (onScanNotes) {
                        onScanNotes(selectedCourse.id);
                      }
                    }}
                    className="border-2 border-dashed border-[var(--border)] rounded-xl p-8 text-center cursor-pointer hover:border-[var(--glide-blue)] hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all"
                  >
                    <Upload className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
                    <h4 className="text-base font-medium text-[var(--primary-color)] mb-2">Upload Image</h4>
                    <p className="text-sm text-[var(--secondary-color)]">Choose an image file</p>
                  </button>
                </div>
              </div>
            )}

            {/* Notes/Materials Document List View - Using DocumentSelectionTable */}
            {(activeCard === 'notes' || activeCard === 'materials') && (
              <div>
                <DocumentSelectionTable
                  availableCourses={availableCourses}
                  selectedDocs={selectedDocs}
                  onDocumentToggle={onDocumentToggle}
                  onCourseExpand={onCourseExpand}
                  onCourseSelect={handleCourseSelectForTable}
                  loading={loading}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  showNotes={showNotes}
                  onShowNotesChange={setShowNotes}
                  showMaterials={showMaterials}
                  onShowMaterialsChange={setShowMaterials}
                  showCreateButton={activeCard === 'notes' && !!onCreateDocument}
                  maxCharacters={maxCharacters}
                  estimateCharacterCount={estimateCharacterCount}
                  onCreateDocument={onCreateDocument ? () => {
                    // Get first course or selected course
                    const courseId = selectedCourse?.id || availableCourses[0]?.id;
                    if (courseId && onCreateDocument) {
                      onCreateDocument(courseId);
                    }
                  } : undefined}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* OCR Modal */}
      <OCRModal
        isOpen={isOCRModalOpen}
        onClose={() => setIsOCRModalOpen(false)}
        courses={availableCourses.map(c => ({ id: c.id, name: c.name }))}
        onOCRComplete={handleOCRComplete}
      />
    </div>
  );
}
