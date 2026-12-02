'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getCourseNotes } from '../../../services/api';
import {
  FileText,
  ExternalLink,
  Calendar,
  BookOpen,
  Loader2,
  AlertCircle,
  Search
} from 'lucide-react';

interface OCRDocument {
  documentId: string;
  title: string;
  documentUrl: string;
  type: string;
  courseId: string;
  originalFileName?: string;
  confidence?: number;
  wordCount?: number;
  characterCount?: number;
  createdAt: string;
  courseName?: string;
}

export default function OCRHistoryPage() {
  const { user } = useTypedAuth();
  const [ocrDocuments, setOcrDocuments] = useState<OCRDocument[]>([]);
  const [filteredDocuments, setFilteredDocuments] = useState<OCRDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (user) {
      loadOCRDocuments();
    }
  }, [user]);

  useEffect(() => {
    filterDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocrDocuments, searchTerm, selectedCourse]);

  const loadOCRDocuments = async () => {
    try {
      setLoading(true);
      setError('');

      // Get all course notes and filter for OCR documents
      const response = await getCourseNotes(0);
      
      if ((response as any)?.success) {
        const allOCRDocs: OCRDocument[] = [];
        
        // Extract OCR documents from all courses
        if ((response as any)?.notesByCourse) {
          Object.values((response as any).notesByCourse).forEach((courseData: any) => {
            const course = courseData.course;
            const notes = courseData.notes || [];
            
            // Filter for OCR notes
            const ocrNotes = notes.filter((note: any) => note.type === 'ocr_notes');
            
            ocrNotes.forEach((note: any) => {
              allOCRDocs.push({
                ...note,
                courseName: course.name
              });
            });
          });
        }

        // Sort by creation date (newest first)
        allOCRDocs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        
        setOcrDocuments(allOCRDocs);
      }
    } catch (error) {
      console.error('Error loading OCR documents:', error);
      setError('Failed to load OCR documents. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const filterDocuments = () => {
    let filtered = [...ocrDocuments];

    // Filter by search term
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(doc => 
        doc.title.toLowerCase().includes(term) ||
        doc.originalFileName?.toLowerCase().includes(term) ||
        doc.courseName?.toLowerCase().includes(term)
      );
    }

    // Filter by course
    if (selectedCourse !== 'all') {
      filtered = filtered.filter(doc => doc.courseId === selectedCourse);
    }

    setFilteredDocuments(filtered);
  };

  const openDocument = (documentUrl: string) => {
    window.open(documentUrl, '_blank');
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getUniqueCoursesFromDocuments = () => {
    const courseMap = new Map();
    ocrDocuments.forEach(doc => {
      if (!courseMap.has(doc.courseId)) {
        courseMap.set(doc.courseId, {
          id: doc.courseId,
          name: doc.courseName || `Course ${doc.courseId}`
        });
      }
    });
    return Array.from(courseMap.values());
  };

  return (
    <div className="min-h-screen bg-[var(--muted)]">
      <Header />
      <Breadcrumb />
      <div className="max-w-6xl mx-auto px-4 py-8">
        
        <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">Scanned Notes History</h1>
              <p className="text-[var(--text-secondary)]">View and manage your previously scanned documents</p>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {/* Search and Filter Controls */}
          <div className="mb-6 flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-4 h-4" />
              <input
                type="text"
                placeholder="Search scanned documents..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="sm:w-64">
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="w-full p-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Courses</option>
                {getUniqueCoursesFromDocuments().map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="text-center py-12">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
              <p className="text-[var(--text-secondary)]">Loading OCR documents...</p>
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredDocuments.length === 0 && (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-[var(--text-tertiary)] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                {ocrDocuments.length === 0 ? 'No OCR Documents Yet' : 'No Documents Found'}
              </h3>
              <p className="text-[var(--text-secondary)] mb-6">
                {ocrDocuments.length === 0 
                  ? 'Start by scanning some documents with the OCR Scanner'
                  : 'Try adjusting your search or filter criteria'
                }
              </p>
              {ocrDocuments.length === 0 && (
                <a
                  href="/study-center/ocr-scanner"
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  <FileText className="w-4 h-4" />
                  Go to OCR Scanner
                </a>
              )}
            </div>
          )}

          {/* Documents List */}
          {!loading && filteredDocuments.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-[var(--text-secondary)]">
                  Showing {filteredDocuments.length} of {ocrDocuments.length} documents
                </p>
              </div>

              <div className="grid gap-4">
                {filteredDocuments.map((doc) => (
                  <div
                    key={doc.documentId}
                    className="border border-[var(--border)] rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText className="w-4 h-4 text-blue-600" />
                          <h3 className="font-medium text-[var(--text-primary)]">{doc.title}</h3>
                        </div>
                        
                        <div className="space-y-1 text-sm text-[var(--text-secondary)]">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-3 h-3" />
                            <span>{doc.courseName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3 h-3" />
                            <span>{formatDate(doc.createdAt)}</span>
                          </div>
                          {doc.originalFileName && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-[var(--muted)] px-2 py-1 rounded">
                                Original: {doc.originalFileName}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Document Stats */}
                        <div className="flex items-center gap-4 mt-3 text-xs text-[var(--text-secondary)]">
                          {doc.confidence && (
                            <span>Confidence: {doc.confidence.toFixed(1)}%</span>
                          )}
                          {doc.wordCount && (
                            <span>{doc.wordCount} words</span>
                          )}
                          {doc.characterCount && (
                            <span>{doc.characterCount} characters</span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => openDocument(doc.documentUrl)}
                        className="ml-4 flex items-center gap-2 bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700 text-sm"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Open
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
