'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getCurrentCoursesData, getCourseNotes } from '../../../services/api';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { FileText, ExternalLink, Search } from 'lucide-react';

// Define interfaces
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

interface Teacher {
  id: number;
  display_name: string;
  avatar_image_url?: string;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
  teachers?: Teacher[];
  grade?: number | null;
  grade_letter?: string | null;
  displayName?: string;
  customColor?: string;
}

interface Note {
  documentId: string;
  title: string;
  documentUrl: string;
  type: string;
  courseId: string;
  createdAt: string;
  savedAt?: string;
  updatedAt?: string;
}

export default function PastNotesViewerPage() {
  const { user } = useAuth() as AuthContextType;
  const [, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [notesLoading, setNotesLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseNotes, setCourseNotes] = useState<Note[]>([]);




  // Load courses on component mount
  useEffect(() => {
    const loadCourses = async () => {
      if (!user) return;

      try {
        setCoursesLoading(true);
        setError('');

        const response = await getCurrentCoursesData();
        if ((response as any)?.courses) {
          setCourses((response as any).courses);
        }
      } catch (err) {
        console.error('Error loading courses:', err);
        setError('Failed to load courses. Please try again.');
      } finally {
        setCoursesLoading(false);
        setLoading(false);
      }
    };

    loadCourses();
  }, [user]);

  // Load notes for selected course
  const handleCourseClick = async (course: Course) => {
    try {
      setNotesLoading(true);
      setSelectedCourse(course);
      setError('');

      const response = await getCourseNotes(course.id);
      if ((response as any)?.success && (response as any)?.notes) {
        setCourseNotes((response as any).notes);
      } else {
        setCourseNotes([]);
      }
    } catch (err) {
      console.error('Error loading course notes:', err);
      setError('Failed to load notes for this course.');
      setCourseNotes([]);
    } finally {
      setNotesLoading(false);
    }
  };



  // Filter courses based on search term
  const filteredCourses = courses.filter(course => {
    const searchLower = searchTerm.toLowerCase();
    const courseName = (course.displayName || course.name).toLowerCase();
    const courseCode = course.course_code.toLowerCase();
    const instructor = course.teachers && course.teachers.length > 0
      ? course.teachers[0].display_name.toLowerCase()
      : '';

    return courseName.includes(searchLower) ||
           courseCode.includes(searchLower) ||
           instructor.includes(searchLower);
  });

  // Sort courses alphabetically by name
  const sortedCourses = filteredCourses.sort((a, b) => {
    const nameA = (a.displayName || a.name).toLowerCase();
    const nameB = (b.displayName || b.name).toLowerCase();
    return nameA.localeCompare(nameB);
  });

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Past Notes Viewer" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Panel - Courses List */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-[var(--primary-color)]">Select a Course</h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    placeholder="Search courses..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  />
                </div>
              </div>

              {coursesLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="animate-pulse">
                      <div className="h-6 bg-[var(--muted)] rounded mb-2"></div>
                      <div className="space-y-2">
                        <div className="h-4 bg-[var(--muted)] rounded"></div>
                        <div className="h-4 bg-[var(--muted)] rounded w-3/4"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {sortedCourses.map((course) => (
                    <div
                      key={course.id}
                      className={`p-4 cursor-pointer hover:bg-[var(--muted)] border border-[var(--border)] rounded-lg transition-colors ${
                        selectedCourse?.id === course.id ? 'bg-blue-50 border-[var(--glide-blue)] ring-1 ring-[var(--glide-blue)]' : ''
                      }`}
                      onClick={() => handleCourseClick(course)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-[var(--primary-color)] mb-1">
                            {course.displayName || course.name}
                          </h4>
                          <p className="text-sm text-[var(--text-secondary)]">
                            {course.course_code}
                            {course.teachers && course.teachers.length > 0 &&
                              ` • ${course.teachers[0].display_name}`
                            }
                          </p>
                        </div>
                        <FileText className="h-5 w-5 text-[var(--text-secondary)] flex-shrink-0 ml-3" />
                      </div>
                    </div>
                  ))}

                  {sortedCourses.length === 0 && (
                    <div className="text-center py-12 text-[var(--text-secondary)]">
                      <FileText className="h-12 w-12 mx-auto mb-4 text-[var(--text-tertiary)]" />
                      <p className="text-lg font-medium mb-2">
                        {searchTerm ? 'No courses found' : 'No courses available'}
                      </p>
                      <p className="text-sm">
                        {searchTerm ? 'Try adjusting your search terms.' : 'Current semester courses will appear here.'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Panel - Notes List */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
              <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-6">
                {selectedCourse ? `Notes for ${selectedCourse.displayName || selectedCourse.name}` : 'Course Notes'}
              </h2>

              {!selectedCourse ? (
                <div className="text-center py-12 text-[var(--text-secondary)]">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-[var(--text-tertiary)]" />
                  <p>Select a course from the left to view its notes</p>
                </div>
              ) : notesLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="animate-pulse border border-[var(--border)] rounded-lg p-4">
                      <div className="h-5 bg-[var(--muted)] rounded mb-2"></div>
                      <div className="h-4 bg-[var(--muted)] rounded w-3/4"></div>
                    </div>
                  ))}
                </div>
              ) : courseNotes.length === 0 ? (
                <div className="text-center py-12 text-[var(--text-secondary)]">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-[var(--text-tertiary)]" />
                  <p>No notes found for this course</p>
                  <p className="text-sm mt-2">Notes will appear here after you create them using the &quot;Take Notes&quot; button on the course page.</p>
                </div>
              ) : (
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {courseNotes.map((note) => (
                    <div key={note.documentId} className="border border-[var(--border)] rounded-lg p-4 hover:border-[var(--glide-blue)] transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-[var(--primary-color)] mb-1">
                            {note.title}
                          </h3>
                          <p className="text-sm text-[var(--text-secondary)] mb-2">
                            Created: {new Date(note.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                        <a
                          href={note.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center px-3 py-1.5 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue-dark)] transition-colors text-sm"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3 w-3 ml-1" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
