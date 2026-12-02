'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  FileText,
  FileEdit,
  Search,
  Loader2,
  Check,
  ChevronDown,
  Mic,
  Plus,
  ClipboardList,
  GraduationCap,
  HelpCircle,
  Circle,
  CheckCircle2
} from 'lucide-react';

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



interface DocumentSelectionTableProps {
  availableCourses: Course[];
  selectedDocs: Document[];
  onDocumentToggle: (doc: Document) => void;
  onCourseExpand: (courseId: string) => void;
  onCourseSelect: (course: Course) => void;
  loading?: boolean;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  showNotes: boolean;
  onShowNotesChange: (show: boolean) => void;
  showMaterials: boolean;
  onShowMaterialsChange: (show: boolean) => void;
  showSemesterFilter?: boolean;
  maxCharacters?: number; // Maximum character count to prevent context window issues
  estimateCharacterCount?: (doc: Document) => number; // Function to estimate character count
  // Document creation props
  onCreateDocument?: () => void;
  showCreateButton?: boolean;
}

export function DocumentSelectionTable({
  availableCourses,
  selectedDocs,
  onDocumentToggle,
  onCourseExpand,
  onCourseSelect,
  loading = false,
  searchTerm,
  onSearchChange,
  showNotes,
  onShowNotesChange,
  showMaterials,
  onShowMaterialsChange,
  onCreateDocument,
  showCreateButton = false,
  maxCharacters = 500000, // Default 500K characters to prevent context window issues
  estimateCharacterCount
}: DocumentSelectionTableProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Default character count estimator if not provided
  const defaultEstimateCharCount = (doc: Document): number => {
    if (doc.content) return doc.content.length;
    if (doc.wordCount) return doc.wordCount * 6;
    if (doc.size) return doc.size;
    return 5000;
  };

  const estimateChars = estimateCharacterCount || defaultEstimateCharCount;

  // Calculate total character count of selected documents
  const totalCharacters = selectedDocs.reduce((sum, doc) => sum + estimateChars(doc), 0);

  // Format character count for display
  const formatCharCount = (count: number): string => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${Math.round(count / 1000)}K`;
    return count.toString();
  };

  // Helper function to check if we can select more documents
  const canSelectMore = (doc: Document) => {
    const isAlreadySelected = selectedDocs.some(d => d.id === doc.id);
    // Allow deselection
    if (isAlreadySelected) return true;
    // Check if adding this document would exceed character limit
    const docCharCount = estimateChars(doc);
    return totalCharacters + docCharCount <= maxCharacters;
  };

  // Handle document toggle with limit check
  const handleDocumentToggle = (doc: Document) => {
    if (canSelectMore(doc)) {
      onDocumentToggle(doc);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Get icon for document type
  const getDocumentIcon = (type: Document['type'], size: string = 'w-4 h-4') => {
    switch (type) {
      case 'note':
        return <BookOpen className={`${size} text-green-500`} />;
      case 'material':
        return <FileText className={`${size} text-blue-500`} />;
      case 'lecture_notes':
        return <Mic className={`${size} text-purple-500`} />;
      case 'guided_notes':
        return <FileEdit className={`${size} text-orange-500`} />;
      case 'math_notes':
        return <FileText className={`${size} text-red-500`} />;
      case 'assignment':
        return <ClipboardList className={`${size} text-indigo-500`} />;
      case 'study_guide':
        return <GraduationCap className={`${size} text-emerald-500`} />;
      case 'practice_quiz':
        return <HelpCircle className={`${size} text-amber-500`} />;
      default:
        return <FileText className={`${size} text-[var(--text-secondary)]`} />;
    }
  };

  // Filter documents based on search and type filters
  const getFilteredDocuments = (course: Course) => {
    if (!course.documents) {
      return [];
    }

    let docs: Document[] = [];

    if (showNotes && course.documents.notes) {
      docs = [...docs, ...course.documents.notes];
    }
    if (showMaterials && course.documents.materials) {
      docs = [...docs, ...course.documents.materials];
    }

    if (searchTerm) {
      docs = docs.filter(doc =>
        doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doc.courseName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return docs;
  };

  // Handle course selection in sidebar with animation
  const handleCourseClick = (courseId: string) => {
    // If clicking the same course, deselect it (close the document panel)
    if (selectedCourseId === courseId) {
      setIsTransitioning(true);
      setIsDropdownOpen(false); // Close dropdown on mobile
      setTimeout(() => {
        setSelectedCourseId(null);
        setTimeout(() => setIsTransitioning(false), 50);
      }, 150);
    }
    // If selecting a different course, trigger transition animation
    else {
      setIsTransitioning(true);
      setIsDropdownOpen(false); // Close dropdown on mobile
      setTimeout(() => {
        setSelectedCourseId(courseId);
        onCourseExpand(courseId);
        setTimeout(() => setIsTransitioning(false), 50);
      }, 150);
    }
  };

  // Get selected course
  const selectedCourse = availableCourses.find(c => c.id === selectedCourseId);
  const selectedCourseDocuments = selectedCourse ? getFilteredDocuments(selectedCourse) : [];

  return (
    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--border)] bg-[var(--muted)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-[var(--primary-color)]">
              Select Documents
            </h3>
            <p className="text-xs text-[var(--secondary-color)] mt-0.5">
              {selectedDocs.length} selected • {formatCharCount(totalCharacters)} / {formatCharCount(maxCharacters)} chars
              {totalCharacters >= maxCharacters && (
                <span className="ml-2 text-yellow-600 dark:text-yellow-400">• Limit reached</span>
              )}
            </p>
          </div>
          {showCreateButton && onCreateDocument && (
            <button
              onClick={onCreateDocument}
              className="flex items-center justify-center w-8 h-8 text-white bg-[var(--glide-blue)] rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
              title="Create new document"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
          />
        </div>

        {/* Type Filters - Pill Toggle Buttons */}
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => onShowNotesChange(!showNotes)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
              showNotes
                ? 'bg-[var(--glide-blue)] text-white shadow-sm'
                : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--muted)]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Lecture Notes
            {showNotes && <Check className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onShowMaterialsChange(!showMaterials)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
              showMaterials
                ? 'bg-[var(--glide-blue)] text-white shadow-sm'
                : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--muted)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Materials
            {showMaterials && <Check className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
          <span className="mt-2 text-sm text-[var(--secondary-color)]">Loading documents...</span>
        </div>
      ) : availableCourses.length === 0 ? (
        <div className="text-center py-12 px-4">
          <FileText className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-4" />
          <p className="text-sm text-[var(--secondary-color)]">No documents found</p>
          <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-sm mx-auto">
            Create some notes or assignments first to generate content
          </p>
        </div>
      ) : (
        <div className="relative h-[500px] overflow-hidden">
          {/* Mobile: Custom Dropdown + Document List */}
          <div className="md:hidden h-full flex flex-col">
            {/* Custom Course Dropdown */}
            <div className="p-4 border-b border-[var(--border)] bg-[var(--muted)]">
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] focus:outline-none cursor-pointer transition-all hover:bg-[var(--muted)] hover:border-[var(--border)]"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <BookOpen className="w-5 h-5 text-[var(--glide-blue)] flex-shrink-0" />
                    <div className="text-left flex-1 min-w-0">
                      {selectedCourse ? (
                        <>
                          <p className="text-sm font-medium text-[var(--primary-color)] truncate">
                            {selectedCourse.name}
                          </p>
                          <p className="text-xs text-[var(--secondary-color)] truncate">
                            {selectedCourse.code}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-[var(--text-secondary)]">Select a course...</p>
                      )}
                    </div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown Menu */}
                {isDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-80 overflow-y-auto">
                    {availableCourses.map((course, index) => {
                      const isSelected = selectedCourseId === course.id;
                      return (
                        <button
                          key={course.id}
                          type="button"
                          onClick={() => handleCourseClick(course.id)}
                          className={`w-full text-left px-4 py-3 transition-all cursor-pointer ${
                            index === 0 ? 'rounded-t-xl' : ''
                          } ${
                            index === availableCourses.length - 1 ? 'rounded-b-xl' : ''
                          } ${
                            isSelected
                              ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                              : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {course.name}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                                {course.code}
                              </p>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="w-5 h-5 flex-shrink-0 ml-2 text-blue-600" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Document List */}
            <div className="flex-1 overflow-y-auto bg-[var(--card)]">
              {selectedCourse ? (
                <div className={`h-full transition-all duration-300 ease-out ${
                  isTransitioning ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                }`}>
                  {selectedCourse.isLoading ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
                      <span className="mt-2 text-sm text-[var(--secondary-color)]">Loading documents...</span>
                    </div>
                  ) : selectedCourseDocuments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-4">
                      <FileText className="w-12 h-12 text-[var(--text-tertiary)] mb-3" />
                      <p className="text-sm text-[var(--secondary-color)]">No documents match the current filters</p>
                    </div>
                  ) : (
                    <div className="p-4">
                      {/* Course Header with Select All */}
                      <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--border)]">
                        <div>
                          <h4 className="font-semibold text-[var(--primary-color)]">{selectedCourse.name}</h4>
                          <p className="text-xs text-[var(--secondary-color)] mt-0.5">
                            {selectedCourseDocuments.length} document{selectedCourseDocuments.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <button
                          onClick={() => onCourseSelect(selectedCourse)}
                          className="px-3 py-1.5 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors text-xs font-medium cursor-pointer"
                        >
                          Select All
                        </button>
                      </div>

                      {/* Document List */}
                      <div className="space-y-1">
                        {selectedCourseDocuments.map((doc) => {
                          const isSelected = selectedDocs.some(d => d.id === doc.id);
                          return (
                            <button
                              key={doc.id}
                              onClick={() => handleDocumentToggle(doc)}
                              disabled={!canSelectMore(doc)}
                              className={`w-full text-left px-3 py-3 rounded-lg transition-all ${
                                isSelected
                                  ? 'bg-blue-50 border border-[var(--glide-blue)] cursor-pointer'
                                  : canSelectMore(doc)
                                  ? 'hover:bg-[var(--muted)] border border-transparent cursor-pointer'
                                  : 'opacity-50 cursor-not-allowed border border-transparent'
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex items-start flex-1 min-w-0">
                                  <div className="flex-shrink-0 mt-0.5">
                                    {getDocumentIcon(doc.type, 'w-5 h-5')}
                                  </div>
                                  <div className="ml-3 flex-1 min-w-0">
                                    <p className="text-sm font-medium text-[var(--primary-color)] truncate">
                                      {doc.name}
                                    </p>
                                    <div className="flex items-center space-x-2 mt-1">
                                      {doc.createdDate && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          {new Date(doc.createdDate).toLocaleDateString()}
                                        </span>
                                      )}
                                      {doc.type === 'lecture_notes' && doc.duration && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {Math.round(doc.duration / 60)} min
                                        </span>
                                      )}
                                      {doc.type === 'lecture_notes' && doc.wordCount && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {doc.wordCount} words
                                        </span>
                                      )}
                                      {doc.size && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {(doc.size / 1024).toFixed(1)} KB
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex-shrink-0 ml-3">
                                  {isSelected ? (
                                    <CheckCircle2 className="w-5 h-5 text-[var(--glide-blue)]" />
                                  ) : (
                                    <Circle className="w-5 h-5 text-[var(--text-tertiary)]" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <ChevronDown className="w-12 h-12 text-[var(--text-tertiary)] mb-3" />
                  <p className="text-sm text-[var(--secondary-color)]">Select a course to view documents</p>
                </div>
              )}
            </div>
          </div>

          {/* Desktop: Sidebar + Document List */}
          <div className="hidden md:flex h-full">
            {/* Course List - Transitions from full width to sidebar */}
            <div
              className={`border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--muted)] overflow-y-auto flex-shrink-0 transition-all duration-500 ease-out ${
                selectedCourseId
                  ? 'w-64'
                  : 'w-full'
              }`}
            >
              <div className={selectedCourseId ? 'p-2' : 'p-4'}>
                {availableCourses.map((course, index) => {
                  const isSelected = selectedCourseId === course.id;

                  return (
                    <div key={course.id}>
                      <button
                        onClick={() => handleCourseClick(course.id)}
                        className={`w-full text-left transition-all cursor-pointer ${
                          selectedCourseId
                            ? `px-3 py-2.5 rounded-lg mb-1 ${
                                isSelected
                                  ? 'bg-[var(--muted)]'
                                  : 'hover:bg-[var(--muted)]'
                              }`
                            : 'py-3 hover:bg-[var(--muted)] rounded-lg px-2'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0 pr-2">
                            <p className="text-sm font-medium truncate text-[var(--primary-color)]">
                              {course.name}
                            </p>
                            <p className="text-xs truncate mt-0.5 text-[var(--secondary-color)]">
                              {course.code}
                            </p>
                          </div>

                        </div>
                      </button>
                      {/* Divider line between courses when no course is selected */}
                      {!selectedCourseId && index < availableCourses.length - 1 && (
                        <div className="border-b border-[var(--border)] my-2" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Document List - Slides in from right when course is selected */}
            <div
              className={`flex-1 overflow-y-auto bg-[var(--card)] transition-all duration-500 ease-out ${
                selectedCourseId
                  ? 'translate-x-0 opacity-100'
                  : 'translate-x-full opacity-0 pointer-events-none'
              }`}
            >
              {selectedCourse && (
                <div className={`h-full transition-all duration-300 ease-out ${
                  isTransitioning ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                }`}>
                  {selectedCourse.isLoading ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
                      <span className="mt-2 text-sm text-[var(--secondary-color)]">Loading documents...</span>
                    </div>
                  ) : selectedCourseDocuments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-4">
                      <FileText className="w-12 h-12 text-[var(--text-tertiary)] mb-3" />
                      <p className="text-sm text-[var(--secondary-color)]">No documents match the current filters</p>
                    </div>
                  ) : (
                    <div className="p-4">
                      {/* Course Header with Select All */}
                      <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--border)]">
                        <div>
                          <h4 className="font-semibold text-[var(--primary-color)]">{selectedCourse.name}</h4>
                          <p className="text-xs text-[var(--secondary-color)] mt-0.5">
                            {selectedCourseDocuments.length} document{selectedCourseDocuments.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <button
                          onClick={() => onCourseSelect(selectedCourse)}
                          className="px-3 py-1.5 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors text-xs font-medium cursor-pointer"
                        >
                          Select All
                        </button>
                      </div>

                      {/* Document List */}
                      <div className="space-y-1">
                        {selectedCourseDocuments.map((doc) => {
                          const isSelected = selectedDocs.some(d => d.id === doc.id);
                          return (
                            <button
                              key={doc.id}
                              onClick={() => handleDocumentToggle(doc)}
                              disabled={!canSelectMore(doc)}
                              className={`w-full text-left px-3 py-3 rounded-lg transition-all ${
                                isSelected
                                  ? 'bg-blue-50 border border-[var(--glide-blue)] cursor-pointer'
                                  : canSelectMore(doc)
                                  ? 'hover:bg-[var(--muted)] border border-transparent cursor-pointer'
                                  : 'opacity-50 cursor-not-allowed border border-transparent'
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex items-start flex-1 min-w-0">
                                  <div className="flex-shrink-0 mt-0.5">
                                    {getDocumentIcon(doc.type, 'w-5 h-5')}
                                  </div>
                                  <div className="ml-3 flex-1 min-w-0">
                                    <p className="text-sm font-medium text-[var(--primary-color)] truncate">
                                      {doc.name}
                                    </p>
                                    <div className="flex items-center space-x-2 mt-1">
                                      {doc.createdDate && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          {new Date(doc.createdDate).toLocaleDateString()}
                                        </span>
                                      )}
                                      {doc.type === 'lecture_notes' && doc.duration && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {Math.round(doc.duration / 60)} min
                                        </span>
                                      )}
                                      {doc.type === 'lecture_notes' && doc.wordCount && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {doc.wordCount} words
                                        </span>
                                      )}
                                      {doc.size && (
                                        <span className="text-xs text-[var(--secondary-color)]">
                                          • {(doc.size / 1024).toFixed(1)} KB
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex-shrink-0 ml-3">
                                  {isSelected ? (
                                    <CheckCircle2 className="w-5 h-5 text-[var(--glide-blue)]" />
                                  ) : (
                                    <Circle className="w-5 h-5 text-[var(--text-tertiary)]" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
