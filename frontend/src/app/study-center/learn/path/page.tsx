'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../../components/Header';
import { Breadcrumb } from '../../../../components/Breadcrumb';

import { saveLearningPath, generateLearningPath as apiGenerateLearningPath } from '../../../../services/api';
import { 
  ArrowLeft, 
  Map, 
  Play, 
  Loader2,
  Save,
  Clock,
  Target,
  CheckCircle,
  BookOpen,
  Video,
  FileText,
  Award
} from 'lucide-react';

interface LearningPath {
  id: string;
  title: string;
  topic: string;
  currentLevel: string;
  goalLevel: string;
  totalHours: number;
  estimatedCompletion: string;
  milestones: Milestone[];
  prerequisites: string[];
  resources: Resource[];
  assessments: Assessment[];
  createdAt: string;
  source: string;
}

interface Milestone {
  title: string;
  description: string;
  estimatedHours: number;
  lessons: Lesson[];
}

interface Lesson {
  title: string;
  duration: string;
  type: string;
  description: string;
}

interface Resource {
  type: string;
  title: string;
  description: string;
  estimatedTime: string;
}

interface Assessment {
  milestone: string;
  type: string;
  description: string;
}

export default function LearningPathPage() {
  const router = useRouter();
  const [step, setStep] = useState<'setup' | 'generating' | 'path'>('setup');
  const [loading, setLoading] = useState(false);
  const [learningPath, setLearningPath] = useState<LearningPath | null>(null);

  // Form state
  const [topic, setTopic] = useState('');
  const [currentLevel, setCurrentLevel] = useState('beginner');
  const [goalLevel, setGoalLevel] = useState('intermediate');
  const [timeAvailable, setTimeAvailable] = useState(10);

  const levelOptions = [
    { value: 'beginner', label: 'Beginner', description: 'New to this topic' },
    { value: 'intermediate', label: 'Intermediate', description: 'Some knowledge' },
    { value: 'advanced', label: 'Advanced', description: 'Experienced' },
    { value: 'expert', label: 'Expert', description: 'Deep expertise' }
  ];

  const generateLearningPath = async () => {
    if (!topic.trim()) {
      alert('Please enter a topic');
      return;
    }

    if (currentLevel === goalLevel) {
      alert('Please select different current and goal levels');
      return;
    }

    try {
      setLoading(true);
      setStep('generating');

      const data = await apiGenerateLearningPath({
        topic: topic.trim(),
        currentLevel,
        goalLevel,
        timeAvailable
      });

      if ((data as any)?.success) {
        setLearningPath((data as any).learningPath);
        setStep('path');
      } else {
        throw new Error((data as any)?.error || 'Failed to generate learning path');
      }
    } catch (error) {
      console.error('Error generating learning path:', error);

      // Show more specific error messages
      let errorMessage = 'Failed to generate learning path. Please try again.';
      if (error instanceof Error && error.message?.includes('overloaded')) {
        errorMessage = 'Our AI is currently experiencing high demand. We\'ve created a basic learning path for you, or you can try again in a few minutes for a more personalized experience.';
      } else if (error instanceof Error && error.message?.includes('503')) {
        errorMessage = 'Our AI service is temporarily busy. Please try again in a moment.';
      }

      alert(errorMessage);
      setStep('setup');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveLearningPath = async () => {
    if (!learningPath) return;

    try {
      const data = await saveLearningPath(learningPath);

      if ((data as any)?.success) {
        alert('Learning path saved successfully!');
      } else {
        throw new Error('Failed to save learning path');
      }
    } catch (error) {
      console.error('Error saving learning path:', error);
      alert('Failed to save learning path. Please try again.');
    }
  };

  const handleBackClick = () => {
    if (step === 'path') {
      setStep('setup');
      setLearningPath(null);
    } else {
      router.push('/study-center/learn');
    }
  };

  const getResourceIcon = (type: string) => {
    switch (type) {
      case 'video': return <Video className="w-5 h-5" />;
      case 'article': return <FileText className="w-5 h-5" />;
      case 'book': return <BookOpen className="w-5 h-5" />;
      default: return <FileText className="w-5 h-5" />;
    }
  };

  const getResourceColor = (type: string) => {
    switch (type) {
      case 'video': return 'bg-red-100 text-red-600';
      case 'article': return 'bg-blue-100 text-blue-600';
      case 'book': return 'bg-green-100 text-green-600';
      default: return 'bg-[var(--muted)] text-[var(--text-secondary)]';
    }
  };

  if (step === 'generating') {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Generating Learning Path" />
        <Breadcrumb />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="inline-flex p-4 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-6">
              <Loader2 className="w-12 h-12 text-[var(--glide-blue)] animate-spin" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-4">
              Creating Your Learning Path
            </h2>
            <p className="text-[var(--secondary-color)] max-w-md mx-auto">
              Designing a personalized curriculum for &quot;{topic}&quot; from {currentLevel} to {goalLevel} level
              with {timeAvailable} hours available...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'path' && learningPath) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title={learningPath.title} />
        <Breadcrumb />

        <div className="p-8">
          <div className="max-w-4xl mx-auto">
            {/* Back Button */}
            <button
              onClick={handleBackClick}
              className="flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] mb-6 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Setup
            </button>

            {/* Path Header */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                    {learningPath.title}
                  </h1>
                  <div className="flex items-center space-x-4 text-sm text-[var(--secondary-color)]">
                    <span className="flex items-center">
                      <Clock className="w-4 h-4 mr-1" />
                      {learningPath.totalHours} hours
                    </span>
                    <span className="flex items-center">
                      <Target className="w-4 h-4 mr-1" />
                      {learningPath.currentLevel} → {learningPath.goalLevel}
                    </span>
                    <span>{learningPath.estimatedCompletion}</span>
                  </div>
                </div>
                <button
                  onClick={handleSaveLearningPath}
                  className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Path
                </button>
              </div>

              {/* Prerequisites */}
              {learningPath.prerequisites && learningPath.prerequisites.length > 0 && (
                <div className="bg-yellow-50 rounded-lg p-4">
                  <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                    Prerequisites:
                  </h3>
                  <ul className="space-y-1">
                    {learningPath.prerequisites.map((prereq, index) => (
                      <li key={index} className="flex items-start text-sm text-[var(--secondary-color)]">
                        <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-yellow-500 flex-shrink-0" />
                        {prereq}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Milestones */}
            <div className="space-y-6 mb-8">
              {learningPath.milestones.map((milestone, index) => (
                <div key={index} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-start space-x-4 mb-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-[var(--glide-blue)] text-white rounded-full flex items-center justify-center font-semibold">
                        {index + 1}
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                        {milestone.title}
                      </h3>
                      <p className="text-[var(--secondary-color)] mb-3">
                        {milestone.description}
                      </p>
                      <div className="flex items-center text-sm text-[var(--secondary-color)]">
                        <Clock className="w-4 h-4 mr-1" />
                        {milestone.estimatedHours} hours
                      </div>
                    </div>
                  </div>

                  {/* Lessons */}
                  <div className="ml-12">
                    <h4 className="font-medium text-[var(--primary-color)] mb-3">Lessons:</h4>
                    <div className="space-y-3">
                      {milestone.lessons.map((lesson, lessonIndex) => (
                        <div key={lessonIndex} className="bg-[var(--muted)] rounded-lg p-4">
                          <div className="flex items-start justify-between mb-2">
                            <h5 className="font-medium text-[var(--primary-color)]">
                              {lesson.title}
                            </h5>
                            <span className="text-sm text-[var(--secondary-color)]">
                              {lesson.duration}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--secondary-color)] mb-2">
                            {lesson.description}
                          </p>
                          <span className="inline-block px-2 py-1 bg-blue-100 text-blue-600 text-xs rounded-full capitalize">
                            {lesson.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Resources */}
            {learningPath.resources && learningPath.resources.length > 0 && (
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Recommended Resources
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {learningPath.resources.map((resource, index) => (
                    <div key={index} className="border border-[var(--border)] rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        <div className={`p-2 rounded-lg ${getResourceColor(resource.type)}`}>
                          {getResourceIcon(resource.type)}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-[var(--primary-color)] mb-1">
                            {resource.title}
                          </h4>
                          <p className="text-sm text-[var(--secondary-color)] mb-2">
                            {resource.description}
                          </p>
                          <span className="text-xs text-[var(--secondary-color)]">
                            {resource.estimatedTime}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assessments */}
            {learningPath.assessments && learningPath.assessments.length > 0 && (
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Award className="w-5 h-5 mr-2" />
                  Assessments
                </h3>
                <div className="space-y-4">
                  {learningPath.assessments.map((assessment, index) => (
                    <div key={index} className="border border-[var(--border)] rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium text-[var(--primary-color)]">
                          {assessment.milestone}
                        </h4>
                        <span className="px-2 py-1 bg-purple-100 text-purple-600 text-xs rounded-full capitalize">
                          {assessment.type}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--secondary-color)]">
                        {assessment.description}
                      </p>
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

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Create Learning Path" />
      <Breadcrumb />

      <div className="p-8">
        <div className="max-w-2xl mx-auto">
          {/* Back Button */}
          <button
            onClick={handleBackClick}
            className="flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] mb-6 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Learn
          </button>

          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-4">
              <Map className="w-8 h-8 text-[var(--glide-blue)]" />
            </div>
            <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-4">
              Create Your Learning Path
            </h1>
            <p className="text-[var(--secondary-color)]">
              Design a personalized curriculum with structured milestones and progress tracking.
            </p>
          </div>

          {/* Form */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
            <div className="space-y-6">
              {/* Topic Input */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  What would you like to learn? *
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Machine Learning, Spanish, Web Development..."
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>

              {/* Current Level */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-3">
                  Your current level
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {levelOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setCurrentLevel(option.value)}
                      className={`p-3 border rounded-lg text-center transition-colors ${
                        currentLevel === option.value
                          ? 'border-[var(--glide-blue)] bg-blue-50'
                          : 'border-[var(--border)] hover:border-[var(--border)]'
                      }`}
                    >
                      <div className="font-medium text-[var(--primary-color)] text-sm">
                        {option.label}
                      </div>
                      <div className="text-xs text-[var(--secondary-color)]">
                        {option.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Goal Level */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-3">
                  Your goal level
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {levelOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setGoalLevel(option.value)}
                      disabled={option.value === currentLevel}
                      className={`p-3 border rounded-lg text-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        goalLevel === option.value
                          ? 'border-[var(--glide-blue)] bg-blue-50'
                          : 'border-[var(--border)] hover:border-[var(--border)]'
                      }`}
                    >
                      <div className="font-medium text-[var(--primary-color)] text-sm">
                        {option.label}
                      </div>
                      <div className="text-xs text-[var(--secondary-color)]">
                        {option.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Available */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  How many hours can you dedicate to learning?
                </label>
                <div className="flex items-center space-x-4">
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={timeAvailable}
                    onChange={(e) => setTimeAvailable(parseInt(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-[var(--primary-color)] font-medium min-w-[60px]">
                    {timeAvailable} hours
                  </span>
                </div>
                <p className="text-sm text-[var(--secondary-color)] mt-2">
                  This will help us structure your learning path appropriately.
                </p>
              </div>

              {/* Generate Button */}
              <button
                onClick={generateLearningPath}
                disabled={loading || !topic.trim() || currentLevel === goalLevel}
                className="w-full flex items-center justify-center px-6 py-4 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <Play className="w-5 h-5 mr-2" />
                )}
                Generate Learning Path
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
