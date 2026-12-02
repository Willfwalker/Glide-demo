'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Upload, Settings } from 'lucide-react';
import { Header } from '../../../components/Header';
import { AutoSaveIndicator } from '../../../components/AutoSaveIndicator';
import { LatexDocumentList } from '../../../components/latex/LatexDocumentList';
import { LatexEditor } from '../../../components/latex/LatexEditor';
import { LatexPreview } from '../../../components/latex/LatexPreview';
import { LatexSymbolToolbar } from '../../../components/latex/LatexSymbolToolbar';
import { LatexFileUpload } from '../../../components/latex/LatexFileUpload';
import { DocumentMetadataModal } from '../../../components/latex/DocumentMetadataModal';
import { LatexAICommandPalette } from '../../../components/latex/LatexAICommandPalette';
import { useTypedAuth } from '../../../hooks/useTypedAuth';
import { useLatexDocuments } from '../../../hooks/useLatexDocuments';
import { useLatexAutoSave } from '../../../hooks/useLatexAutoSave';
import { useLatexAI } from '../../../hooks/useLatexAI';
import { LatexEditorRef } from '../../../components/latex/LatexEditor';
import type { LatexAIAction } from '../../../types/latexAI';
import {
  createLatexDocument,
  deleteLatexDocument,
  duplicateLatexDocument,
  updateLatexDocument,
} from '../../../services/latexDocumentService';
import { getCurrentCoursesData, compileLatexToPDF } from '../../../services/api';

interface Course {
  id: number;
  name: string;
  course_code: string;
}

export default function MathNotesPage() {
  const router = useRouter();
  const { user } = useTypedAuth();
  const editorRef = useRef<LatexEditorRef>(null);

  // State
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [showAICommandPalette, setShowAICommandPalette] = useState(false);

  // Sidebar state
  const [sidebarWidth, setSidebarWidth] = useState(384); // Default to lg:w-96 (384px)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef({ x: 0, width: 0 });

  // Fetch documents and auto-save
  const { documents, loading: docsLoading } = useLatexDocuments(user?.uid || '');
  const { isSaving, lastSaved } = useLatexAutoSave(user?.uid || '', selectedDocId, content);

  // AI features
  const {
    isLoading: isAILoading,
    error: aiError,
    performOperation: performAIOperation,
    clearError: clearAIError
  } = useLatexAI();

  const selectedDoc = documents.find(d => d.id === selectedDocId);

  // Fetch courses
  useEffect(() => {
    const fetchCourses = async () => {
      if (!user?.uid) return;

      try {
        const coursesData = await getCurrentCoursesData();
        const coursesArray = Array.isArray((coursesData as any).courses)
          ? (coursesData as any).courses
          : Array.isArray(coursesData) ? coursesData : [];

        // Filter current semester
        const currentDate = new Date();
        const currentYear = currentDate.getFullYear();
        const currentMonth = currentDate.getMonth() + 1;
        const currentSemester = currentMonth >= 8 || currentMonth <= 1 ? 'Fall'
          : currentMonth >= 2 && currentMonth <= 5 ? 'Spring' : 'Summer';

        const validCourses = coursesArray.filter((course: any) => {
          const isValid = course?.id && course?.name;
          if (isValid && course.term) {
            const courseYear = parseInt(course.term.match(/\d{4}/)?.[0] || '0');
            const courseSemester = course.term.includes('Fall') ? 'Fall'
              : course.term.includes('Spring') ? 'Spring' : 'Summer';
            return courseYear === currentYear && courseSemester === currentSemester;
          }
          return isValid;
        });

        setCourses(validCourses);
      } catch (error) {
        console.error('Error fetching courses:', error);
      }
    };

    fetchCourses();
  }, [user]);

  // Load document content when selected
  useEffect(() => {
    if (selectedDoc) {
      setContent(selectedDoc.content);
    }
  }, [selectedDoc?.id]);

  // Handlers
  const handleCreateDocument = async () => {
    if (!user?.uid) return;

    const title = prompt('Enter document title:');
    if (!title) return;

    try {
      const newDoc = await createLatexDocument(user.uid, {
        title,
        content: '',
      });
      setSelectedDocId(newDoc.id);
    } catch (error) {
      console.error('Error creating document:', error);
      alert('Failed to create document');
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!user?.uid) return;

    try {
      await deleteLatexDocument(user.uid, docId);
      if (selectedDocId === docId) {
        setSelectedDocId(documents[0]?.id || null);
      }
    } catch (error) {
      console.error('Error deleting document:', error);
      alert('Failed to delete document');
    }
  };

  const handleDuplicateDocument = async (docId: string) => {
    if (!user?.uid) return;

    try {
      const newDoc = await duplicateLatexDocument(user.uid, docId);
      setSelectedDocId(newDoc.id);
    } catch (error) {
      console.error('Error duplicating document:', error);
      alert('Failed to duplicate document');
    }
  };

  const handleSaveMetadata = async (updates: any) => {
    if (!user?.uid || !selectedDocId) return;
    await updateLatexDocument(user.uid, selectedDocId, updates);
  };

  const handleInsertSymbol = (symbol: string) => {
    if (editorRef.current) {
      editorRef.current.insertTextAtCursor(symbol);
    }
  };

  const handleFileUpload = (fileUrl: string, fileName: string) => {
    const latexCommand = `\\includegraphics[width=0.8\\textwidth]{${fileUrl}}`;
    handleInsertSymbol(`\n${latexCommand}\n`);
    setShowFileUpload(false);
  };

  const handleOpenAICommandPalette = () => {
    setShowAICommandPalette(true);
    clearAIError();
  };

  const handleCloseAICommandPalette = () => {
    setShowAICommandPalette(false);
    clearAIError();
  };

  const handleExecuteAI = async (action: LatexAIAction, prompt?: string) => {
    if (!editorRef.current || !selectedDoc) return;

    // Get selected text or use prompt
    const selectedText = editorRef.current.getSelectedText();
    const textToProcess = selectedText || prompt || '';

    if (!textToProcess.trim()) {
      alert('Please select text or enter a prompt');
      return;
    }

    // Build context with full document content
    const context = {
      documentTitle: selectedDoc.title,
      courseId: selectedDoc.courseId,
      documentContent: content, // Full document for context
    };

    // Execute AI operation
    const result = await performAIOperation(action, textToProcess, context);

    // Apply edit if successful
    if (result) {
      editorRef.current.applyEdit(result);
      setShowAICommandPalette(false);

      // Show success message
    }
  };

  // Load sidebar width from localStorage
  useEffect(() => {
    const savedWidth = localStorage.getItem('latexSidebarWidth');
    const savedCollapsed = localStorage.getItem('latexSidebarCollapsed');
    if (savedWidth) {
      setSidebarWidth(parseInt(savedWidth));
    }
    if (savedCollapsed) {
      setIsSidebarCollapsed(savedCollapsed === 'true');
    }
  }, []);

  // Handle sidebar resize
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    resizeStartRef.current = {
      x: e.clientX,
      width: sidebarWidth
    };
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const delta = e.clientX - resizeStartRef.current.x;
      const newWidth = resizeStartRef.current.width + delta;

      // Constrain between 256px (w-64) and 512px (w-128)
      const constrainedWidth = Math.min(Math.max(newWidth, 256), 512);
      setSidebarWidth(constrainedWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      // Save to localStorage only when done resizing
      localStorage.setItem('latexSidebarWidth', sidebarWidth.toString());
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, sidebarWidth]);

  // Toggle sidebar collapse
  const toggleSidebar = () => {
    const newCollapsed = !isSidebarCollapsed;
    setIsSidebarCollapsed(newCollapsed);
    localStorage.setItem('latexSidebarCollapsed', newCollapsed.toString());
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+P to toggle tabs
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        setActiveTab(prev => prev === 'editor' ? 'preview' : 'editor');
      }

      // Ctrl+B to toggle sidebar (when not in editor)
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarCollapsed]);

  return (
    <div className="h-screen bg-[var(--background)] flex flex-col overflow-hidden">
      <Header title="Math Notes" />

      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Sidebar: Documents */}
        {!isSidebarCollapsed ? (
          <div
            className="hidden md:flex flex-col border-r border-[var(--border)] relative"
            style={{ width: `${sidebarWidth}px` }}
          >
            <LatexDocumentList
              documents={documents}
              selectedDocId={selectedDocId}
              onSelectDocument={setSelectedDocId}
              onCreateDocument={handleCreateDocument}
              onDeleteDocument={handleDeleteDocument}
              onDuplicateDocument={handleDuplicateDocument}
            />

            {/* Resize Handle - Double click to collapse */}
            <div
              className="absolute top-0 right-0 w-0.5 h-full cursor-col-resize hover:bg-[var(--glide-blue)] transition-colors group"
              onMouseDown={handleMouseDown}
              onDoubleClick={toggleSidebar}
              title="Drag to resize, double-click to collapse"
            />
          </div>
        ) : (
          <button
            onClick={toggleSidebar}
            className="hidden md:flex items-center justify-center w-10 border-r border-[var(--border)] hover:bg-[var(--muted)] transition-colors group"
            title="Show sidebar (Ctrl+\)"
          >
            <svg
              className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden min-h-0">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.back()}
                className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-1.5 py-1 hover:bg-[var(--muted)] rounded-md"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="text-[13px]">Back</span>
              </button>
              {selectedDoc && (
                <>
                  <span className="text-[var(--text-tertiary)] text-[13px]">/</span>
                  <h2 className="text-[13px] font-medium text-[var(--text-primary)]">
                    {selectedDoc.title}
                  </h2>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {selectedDoc && (
                <>
                  <button
                    onClick={() => setShowFileUpload(!showFileUpload)}
                    className="p-1.5 hover:bg-[var(--muted)] rounded-md transition-colors"
                    title="Upload Image"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  </button>
                  <button
                    onClick={() => setShowMetadataModal(true)}
                    className="p-1.5 hover:bg-[var(--muted)] rounded-md transition-colors"
                    title="Settings"
                  >
                    <Settings className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Tabs */}
          {selectedDoc && (
            <div className="flex items-center px-3 border-b border-[var(--border)]">
              <button
                onClick={() => setActiveTab('editor')}
                className={`px-3 py-2 text-[13px] border-b-2 transition-colors -mb-px ${
                  activeTab === 'editor'
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Editor
              </button>
              <button
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-2 text-[13px] border-b-2 transition-colors -mb-px ${
                  activeTab === 'preview'
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Preview
              </button>
              <div className="ml-auto text-[11px] text-[var(--text-tertiary)]">
                <kbd className="px-1 py-0.5 text-[10px] bg-[var(--muted)] rounded">⌘⇧P</kbd> toggle
              </div>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 overflow-hidden relative min-h-0">
            {!selectedDoc ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <p className="text-[13px] text-[var(--text-tertiary)] mb-3">No document selected</p>
                  <button
                    onClick={handleCreateDocument}
                    className="px-3 py-1.5 text-[13px] bg-[var(--glide-blue)] text-white rounded-md hover:opacity-90 transition-opacity"
                  >
                    Create Document
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'editor' ? (
                  <LatexEditor
                    ref={editorRef}
                    value={content}
                    onChange={setContent}
                    autoSave={true}
                    onOpenAICommandPalette={handleOpenAICommandPalette}
                  />
                ) : (
                  <LatexPreview latex={content} />
                )}

                {/* AI Command Palette - positioned relative to editor */}
                {activeTab === 'editor' && (
                  <LatexAICommandPalette
                    isOpen={showAICommandPalette}
                    onClose={handleCloseAICommandPalette}
                    onExecute={handleExecuteAI}
                    selectedText={editorRef.current?.getSelectedText()}
                    isLoading={isAILoading}
                    error={aiError}
                  />
                )}
              </>
            )}
          </div>

          {/* Symbol Toolbar (only in editor mode) */}
          {selectedDoc && activeTab === 'editor' && (
            <LatexSymbolToolbar onInsertSymbol={handleInsertSymbol} compact={false} />
          )}

          {/* File Upload Panel */}
          {showFileUpload && selectedDoc && (
            <LatexFileUpload onUpload={handleFileUpload} documentId={selectedDoc.id} />
          )}
        </div>
      </div>

      {/* Metadata Modal */}
      {selectedDoc && (
        <DocumentMetadataModal
          isOpen={showMetadataModal}
          onClose={() => setShowMetadataModal(false)}
          document={selectedDoc}
          courses={courses}
          onSave={handleSaveMetadata}
        />
      )}

      {/* Auto-save Indicator */}
      <AutoSaveIndicator isActive={isSaving} lastSaved={lastSaved} />
    </div>
  );
}
