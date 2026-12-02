'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../../components/Header';
import { Breadcrumb } from '../../../../components/Breadcrumb';

import { getSavedLearningPaths } from '../../../../services/api';
import { 
  ArrowLeft, 
  Map, 
  Clock, 
  Target, 
  Play, 
  Search,
  Calendar,
  Award,
  BookOpen,
  Loader2,
  TrendingUp
} from 'lucide-react';

interface LearningPath {
  id: string;
  title: string;
  topic: string;
  currentLevel: string;
  goalLevel: string;
  totalHours: number;
  estimatedCompletion: string;
  milestones: any[];
  resources: any[];
  assessments: any[];
  createdAt: string;
  savedAt: any;
  progress?: number;
}

export default function SavedPathsPage() {
  const router = useRouter();
  const { user } = useTypedAuth();
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadSavedPaths();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadSavedPaths = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getSavedLearningPaths();
      if ((data as any)?.success) {
        setLearningPaths((data as any).learningPaths);
      }
    } catch (error) {
      console.error('Error loading saved learning paths:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBackClick = () => {
    router.push('/study-center/learn');
  };

  const openLearningPath = (path: LearningPath) => {
    // Store path data in sessionStorage for the path viewer
    sessionStorage.setItem('currentLearningPath', JSON.stringify(path));
    router.push(`/study-center/learn/path?id=${path.id}`);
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

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'beginner': return 'bg-green-100 text-green-600';
      case 'intermediate': return 'bg-yellow-100 text-yellow-600';
      case 'advanced': return 'bg-orange-100 text-orange-600 dark:text-orange-300';
      case 'expert': return 'bg-red-100 text-red-600';
      default: return 'bg-[var(--muted)] text-[var(--text-secondary)]';
    }
  };

  // Filter learning paths
  const filteredPaths = learningPaths.filter(path => 
    path.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    path.topic.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Saved Learning Paths" />
        <Breadcrumb />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <Loader2 className="w-8 h-8 text-[var(--glide-blue)] animate-spin mx-auto mb-4" />
            <p className="text-[var(--secondary-color)]">Loading your learning paths...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Learning Paths" />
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
                Saved Learning Paths
              </h1>
              <p className="text-[var(--secondary-color)]">
                {learningPaths.length} learning path{learningPaths.length !== 1 ? 's' : ''} saved
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/study-center/learn/path')}
                className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Map className="w-4 h-4 mr-2" />
                Create New Path
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
              <input
                type="text"
                placeholder="Search learning paths..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              />
            </div>
          </div>

          {/* Learning Paths Grid */}
          {filteredPaths.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredPaths.map((path) => (
                <div
                  key={path.id}
                  className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => openLearningPath(path)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-3 bg-orange-100 rounded-lg">
                        <Map className="w-6 h-6 text-orange-600 dark:text-orange-300" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-[var(--primary-color)] line-clamp-1">
                          {path.title}
                        </h3>
                        <p className="text-[var(--secondary-color)] text-sm">
                          {path.topic}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Level Progression */}
                  <div className="flex items-center space-x-2 mb-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getLevelColor(path.currentLevel)}`}>
                      {path.currentLevel}
                    </span>
                    <TrendingUp className="w-4 h-4 text-[var(--secondary-color)]" />
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getLevelColor(path.goalLevel)}`}>
                      {path.goalLevel}
                    </span>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Clock className="w-4 h-4 mr-2" />
                      {path.totalHours} hours
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Target className="w-4 h-4 mr-2" />
                      {path.milestones?.length || 0} milestones
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <BookOpen className="w-4 h-4 mr-2" />
                      {path.resources?.length || 0} resources
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Award className="w-4 h-4 mr-2" />
                      {path.assessments?.length || 0} assessments
                    </div>
                  </div>

                  {/* Completion Time */}
                  <div className="bg-blue-50 rounded-lg p-3 mb-4">
                    <div className="flex items-center text-sm">
                      <Calendar className="w-4 h-4 mr-2 text-blue-600" />
                      <span className="text-blue-700">
                        Estimated completion: {path.estimatedCompletion}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {path.progress !== undefined && (
                    <div className="mb-4">
                      <div className="flex justify-between text-sm text-[var(--secondary-color)] mb-1">
                        <span>Progress</span>
                        <span>{path.progress}%</span>
                      </div>
                      <div className="w-full bg-[var(--muted)] rounded-full h-2">
                        <div 
                          className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                          style={{ width: `${path.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Milestones Preview */}
                  {path.milestones && path.milestones.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">
                        Milestones:
                      </h4>
                      <div className="space-y-1">
                        {path.milestones.slice(0, 3).map((milestone, index) => (
                          <div key={index} className="flex items-center text-sm text-[var(--secondary-color)]">
                            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full mr-2 flex-shrink-0"></div>
                            <span className="line-clamp-1">{milestone.title}</span>
                          </div>
                        ))}
                        {path.milestones.length > 3 && (
                          <div className="text-xs text-[var(--secondary-color)] ml-4">
                            +{path.milestones.length - 3} more milestones
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Created Date */}
                  <div className="text-xs text-[var(--secondary-color)] mb-4">
                    Created {formatDate(path.savedAt || path.createdAt)}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openLearningPath(path);
                    }}
                    className="w-full flex items-center justify-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Continue Path
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="inline-flex p-4 bg-[var(--muted)] rounded-full mb-4">
                <Map className="w-8 h-8 text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                {learningPaths.length === 0 ? 'No Saved Learning Paths' : 'No Paths Match Your Search'}
              </h3>
              <p className="text-[var(--secondary-color)] mb-6">
                {learningPaths.length === 0 
                  ? 'Create your first personalized learning path to start your structured learning journey.'
                  : 'Try adjusting your search to find the learning paths you\'re looking for.'
                }
              </p>
              <button
                onClick={() => router.push('/study-center/learn/path')}
                className="flex items-center mx-auto px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Map className="w-5 h-5 mr-2" />
                Create Your First Path
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
