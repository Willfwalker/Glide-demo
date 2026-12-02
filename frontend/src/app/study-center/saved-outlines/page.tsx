'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getSavedOutlines } from '@/services/api';
import {
  FileText,
  Plus,
  Search,
  Filter,
  ExternalLink,
  BookOpen,
  Loader2
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Outline {
  id: string;
  title: string;
  courseId: string;
  courseName: string;
  createdAt: string;
  documentUrl?: string;
  preview?: {
    introduction?: string;
    thesis?: string;
    pointsCount?: number;
  };
}

interface OutlinesByClass {
  [classId: string]: {
    courseId: string;
    courseName: string;
    outlines: Outline[];
  };
}

export default function SavedOutlines() {
  const { user } = useTypedAuth();
  const router = useRouter();
  const [outlinesByClass, setOutlinesByClass] = useState<OutlinesByClass>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');

  useEffect(() => {
    if (user) {
      loadSavedOutlines();
    }
  }, [user]);

  const loadSavedOutlines = async () => {
    try {
      setLoading(true);
      const response = await getSavedOutlines();
      if ((response as any)?.success) {
        setOutlinesByClass((response as any)?.outlinesByClass || {});
      }
    } catch (error) {
      console.error('Error loading saved outlines:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    router.push('/study-center/outline-builder');
  };

  // Removed unused function

  const openOutline = (outline: Outline) => {
    if (outline.documentUrl) {
      window.open(outline.documentUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return 'Unknown date';
    }
  };

  // Filter outlines based on search and class selection
  const filteredOutlines = Object.entries(outlinesByClass).reduce((acc, [classId, classData]) => {
    if (selectedClass !== 'all' && classId !== selectedClass) {
      return acc;
    }

    const filteredClassOutlines = classData.outlines.filter(outline =>
      outline.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      classData.courseName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (filteredClassOutlines.length > 0) {
      acc[classId] = {
        ...classData,
        outlines: filteredClassOutlines
      };
    }

    return acc;
  }, {} as OutlinesByClass);

  const totalOutlines = Object.values(outlinesByClass).reduce(
    (total, classData) => total + classData.outlines.length,
    0
  );

  const filteredTotal = Object.values(filteredOutlines).reduce(
    (total, classData) => total + classData.outlines.length,
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Saved Outlines" />
        <div className="p-8">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
              <span className="ml-3 text-[var(--secondary-color)]">Loading your saved outlines...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Outlines" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-6xl mx-auto">

          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-normal text-[var(--primary-color)] mb-2">
                Saved Outlines
              </h1>
              <p className="text-[var(--secondary-color)]">
                {totalOutlines > 0 
                  ? `${totalOutlines} outline${totalOutlines !== 1 ? 's' : ''} saved across your courses`
                  : 'No outlines saved yet'
                }
              </p>
            </div>
            <button
              onClick={handleCreateNew}
              className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create New Outline
            </button>
          </div>

          {/* Search and Filter Controls */}
          {totalOutlines > 0 && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
              <div className="flex flex-col md:flex-row gap-4">
                {/* Search */}
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
                    <input
                      type="text"
                      placeholder="Search outlines..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Class Filter */}
                <div className="md:w-64">
                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)]"
                    >
                      <option value="all">All Classes</option>
                      {Object.entries(outlinesByClass).map(([classId, classData]) => (
                        <option key={classId} value={classId}>
                          {classData.courseName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Results Summary */}
              {(searchTerm || selectedClass !== 'all') && (
                <div className="mt-4 text-sm text-[var(--secondary-color)]">
                  Showing {filteredTotal} of {totalOutlines} outline{totalOutlines !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          )}

          {/* Outlines Content */}
          {totalOutlines === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-[var(--text-tertiary)] mx-auto mb-4" />
              <h3 className="text-xl font-medium text-[var(--primary-color)] mb-2">
                No outlines created yet
              </h3>
              <p className="text-[var(--secondary-color)] mb-6 max-w-md mx-auto">
                Create your first outline to organize your thoughts and structure your essays and research papers.
              </p>
              <button
                onClick={handleCreateNew}
                className="flex items-center mx-auto px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Plus className="w-5 h-5 mr-2" />
                Create Your First Outline
              </button>
            </div>
          ) : Object.keys(filteredOutlines).length === 0 ? (
            <div className="text-center py-12">
              <Search className="w-16 h-16 text-[var(--text-tertiary)] mx-auto mb-4" />
              <h3 className="text-xl font-medium text-[var(--primary-color)] mb-2">
                No outlines found
              </h3>
              <p className="text-[var(--secondary-color)]">
                Try adjusting your search terms or filters.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(filteredOutlines).map(([classId, classData]) => (
                <div key={classId} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                  <div className="p-6 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                      {classData.courseName}
                    </h2>
                    <p className="text-[var(--secondary-color)]">
                      {classData.outlines.length} outline{classData.outlines.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {classData.outlines.map((outline) => (
                        <div
                          key={outline.id}
                          className="border border-[var(--border)] rounded-lg p-4 hover:border-[var(--glide-blue)] transition-colors cursor-pointer"
                          onClick={() => openOutline(outline)}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="font-medium text-[var(--primary-color)] mb-1 line-clamp-2">
                                {outline.title}
                              </h3>
                              <p className="text-sm text-[var(--text-secondary)]">
                                {formatDate(outline.createdAt)}
                              </p>
                            </div>
                            {outline.documentUrl && (
                              <ExternalLink className="w-4 h-4 text-[var(--text-secondary)] flex-shrink-0 ml-2" />
                            )}
                          </div>

                          {/* Preview */}
                          {outline.preview && (
                            <div className="text-xs text-[var(--text-secondary)] space-y-1">
                              {outline.preview.thesis && (
                                <p className="line-clamp-2">
                                  <span className="font-medium">Thesis:</span> {outline.preview.thesis}
                                </p>
                              )}
                              {outline.preview.pointsCount && (
                                <p>
                                  <span className="font-medium">Points:</span> {outline.preview.pointsCount}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-xs text-[var(--glide-blue)] font-medium">
                              Click to open
                            </span>
                            <div className="flex items-center space-x-1">
                              <BookOpen className="w-3 h-3 text-[var(--text-secondary)]" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
