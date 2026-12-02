'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth } from '../../../../config/firebase';
import { Header } from '../../../../components/Header';
import { Breadcrumb } from '../../../../components/Breadcrumb';
import { generateLesson } from '../../../../services/api';

// API URL configuration
const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

// Helper function to join URL paths
const joinUrl = (base: string, path: string) => {
  if (!path) return base;
  return `${base}/${path.replace(/^\//, '')}`;
};
import {
  ArrowLeft,
  BookOpen,
  Brain,
  Eye,
  Headphones,
  Hand,
  FileText,
  Loader2,
  Save,
  Play,
  CheckCircle,
  Clock,
  Video,
  ExternalLink
} from 'lucide-react';

interface LessonSection {
  title: string;
  type: string;
  content: string;
  visualAids?: string[];
  audioElements?: string[];
  activities?: string[];
  keyPoints: string[];
}

interface AssessmentQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'short-answer' | 'essay';
  options?: string[];
  correctAnswer?: string;
  explanation?: string;
}

interface Lesson {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  learningStyle: string;
  estimatedDuration: string;
  objectives: string[];
  sections: LessonSection[];
  assessmentQuestions: AssessmentQuestion[];
  nextSteps: string[];
  prerequisites: string[];
  createdAt: string;
  source: string;
}

export default function LessonPage() {
  const router = useRouter();
  const [step, setStep] = useState<'setup' | 'generating' | 'lesson'>('setup');
  const [loading, setLoading] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);

  // Form state
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('beginner');
  const [learningStyle, setLearningStyle] = useState('visual');

  const difficultyOptions = [
    { value: 'beginner', label: 'Beginner', description: 'New to this topic' },
    { value: 'intermediate', label: 'Intermediate', description: 'Some knowledge' },
    { value: 'advanced', label: 'Advanced', description: 'Experienced learner' }
  ];

  const learningStyleOptions = [
    {
      value: 'visual',
      label: 'Visual',
      description: 'Learn best with videos and visual content',
      icon: <Eye className="w-5 h-5" />
    },
    { 
      value: 'auditory', 
      label: 'Auditory', 
      description: 'Learn best by listening',
      icon: <Headphones className="w-5 h-5" />
    },
    { 
      value: 'kinesthetic', 
      label: 'Kinesthetic', 
      description: 'Learn best through hands-on activities',
      icon: <Hand className="w-5 h-5" />
    },
    { 
      value: 'reading', 
      label: 'Reading/Writing', 
      description: 'Learn best through text and writing',
      icon: <FileText className="w-5 h-5" />
    }
  ];

  const handleGenerateLesson = async () => {
    if (!topic.trim()) {
      alert('Please enter a topic');
      return;
    }

    try {
      setLoading(true);
      setStep('generating');

      // Create proper lesson data object instead of passing raw string
      const lessonData = {
        topic: topic.trim(),
        difficulty,
        learningStyle,
        documentIds: [] // Add document selection support later if needed
      };

      const data = await generateLesson(lessonData);

      if ((data as any).success) {
        setLesson((data as any).lesson);
        setStep('lesson');
      } else {
        throw new Error((data as any).error || 'Failed to generate lesson');
      }
    } catch (error) {
      console.error('Error generating lesson:', error);

      // Show more specific error messages
      let errorMessage = 'Failed to generate lesson. Please try again.';
      if (error instanceof Error && error.message?.includes('overloaded')) {
        errorMessage = 'Our AI is currently experiencing high demand. We\'ve created a basic lesson for you, or you can try again in a few minutes for a more personalized experience.';
      } else if (error instanceof Error && error.message?.includes('503')) {
        errorMessage = 'Our AI service is temporarily busy. Please try again in a moment.';
      }

      alert(errorMessage);
      setStep('setup');
    } finally {
      setLoading(false);
    }
  };

  const saveLesson = async () => {
    if (!lesson) return;

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }
      const token = await currentUser.getIdToken();
      const response = await fetch(joinUrl(API_URL, 'learn/lessons/save'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ lesson })
      });

      if (!response.ok) {
        throw new Error('Failed to save lesson');
      }

      alert('Lesson saved successfully!');
    } catch (error) {
      console.error('Error saving lesson:', error);
      alert('Failed to save lesson. Please try again.');
    }
  };

  const handleBackClick = () => {
    if (step === 'lesson') {
      setStep('setup');
      setLesson(null);
      setCurrentSectionIndex(0);
    } else {
      router.push('/study-center/learn');
    }
  };

  const nextSection = () => {
    if (lesson && currentSectionIndex < lesson.sections.length - 1) {
      setCurrentSectionIndex(currentSectionIndex + 1);
    }
  };

  const previousSection = () => {
    if (currentSectionIndex > 0) {
      setCurrentSectionIndex(currentSectionIndex - 1);
    }
  };

  if (step === 'generating') {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Generating Lesson" />
        <Breadcrumb />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="inline-flex p-4 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-6">
              <Loader2 className="w-12 h-12 text-[var(--glide-blue)] animate-spin" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-4">
              Creating Your Personalized Lesson
            </h2>
            <p className="text-[var(--secondary-color)] max-w-md mx-auto">
              Our AI is crafting a lesson on &quot;{topic}&quot; tailored to your {learningStyle} learning style
              at {difficulty} level.
              <span className="block mt-2 text-sm">
                ✨ Finding relevant YouTube videos to enhance your learning...
              </span>
              This may take a moment...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'lesson' && lesson) {
    const currentSection = lesson.sections[currentSectionIndex];
    const progress = ((currentSectionIndex + 1) / lesson.sections.length) * 100;

    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title={lesson.title} />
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

            {/* Lesson Header */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                    {lesson.title}
                  </h1>
                  <div className="flex items-center space-x-4 text-sm text-[var(--secondary-color)]">
                    <span className="flex items-center">
                      <Clock className="w-4 h-4 mr-1" />
                      {lesson.estimatedDuration}
                    </span>
                    <span className="capitalize">{lesson.difficulty}</span>
                    <span className="capitalize">{lesson.learningStyle} learner</span>
                  </div>
                </div>
                <button
                  onClick={saveLesson}
                  className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Lesson
                </button>
              </div>

              {/* Progress Bar */}
              <div className="mb-4">
                <div className="flex justify-between text-sm text-[var(--secondary-color)] mb-2">
                  <span>Progress</span>
                  <span>{currentSectionIndex + 1} of {lesson.sections.length}</span>
                </div>
                <div className="w-full bg-[var(--muted)] rounded-full h-2">
                  <div 
                    className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>

              {/* Learning Objectives */}
              <div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">Learning Objectives:</h3>
                <ul className="space-y-1">
                  {lesson.objectives.map((objective, index) => (
                    <li key={index} className="flex items-start text-sm text-[var(--secondary-color)]">
                      <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                      {objective}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Current Section */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 mb-6">
              <div className="mb-6">
                <span className="inline-block px-3 py-1 bg-[var(--glide-blue)] bg-opacity-10 text-[var(--glide-blue)] text-sm font-medium rounded-full mb-4 capitalize">
                  {currentSection.type}
                </span>
                <h2 className="text-xl font-bold text-[var(--primary-color)] mb-4">
                  {currentSection.title}
                </h2>
              </div>

              <div className="prose max-w-none mb-6">
                <div className="text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                  {currentSection.content}
                </div>
              </div>

              {/* Key Points */}
              {currentSection.keyPoints && currentSection.keyPoints.length > 0 && (
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-[var(--primary-color)] mb-3 flex items-center">
                    <Brain className="w-5 h-5 mr-2" />
                    Key Points
                  </h4>
                  <ul className="space-y-2">
                    {currentSection.keyPoints.map((point, index) => (
                      <li key={index} className="flex items-start text-sm">
                        <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full mr-3 mt-2 flex-shrink-0"></div>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Video Recommendations */}
              {(currentSection as any).relatedVideos && (currentSection as any).relatedVideos.length > 0 && (
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-[var(--primary-color)] mb-3 flex items-center">
                    <Video className="w-5 h-5 mr-2" />
                    Related Videos
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(currentSection as any).relatedVideos.map((video: any, index: number) => (
                      <div key={index} className="bg-[var(--card)] rounded-lg p-3 border border-blue-200 hover:shadow-md transition-shadow">
                        <div className="flex items-start space-x-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnail?.medium || video.thumbnail?.default}
                            alt={video.title}
                            className="w-20 h-15 object-cover rounded flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h5 className="font-medium text-sm text-[var(--primary-color)] line-clamp-2 mb-1">
                              {video.title}
                            </h5>
                            <p className="text-xs text-[var(--secondary-color)] mb-2">
                              {video.channelTitle}
                            </p>
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-xs text-[var(--glide-blue)] hover:text-blue-600 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3 mr-1" />
                              Watch on YouTube
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* General Video Recommendations */}
              {(lesson as any).videoRecommendations && (lesson as any).videoRecommendations.length > 0 && !(currentSection as any).relatedVideos && (
                <div className="bg-purple-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-[var(--primary-color)] mb-3 flex items-center">
                    <Video className="w-5 h-5 mr-2" />
                    Recommended Videos for This Topic
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(lesson as any).videoRecommendations.slice(0, 4).map((video: any, index: number) => (
                      <div key={index} className="bg-[var(--card)] rounded-lg p-3 border border-purple-200 dark:border-[var(--border)] hover:shadow-md transition-shadow">
                        <div className="flex items-start space-x-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnail?.medium || video.thumbnail?.default}
                            alt={video.title}
                            className="w-20 h-15 object-cover rounded flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h5 className="font-medium text-sm text-[var(--primary-color)] line-clamp-2 mb-1">
                              {video.title}
                            </h5>
                            <p className="text-xs text-[var(--secondary-color)] mb-2">
                              {video.channelTitle}
                            </p>
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-xs text-[var(--glide-blue)] hover:text-blue-600 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3 mr-1" />
                              Watch on YouTube
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {lesson.learningStyle === 'kinesthetic' && currentSection.activities && currentSection.activities.length > 0 && (
                <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-[var(--primary-color)] mb-3 flex items-center">
                    <Hand className="w-5 h-5 mr-2" />
                    Hands-on Activities
                  </h4>
                  <ul className="space-y-2">
                    {currentSection.activities.map((activity, index) => (
                      <li key={index} className="text-sm text-[var(--secondary-color)]">
                        • {activity}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="flex justify-between items-center">
              <button
                onClick={previousSection}
                disabled={currentSectionIndex === 0}
                className="flex items-center px-6 py-3 bg-[var(--card)] border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-5 h-5 mr-2" />
                Previous
              </button>

              <span className="text-[var(--secondary-color)]">
                Section {currentSectionIndex + 1} of {lesson.sections.length}
              </span>

              <button
                onClick={nextSection}
                disabled={currentSectionIndex === lesson.sections.length - 1}
                className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
                <ArrowLeft className="w-5 h-5 ml-2 rotate-180" />
              </button>
            </div>

            {/* Generated Images Gallery */}
            {(lesson as any).generatedImages && (lesson as any).generatedImages.length > 0 && (
              <div className="mt-8 bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Eye className="w-5 h-5 mr-2" />
                  Visual Learning Gallery
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(lesson as any).generatedImages.map((image: any, index: number) => (
                    <div key={index} className="bg-[var(--muted)] rounded-lg p-3 border border-[var(--border)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.imageUrl}
                        alt={image.description}
                        className="w-full h-40 object-contain rounded-lg mb-2 cursor-pointer hover:scale-105 transition-transform"
                        loading="lazy"
                        onClick={() => window.open(image.imageUrl, '_blank')}
                      />
                      <p className="text-xs text-[var(--secondary-color)] text-center">
                        {image.description}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[var(--secondary-color)] mt-4 text-center">
                  Click on any image to view it in full size
                </p>
              </div>
            )}

            {/* Completion Message */}
            {currentSectionIndex === lesson.sections.length - 1 && (
              <div className="mt-8 bg-green-50 border border-green-200 rounded-lg p-6 text-center">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-green-800 mb-2">
                  Lesson Complete!
                </h3>
                <p className="text-green-700 mb-4">
                  Great job completing this lesson on {lesson.topic}.
                </p>
                <div className="space-y-2">
                  <h4 className="font-medium text-green-800">Next Steps:</h4>
                  {lesson.nextSteps.map((step, index) => (
                    <p key={index} className="text-sm text-green-700">• {step}</p>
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
      <Header title="Create AI Lesson" />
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
              <BookOpen className="w-8 h-8 text-[var(--glide-blue)]" />
            </div>
            <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-4">
              Create Your AI Lesson
            </h1>
            <p className="text-[var(--secondary-color)]">
              Tell us what you want to learn and we&apos;ll create a personalized lesson just for you.
            </p>
          </div>

          {/* Form */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
            <div className="space-y-6">
              {/* Topic Input */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  What would you like to learn about? *
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Photosynthesis, Linear Algebra, World War II..."
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>

              {/* Difficulty Level */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-3">
                  Your current level with this topic
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {difficultyOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setDifficulty(option.value)}
                      className={`p-4 border rounded-lg text-left transition-colors ${
                        difficulty === option.value
                          ? 'border-[var(--glide-blue)] bg-blue-50'
                          : 'border-[var(--border)] hover:border-[var(--border)]'
                      }`}
                    >
                      <div className="font-medium text-[var(--primary-color)]">
                        {option.label}
                      </div>
                      <div className="text-sm text-[var(--secondary-color)]">
                        {option.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Learning Style */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-3">
                  How do you learn best?
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {learningStyleOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setLearningStyle(option.value)}
                      className={`p-4 border rounded-lg text-left transition-colors ${
                        learningStyle === option.value
                          ? 'border-[var(--glide-blue)] bg-blue-50'
                          : 'border-[var(--border)] hover:border-[var(--border)]'
                      }`}
                    >
                      <div className="flex items-center mb-2">
                        {option.icon}
                        <span className="font-medium text-[var(--primary-color)] ml-2">
                          {option.label}
                        </span>
                      </div>
                      <div className="text-sm text-[var(--secondary-color)]">
                        {option.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerateLesson}
                disabled={loading || !topic.trim()}
                className="w-full flex items-center justify-center px-6 py-4 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <Play className="w-5 h-5 mr-2" />
                )}
                Generate My Lesson
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
