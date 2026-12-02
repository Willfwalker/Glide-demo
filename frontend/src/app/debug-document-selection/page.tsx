'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { DocumentSelectionTable } from '@/components/shared/DocumentSelectionTable';
import { getAvailableCoursesForStudyGuides, getCourseDocumentsForStudyGuides, generateStudyGuide } from '@/services/api';
import { Loader2, Bug, CheckCircle, XCircle } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  type: string;
  courseId: string;
  courseName: string;
  createdDate?: string;
  size?: number;
  contentType?: string;
  url?: string;
  filename?: string;
  mimeClass?: string;
  folderId?: string;
  locked?: boolean;
  hidden?: boolean;
  thumbnailUrl?: string;
}

interface Course {
  id: string;
  name: string;
  code?: string;
  term?: string;
  isCurrent?: boolean;
  totalDocuments?: number;
  documents: {
    notes: Document[];
    materials: Document[];
  };
  isExpanded?: boolean;
  isLoading?: boolean;
}

interface Semester {
  name: string;
  isCurrent: boolean;
  courseCount: number;
  courses: Course[];
}

interface AuthContextType {
  user: {
    uid: string;
    email: string;
  } | null;
}

interface DebugResultsType {
  selectedDocuments: Document[];
  documentIds: string[];
  apiResponse?: { success: boolean };
  error?: string;
  timestamp: string;
}

interface SemestersResponse {
  success: boolean;
  semesters?: Semester[];
}

interface DocumentsResponse {
  success: boolean;
  documents?: {
    notes: Document[];
    materials: Document[];
  };
  totalDocuments?: number;
}

export default function DebugDocumentSelection() {
  const { user } = useAuth() as AuthContextType;
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNotes, setShowNotes] = useState(true);
  const [showMaterials, setShowMaterials] = useState(true);
  const [debugResults, setDebugResults] = useState<DebugResultsType | null>(null);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (user) {
      loadAvailableCourses();
    }
  }, [user]);

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      const response = await getAvailableCoursesForStudyGuides() as SemestersResponse;

      if (response.success && response.semesters) {
        // Auto-select current semester
        const currentSemester = response.semesters.find((s: Semester) => s.isCurrent);
        if (currentSemester) {
          setAvailableCourses(currentSemester.courses.map((course: Course) => ({
            ...course,
            isExpanded: false,
            isLoading: false
          })));
        }
      }
    } catch (error) {
      console.error('Error loading available courses:', error);
    } finally {
      setLoadingDocs(false);
    }
  };


  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course) return;

    if (course.isExpanded) {
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isExpanded: false } : c
      ));
    } else {
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: true } : c
      ));

      try {
        const response = await getCourseDocumentsForStudyGuides(courseId) as DocumentsResponse;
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
        }
      } catch (error) {
        console.error('Error loading course documents:', error);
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

  const handleCourseSelect = (course: Course) => {
    if (!course.documents) return;
    const allDocs = [
      ...course.documents.notes,
      ...course.documents.materials
    ];
    setSelectedDocs(allDocs);
  };

  const testDocumentFlow = async () => {
    if (selectedDocs.length === 0) {
      alert('Please select at least one document first');
      return;
    }

    try {
      setTestStatus('testing');
      setLoading(true);

      const documentIds = selectedDocs.map(doc => doc.id);
      

      // Test with a simple study guide generation
      const response = await generateStudyGuide(documentIds, {
        studyGuideType: 'comprehensive',
        customPrompt: null
      });


      setDebugResults({
        selectedDocuments: selectedDocs,
        documentIds: documentIds,
        apiResponse: response,
        timestamp: new Date().toISOString()
      });

      setTestStatus((response as { success: boolean }).success ? 'success' : 'error');
    } catch (error) {
      console.error('🔍 [Debug] Test failed:', error);
      setDebugResults({
        selectedDocuments: selectedDocs,
        documentIds: selectedDocs.map(doc => doc.id),
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
      setTestStatus('error');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <div>Please log in to access this debug page.</div>;
  }

  return (
    <div className="min-h-screen bg-[var(--muted)]">
      <Header />
      
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <Bug className="w-6 h-6 text-orange-500 mr-2" />
            <h1 className="text-2xl font-bold text-[var(--primary-color)]">
              Document Selection Debug Tool
            </h1>
          </div>
          <p className="text-[var(--secondary-color)]">
            This tool helps debug the document selection and AI tool integration flow.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Document Selection */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
            <h2 className="text-lg font-semibold mb-4">Document Selection</h2>
            
            <DocumentSelectionTable
              availableCourses={availableCourses}
              selectedDocs={selectedDocs}
              onDocumentToggle={handleDocumentToggle}
              onCourseExpand={handleCourseExpand}
              onCourseSelect={handleCourseSelect}
              loading={loadingDocs}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              showNotes={showNotes}
              onShowNotesChange={setShowNotes}
              showMaterials={showMaterials}
              onShowMaterialsChange={setShowMaterials}
            />

            <div className="mt-6">
              <button
                onClick={testDocumentFlow}
                disabled={selectedDocs.length === 0 || loading}
                className="flex items-center px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Bug className="w-4 h-4 mr-2" />
                )}
                Test Document Flow ({selectedDocs.length} docs)
              </button>
            </div>
          </div>

          {/* Debug Results */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
            <div className="flex items-center mb-4">
              <h2 className="text-lg font-semibold">Debug Results</h2>
              {testStatus === 'success' && <CheckCircle className="w-5 h-5 text-green-500 ml-2" />}
              {testStatus === 'error' && <XCircle className="w-5 h-5 text-red-500 ml-2" />}
            </div>

            {debugResults ? (
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-sm text-[var(--text-primary)] mb-2">Selected Documents:</h3>
                  <pre className="bg-[var(--muted)] p-3 rounded text-xs overflow-auto max-h-32">
                    {JSON.stringify(debugResults.selectedDocuments, null, 2)}
                  </pre>
                </div>

                <div>
                  <h3 className="font-medium text-sm text-[var(--text-primary)] mb-2">Document IDs Sent:</h3>
                  <pre className="bg-[var(--muted)] p-3 rounded text-xs">
                    {JSON.stringify(debugResults.documentIds, null, 2)}
                  </pre>
                </div>

                {debugResults.apiResponse && (
                  <div>
                    <h3 className="font-medium text-sm text-[var(--text-primary)] mb-2">API Response:</h3>
                    <pre className="bg-[var(--muted)] p-3 rounded text-xs overflow-auto max-h-40">
                      {JSON.stringify(debugResults.apiResponse, null, 2)}
                    </pre>
                  </div>
                )}

                {debugResults.error && (
                  <div>
                    <h3 className="font-medium text-sm text-red-700 mb-2">Error:</h3>
                    <pre className="bg-red-100 p-3 rounded text-xs">
                      {debugResults.error}
                    </pre>
                  </div>
                )}

                <div className="text-xs text-[var(--text-secondary)]">
                  Test run at: {new Date(debugResults.timestamp).toLocaleString()}
                </div>
              </div>
            ) : (
              <div className="text-[var(--text-secondary)] text-center py-8">
                Select documents and click &quot;Test Document Flow&quot; to see debug results
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
