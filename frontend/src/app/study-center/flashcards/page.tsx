'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { FlashcardStudySession } from '@/components/FlashcardStudySession';
import { ManualFlashcardModal } from '@/components/ManualFlashcardModal';
import { getSavedFlashcards, createManualFlashcards, getAvailableCoursesForFlashcards } from '@/services/api';
import {
  BookOpen,
  Star,
  Play,
  Plus,
  Loader2,
  Search,
  ChevronRight
} from 'lucide-react';
import Link from 'next/link';

interface Flashcard {
  id: string;
  front: string;
  back: string;
  starred: boolean;
  courseId: string;
  courseName: string;
  createdAt: string;
}

interface FlashcardsByClass {
  [classId: string]: {
    courseId: string;
    courseName: string;
    flashcards: Flashcard[];
  };
}

interface Course {
  id: string;
  name: string;
  code?: string;
}

export default function SavedFlashcards() {
  const { user } = useTypedAuth();
  const [flashcardsByClass, setFlashcardsByClass] = useState<FlashcardsByClass>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [studySession, setStudySession] = useState<{
    flashcards: Flashcard[];
    courseName: string;
  } | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [selectedCourseForManual, setSelectedCourseForManual] = useState<string>('');
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (user) {
      loadSavedFlashcards();
      loadAvailableCourses();
    }
  }, [user]);

  const loadSavedFlashcards = async () => {
    try {
      setLoading(true);
      const response = await getSavedFlashcards() as any;
      if (response.success) {
        setFlashcardsByClass(response.flashcardsByClass);
      }
    } catch (error) {
      console.error('Error loading saved flashcards:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableCourses = async () => {
    try {
      const response = await getAvailableCoursesForFlashcards() as any;
      if (response.success && response.courses) {
        setAvailableCourses(response.courses);
      }
    } catch (error) {
      console.error('Error loading available courses:', error);
    }
  };

  const handleStartStudySession = (classData: { courseName: string; flashcards: Flashcard[] }) => {
    setStudySession({
      flashcards: classData.flashcards,
      courseName: classData.courseName
    });
  };

  const handleCloseStudySession = () => {
    setStudySession(null);
  };

  const toggleClass = (classId: string) => {
    setExpandedClasses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(classId)) {
        newSet.delete(classId);
      } else {
        newSet.add(classId);
      }
      return newSet;
    });
  };

  const handleUpdateFlashcard = (flashcardId: string, updates: Partial<Flashcard>) => {
    // Update the flashcard in the local state
    setFlashcardsByClass(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(classId => {
        updated[classId].flashcards = updated[classId].flashcards.map(card =>
          card.id === flashcardId ? { ...card, ...updates } : card
        );
      });
      return updated;
    });

    // Update the study session if active
    if (studySession) {
      setStudySession(prev => prev ? {
        ...prev,
        flashcards: prev.flashcards.map(card =>
          card.id === flashcardId ? { ...card, ...updates } : card
        )
      } : null);
    }

    // TODO: Call API to update flashcard in backend
  };

  const handleCreateManualFlashcards = async (flashcards: any[], courseId: string, courseName: string) => {
    try {
      const response = await createManualFlashcards(flashcards, courseId, courseName) as any;
      if (response.success) {
        // Refresh the flashcards list
        await loadSavedFlashcards();
      }
    } catch (error) {
      console.error('Error creating manual flashcards:', error);
      throw error;
    }
  };

  const handleOpenManualModal = (courseId?: string) => {
    setSelectedCourseForManual(courseId || '');
    setShowManualModal(true);
  };

  const filteredClasses = Object.entries(flashcardsByClass).filter(([classId, classData]) => {
    if (selectedClass !== 'all' && classId !== selectedClass) return false;
    
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        classData.courseName.toLowerCase().includes(searchLower) ||
        classData.flashcards.some(card => 
          card.front.toLowerCase().includes(searchLower) ||
          card.back.toLowerCase().includes(searchLower)
        )
      );
    }
    
    return true;
  });

  const totalFlashcards = Object.values(flashcardsByClass).reduce(
    (total, classData) => total + classData.flashcards.length,
    0
  );

  // Show study session if active
  if (studySession) {
    return (
      <FlashcardStudySession
        flashcards={studySession.flashcards}
        courseName={studySession.courseName}
        onClose={handleCloseStudySession}
        onUpdateFlashcard={handleUpdateFlashcard}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background-color)]">
        <Header title="My Flashcards" />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
          <span className="ml-2 text-[var(--secondary-color)]">Loading flashcards...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background-color)]">
      <Header title="My Flashcards" />
      <Breadcrumb />

      <div className="max-w-6xl mx-auto p-6">

        {/* Header Section */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-[var(--secondary-color)]">
              {totalFlashcards} flashcards across {Object.keys(flashcardsByClass).length} classes
            </p>
          </div>
          
          <Link 
            href="/study-center/flashcard-maker"
            className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create New
          </Link>
        </div>

        {/* Search and Filter */}
        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-4 h-4" />
              <input
                type="text"
                placeholder="Search flashcards..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              />
            </div>
            
            <div className="relative">
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="pl-4 pr-8 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)]"
              >
                <option value="all">All Classes</option>
                {Object.entries(flashcardsByClass).map(([classId, classData]) => (
                  <option key={classId} value={classId}>
                    {classData.courseName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Flashcards by Class */}
        {filteredClasses.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
            <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">
              {totalFlashcards === 0 ? 'No flashcards yet' : 'No flashcards found'}
            </h3>
            <p className="text-[var(--secondary-color)] mb-4">
              {totalFlashcards === 0 
                ? 'Create your first set of flashcards to get started'
                : 'Try adjusting your search or filter criteria'
              }
            </p>
            {totalFlashcards === 0 && (
              <Link 
                href="/study-center/flashcard-maker"
                className="inline-flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Flashcards
              </Link>
            )}
          </div>
        ) : (
          /* Parent Container */
          <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
            {/* Desktop: List with dividers */}
            <div className="divide-y divide-gray-200">
              {filteredClasses.map(([classId, classData]) => {
                const isExpanded = expandedClasses.has(classId);

                return (
                  <div key={classId}>
                    {/* Course Header */}
                    <div
                      className="flex items-center justify-between p-6 cursor-pointer hover:bg-[var(--muted)] transition-colors"
                      onClick={() => toggleClass(classId)}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-[var(--primary-color)]">
                            {classData.courseName}
                          </h3>
                          <p className="text-sm text-[var(--secondary-color)]">
                            {classData.flashcards.length} flashcards
                          </p>
                        </div>
                      </div>

                      <ChevronRight className={`w-5 h-5 text-[var(--text-secondary)] transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                    </div>

                    {/* Expandable Content */}
                    {isExpanded && (
                      <div className="px-6 pb-6">
                        {/* Action Buttons */}
                        <div className="flex items-center space-x-2 mb-4">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenManualModal(classId);
                            }}
                            className="flex items-center px-3 py-2 text-[var(--secondary-color)] hover:bg-[var(--muted)] border border-[var(--border)] rounded-lg transition-all"
                            title="Add manual flashcards"
                          >
                            <Plus className="w-4 h-4" />
                            <span className="hidden sm:inline ml-1.5 text-sm">Add</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartStudySession(classData);
                            }}
                            className="flex items-center px-4 py-2 text-white bg-[var(--glide-blue)] hover:bg-blue-600 rounded-lg transition-colors shadow-sm"
                          >
                            <Play className="w-4 h-4 mr-1.5" />
                            <span className="text-sm font-medium">Study</span>
                          </button>
                        </div>

                        {/* Flashcard Preview Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {classData.flashcards.slice(0, 6).map((flashcard) => (
                            <div
                              key={flashcard.id}
                              className="p-3.5 bg-[var(--muted)] border border-[var(--border)] rounded-lg hover:border-[var(--border)] hover:bg-[var(--card)] transition-all cursor-pointer"
                            >
                              <div className="flex items-start justify-between mb-1.5">
                                <div className="text-sm font-medium text-[var(--primary-color)] line-clamp-2 flex-1">
                                  {flashcard.front}
                                </div>
                                {flashcard.starred && (
                                  <Star className="w-4 h-4 text-yellow-500 fill-current flex-shrink-0 ml-2" />
                                )}
                              </div>
                              <div className="text-xs text-[var(--secondary-color)] line-clamp-2">
                                {flashcard.back}
                              </div>
                            </div>
                          ))}

                          {classData.flashcards.length > 6 && (
                            <div className="p-3.5 bg-[var(--muted)] border border-[var(--border)] rounded-lg flex items-center justify-center text-[var(--secondary-color)]">
                              <span className="text-sm font-medium">
                                +{classData.flashcards.length - 6} more
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Manual Flashcard Creation Modal */}
      <ManualFlashcardModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSave={handleCreateManualFlashcards}
        availableCourses={availableCourses}
        preselectedCourseId={selectedCourseForManual}
      />
    </div>
  );
}
