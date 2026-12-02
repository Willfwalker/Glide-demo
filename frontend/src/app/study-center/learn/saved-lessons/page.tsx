'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../../components/Header';
import { Breadcrumb } from '../../../../components/Breadcrumb';

import { getSavedLessons } from '../../../../services/api';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Play,
  Search,
  Calendar,
  Brain,
  Loader2
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  learningStyle: string;
  estimatedDuration: string;
  objectives: string[];
  sections: any[];
  createdAt: string;
  savedAt: any;
  progress?: number;
}

export default function SavedLessonsPage() {
  const router = useRouter();
  const { user } = useTypedAuth();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [styleFilter, setStyleFilter] = useState('all');

  useEffect(() => {
    loadSavedLessons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadSavedLessons = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getSavedLessons();
      if ((data as any)?.success) {
        setLessons((data as any).lessons);
      }
    } catch (error) {
      console.error('Error loading saved lessons:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBackClick = () => {
    router.push('/study-center/learn');
  };

  const openLesson = (lesson: Lesson) => {
    // Store lesson data in sessionStorage for the lesson viewer
    sessionStorage.setItem('currentLesson', JSON.stringify(lesson));
    router.push(`/study-center/learn/lesson?id=${lesson.id}`);
  };

  const formatDate = (dateString: string | any) => {
    try {
      let date;
      if (typeof dateString === 'string') {
        date = new Date(dateString);
      } else if (dateString && dateString.toDate) {
        date = dateString.toDate();
      } else {
        date = new Date(dateString);
      }
      return date.toLocaleDateString();
    } catch {
      return 'Unknown date';
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'bg-green-100 text-green-600';
      case 'intermediate': return 'bg-yellow-100 text-yellow-600';
      case 'advanced': return 'bg-red-100 text-red-600';
      default: return 'bg-[var(--muted)] text-[var(--text-secondary)]';
    }
  };

  const getStyleIcon = (style: string) => {
    switch (style) {
      case 'visual': return '👁️';
      case 'auditory': return '🎧';
      case 'kinesthetic': return '✋';
      case 'reading': return '📖';
      default: return '🧠';
    }
  };

  // Filter lessons
  const filteredLessons = lessons.filter(lesson => {
    const matchesSearch = lesson.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         lesson.topic.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDifficulty = difficultyFilter === 'all' || lesson.difficulty === difficultyFilter;
    const matchesStyle = styleFilter === 'all' || lesson.learningStyle === styleFilter;
    
    return matchesSearch && matchesDifficulty && matchesStyle;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Saved Lessons" />
        <Breadcrumb />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <Loader2 className="w-8 h-8 text-[var(--glide-blue)] animate-spin mx-auto mb-4" />
            <p className="text-[var(--secondary-color)]">Loading your saved lessons...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Lessons" />
      <Breadcrumb />

      <div className="p-8">
        <div className="max-w-6xl mx-auto">
          {/* Back Button */}
          <button
            onClick={handleBackClick}
            className="flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] mb-6 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Learn
          </button>

          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-2">
                Saved Lessons
              </h1>
              <p className="text-[var(--secondary-color)]">
                {lessons.length} lesson{lessons.length !== 1 ? 's' : ''} saved
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/study-center/learn/lesson')}
                className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <BookOpen className="w-4 h-4 mr-2" />
                Create New Lesson
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search lessons..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>

              {/* Difficulty Filter */}
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="px-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              >
                <option value="all">All Difficulties</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              {/* Learning Style Filter */}
              <select
                value={styleFilter}
                onChange={(e) => setStyleFilter(e.target.value)}
                className="px-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              >
                <option value="all">All Learning Styles</option>
                <option value="visual">Visual</option>
                <option value="auditory">Auditory</option>
                <option value="kinesthetic">Kinesthetic</option>
                <option value="reading">Reading/Writing</option>
              </select>
            </div>
          </div>

          {/* Lessons Grid */}
          {filteredLessons.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => openLesson(lesson)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <BookOpen className="w-5 h-5 text-blue-600" />
                      </div>
                      <span className="text-2xl">{getStyleIcon(lesson.learningStyle)}</span>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(lesson.difficulty)}`}>
                      {lesson.difficulty}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2 line-clamp-2">
                    {lesson.title}
                  </h3>

                  <p className="text-[var(--secondary-color)] text-sm mb-4 line-clamp-2">
                    Topic: {lesson.topic}
                  </p>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Clock className="w-4 h-4 mr-2" />
                      {lesson.estimatedDuration}
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Calendar className="w-4 h-4 mr-2" />
                      Saved {formatDate(lesson.savedAt || lesson.createdAt)}
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Brain className="w-4 h-4 mr-2" />
                      {lesson.sections?.length || 0} sections
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {lesson.progress !== undefined && (
                    <div className="mb-4">
                      <div className="flex justify-between text-sm text-[var(--secondary-color)] mb-1">
                        <span>Progress</span>
                        <span>{lesson.progress}%</span>
                      </div>
                      <div className="w-full bg-[var(--muted)] rounded-full h-2">
                        <div 
                          className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                          style={{ width: `${lesson.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Objectives Preview */}
                  {lesson.objectives && lesson.objectives.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">
                        Learning Objectives:
                      </h4>
                      <ul className="text-sm text-[var(--secondary-color)] space-y-1">
                        {lesson.objectives.slice(0, 2).map((objective, index) => (
                          <li key={index} className="flex items-start">
                            <span className="w-1 h-1 bg-[var(--glide-blue)] rounded-full mt-2 mr-2 flex-shrink-0"></span>
                            <span className="line-clamp-1">{objective}</span>
                          </li>
                        ))}
                        {lesson.objectives.length > 2 && (
                          <li className="text-xs text-[var(--secondary-color)]">
                            +{lesson.objectives.length - 2} more objectives
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openLesson(lesson);
                    }}
                    className="w-full flex items-center justify-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Continue Learning
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="inline-flex p-4 bg-[var(--muted)] rounded-full mb-4">
                <BookOpen className="w-8 h-8 text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                {lessons.length === 0 ? 'No Saved Lessons' : 'No Lessons Match Your Filters'}
              </h3>
              <p className="text-[var(--secondary-color)] mb-6">
                {lessons.length === 0 
                  ? 'Create your first AI-powered lesson to get started with personalized learning.'
                  : 'Try adjusting your search or filter criteria to find the lessons you\'re looking for.'
                }
              </p>
              <button
                onClick={() => router.push('/study-center/learn/lesson')}
                className="flex items-center mx-auto px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <BookOpen className="w-5 h-5 mr-2" />
                Create Your First Lesson
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
