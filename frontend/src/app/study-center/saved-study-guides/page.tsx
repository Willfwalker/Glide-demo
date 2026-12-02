'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { MarkdownContent } from '@/components/MarkdownContent';
import { getSavedStudyGuides } from '@/services/api';
import {
  BookOpen,
  FileText,
  Calendar,
  Search,
  Eye,
  Download,
  Loader2,
  Plus,
  Filter
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface StudyGuide {
  id: string;
  title: string;
  summary: string;
  type: string;
  courseId: string;
  courseName: string;
  documentIds: string[];
  createdAt: string;
  sections: any[];
  keyTerms: any[];
  studyTips: string[];
  practiceQuestions: any[];
}

interface StudyGuidesByClass {
  [classId: string]: {
    courseId: string;
    courseName: string;
    studyGuides: StudyGuide[];
  };
}

export default function SavedStudyGuides() {
  const { user } = useTypedAuth();
  const router = useRouter();
  const [studyGuidesByClass, setStudyGuidesByClass] = useState<StudyGuidesByClass>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStudyGuide, setSelectedStudyGuide] = useState<StudyGuide | null>(null);

  useEffect(() => {
    if (user) {
      loadSavedStudyGuides();
    }
  }, [user]);

  const loadSavedStudyGuides = async () => {
    try {
      setLoading(true);
      const response = await getSavedStudyGuides();
      if ((response as any)?.success) {
        setStudyGuidesByClass((response as any)?.studyGuidesByClass || {});
      }
    } catch (error) {
      console.error('Error loading saved study guides:', error);
      setStudyGuidesByClass({});
    } finally {
      setLoading(false);
    }
  };

  const handleViewStudyGuide = (studyGuide: StudyGuide) => {
    setSelectedStudyGuide(studyGuide);
  };

  const handleCreateNew = () => {
    router.push('/study-center/study-guide-maker');
  };

  // Filter study guides based on search and type
  const getFilteredStudyGuides = () => {
    const allStudyGuides: StudyGuide[] = [];
    
    Object.values(studyGuidesByClass).forEach(classData => {
      allStudyGuides.push(...classData.studyGuides);
    });

    let filtered = allStudyGuides;

    if (searchTerm) {
      filtered = filtered.filter(guide =>
        guide.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guide.courseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guide.summary.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedType !== 'all') {
      filtered = filtered.filter(guide => guide.type === selectedType);
    }

    // Group back by class
    const groupedFiltered: StudyGuidesByClass = {};
    filtered.forEach(guide => {
      if (!groupedFiltered[guide.courseId]) {
        groupedFiltered[guide.courseId] = {
          courseId: guide.courseId,
          courseName: guide.courseName,
          studyGuides: []
        };
      }
      groupedFiltered[guide.courseId].studyGuides.push(guide);
    });

    return groupedFiltered;
  };

  const filteredStudyGuides = getFilteredStudyGuides();
  const totalCount = Object.values(studyGuidesByClass).reduce(
    (total, classData) => total + classData.studyGuides.length,
    0
  );

  const studyGuideTypes = ['comprehensive', 'exam-prep', 'concept-map', 'quick-reference', 'custom'];

  if (selectedStudyGuide) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title={selectedStudyGuide.title} />
        <div className="p-8">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <button
                onClick={() => setSelectedStudyGuide(null)}
                className="flex items-center text-[var(--glide-blue)] hover:text-blue-600 transition-colors"
              >
                <Eye className="w-4 h-4 mr-2" />
                Back to Study Guides
              </button>
              <div className="flex space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Print
                </button>
              </div>
            </div>

            {/* Study Guide Content */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
              <div className="mb-6">
                <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-2">
                  {selectedStudyGuide.title}
                </h1>
                <p className="text-[var(--secondary-color)] mb-4">
                  {selectedStudyGuide.summary}
                </p>
                <div className="flex items-center space-x-4 text-sm text-[var(--secondary-color)]">
                  <span className="flex items-center">
                    <BookOpen className="w-4 h-4 mr-1" />
                    {selectedStudyGuide.courseName}
                  </span>
                  <span className="flex items-center">
                    <FileText className="w-4 h-4 mr-1" />
                    {selectedStudyGuide.documentIds.length} documents
                  </span>
                  <span className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    {new Date(selectedStudyGuide.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Sections */}
              {selectedStudyGuide.sections.map((section, index) => (
                <div key={index} className="mb-8">
                  <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">
                    {section.title}
                  </h2>
                  <MarkdownContent
                    content={section.content}
                    className="mb-4"
                  />
                  {section.subsections && section.subsections.length > 0 && (
                    <div className="ml-4 space-y-4">
                      {section.subsections.map((subsection: any, subIndex: number) => (
                        <div key={subIndex} className="border-l-2 border-[var(--border)] pl-4">
                          <h3 className="font-medium text-[var(--primary-color)] mb-2">
                            {subsection.title}
                          </h3>
                          <MarkdownContent
                            content={subsection.content}
                            className=""
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Key Terms */}
              {selectedStudyGuide.keyTerms.length > 0 && (
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">
                    Key Terms
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedStudyGuide.keyTerms.map((term, index) => (
                      <div key={index} className="border border-[var(--border)] rounded-lg p-4">
                        <h3 className="font-medium text-[var(--primary-color)] mb-2">
                          {term.term}
                        </h3>
                        <p className="text-sm text-[var(--secondary-color)]">
                          {term.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Practice Questions */}
              {selectedStudyGuide.practiceQuestions.length > 0 && (
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">
                    Practice Questions
                  </h2>
                  <div className="space-y-4">
                    {selectedStudyGuide.practiceQuestions.map((question, index) => (
                      <div key={index} className="border border-[var(--border)] rounded-lg p-4">
                        <h3 className="font-medium text-[var(--primary-color)] mb-2">
                          Q{index + 1}: {question.question}
                        </h3>
                        <MarkdownContent
                          content={question.answer}
                          className=""
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Study Tips */}
              {selectedStudyGuide.studyTips.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-4">
                    Study Tips
                  </h2>
                  <div className="space-y-2">
                    {selectedStudyGuide.studyTips.map((tip, index) => (
                      <div key={index} className="flex items-start">
                        <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full mt-2 mr-3 flex-shrink-0"></div>
                        <div className="flex-1">
                          <MarkdownContent
                            content={tip}
                            className=""
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Study Guides" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-6xl mx-auto">

          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-[var(--secondary-color)]">
                View and manage your AI-generated study guides ({totalCount} total)
              </p>
            </div>
            <button
              onClick={handleCreateNew}
              className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create New Study Guide
            </button>
          </div>

          {/* Filters */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
              <div className="flex items-center space-x-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    placeholder="Search study guides..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Filter className="w-4 h-4 text-[var(--text-secondary)]" />
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                >
                  <option value="all">All Types</option>
                  {studyGuideTypes.map(type => (
                    <option key={type} value={type}>
                      {type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
              <span className="ml-2 text-[var(--secondary-color)]">Loading study guides...</span>
            </div>
          ) : Object.keys(filteredStudyGuides).length === 0 ? (
            <div className="text-center py-16">
              <BookOpen className="w-16 h-16 mx-auto text-[var(--text-tertiary)] mb-4" />
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                No Study Guides Found
              </h3>
              <p className="text-[var(--secondary-color)] mb-6">
                {totalCount === 0 
                  ? "You haven't created any study guides yet."
                  : "No study guides match your current filters."
                }
              </p>
              <button
                onClick={handleCreateNew}
                className="flex items-center mx-auto px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Plus className="w-5 h-5 mr-2" />
                Create Your First Study Guide
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(filteredStudyGuides).map(([classId, classData]) => (
                <div key={classId} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                  <div className="p-6 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                      {classData.courseName}
                    </h2>
                    <p className="text-[var(--secondary-color)]">
                      {classData.studyGuides.length} study guide{classData.studyGuides.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {classData.studyGuides.map((guide) => (
                        <div
                          key={guide.id}
                          className="border border-[var(--border)] rounded-lg p-4 hover:border-[var(--glide-blue)] transition-colors cursor-pointer"
                          onClick={() => handleViewStudyGuide(guide)}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <h3 className="font-medium text-[var(--primary-color)] line-clamp-2">
                              {guide.title}
                            </h3>
                            <span className="text-xs bg-[var(--muted)] text-[var(--text-secondary)] px-2 py-1 rounded-full ml-2 flex-shrink-0">
                              {guide.type.replace('-', ' ')}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--secondary-color)] mb-3 line-clamp-2">
                            {guide.summary}
                          </p>
                          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                            <span className="flex items-center">
                              <FileText className="w-3 h-3 mr-1" />
                              {guide.documentIds.length} docs
                            </span>
                            <span className="flex items-center">
                              <Calendar className="w-3 h-3 mr-1" />
                              {new Date(guide.createdAt).toLocaleDateString()}
                            </span>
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
