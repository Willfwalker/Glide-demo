'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '../../../components/Breadcrumb';
import {
  BookOpen,
  Brain,
  MessageCircle,
  Map,
  Play,
  Save,
  Lightbulb,
  Target,
  Clock,
  Star
} from 'lucide-react';

export default function LearnPage() {
  const router = useRouter();

  const learningModes = [
    {
      id: 'lesson' as const,
      title: 'AI Lesson',
      description: 'Get a comprehensive lesson on any topic with explanations, examples, and interactive content.',
      icon: <BookOpen className="w-8 h-8" />,
      iconBgColor: '#e8f5e8',
      iconColor: '#2e7d32',
      features: [
        'Personalized explanations',
        'YouTube video recommendations',
        'Interactive examples',
        'Progress tracking'
      ]
    },
    {
      id: 'question' as const,
      title: 'Ask Questions',
      description: 'Get instant answers and clarifications on any topic with detailed explanations.',
      icon: <MessageCircle className="w-8 h-8" />,
      iconBgColor: '#e3f2fd',
      iconColor: '#1976d2',
      features: [
        'Instant Q&A',
        'Step-by-step explanations',
        'Related concepts',
        'Follow-up suggestions'
      ]
    },
    {
      id: 'path' as const,
      title: 'Learning Path',
      description: 'Create a personalized learning journey with structured milestones and assessments.',
      icon: <Map className="w-8 h-8" />,
      iconBgColor: '#fff3e0',
      iconColor: '#f57c00',
      features: [
        'Structured curriculum',
        'Milestone tracking',
        'Time estimation',
        'Resource recommendations'
      ]
    }
  ];

  const handleModeSelect = (mode: 'lesson' | 'question' | 'path') => {
    switch (mode) {
      case 'lesson':
        router.push('/study-center/learn/lesson');
        break;
      case 'question':
        router.push('/study-center/learn/question');
        break;
      case 'path':
        router.push('/study-center/learn/path');
        break;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Learn" />
      <Breadcrumb />

      <div className="p-8">
        <div className="max-w-6xl mx-auto">

          {/* Header Section */}
          <div className="text-center mb-12">
            <div className="flex items-center justify-center mb-4">
              <div className="p-4 bg-[var(--glide-blue)] bg-opacity-10 rounded-full">
                <Brain className="w-12 h-12 text-[var(--glide-blue)]" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-[var(--primary-color)] mb-4">
              AI-Powered Learning
            </h1>
            <p className="text-xl text-[var(--secondary-color)] max-w-3xl mx-auto">
              Experience personalized education with AI-guided lessons, instant Q&A, and structured learning paths 
              tailored to your learning style and pace.
            </p>
          </div>

          {/* Learning Modes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            {learningModes.map((mode) => (
              <div
                key={mode.id}
                className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8 transition-all duration-200 hover:shadow-lg hover:border-[var(--glide-blue)] cursor-pointer group"
                onClick={() => handleModeSelect(mode.id)}
              >
                <div className="text-center mb-6">
                  <div
                    className="inline-flex p-4 rounded-xl mb-4 group-hover:scale-110 transition-transform duration-200"
                    style={{
                      backgroundColor: mode.iconBgColor,
                      color: mode.iconColor
                    }}
                  >
                    {mode.icon}
                  </div>
                  <h3 className="text-2xl font-bold text-[var(--primary-color)] mb-3">
                    {mode.title}
                  </h3>
                  <p className="text-[var(--secondary-color)] leading-relaxed">
                    {mode.description}
                  </p>
                </div>

                <div className="space-y-3">
                  {mode.features.map((feature, index) => (
                    <div key={index} className="flex items-center text-sm text-[var(--secondary-color)]">
                      <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full mr-3 flex-shrink-0"></div>
                      {feature}
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-[var(--border)]">
                  <button className="w-full flex items-center justify-center px-4 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors group-hover:bg-blue-600">
                    <Play className="w-5 h-5 mr-2" />
                    Start Learning
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Features Section */}
          <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8">
            <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-6 text-center">
              Why Choose AI-Powered Learning?
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="text-center">
                <div className="inline-flex p-3 bg-green-100 rounded-lg mb-4">
                  <Lightbulb className="w-6 h-6 text-green-600" />
                </div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                  Adaptive Learning
                </h3>
                <p className="text-sm text-[var(--secondary-color)]">
                  Content adapts to your learning style and pace
                </p>
              </div>

              <div className="text-center">
                <div className="inline-flex p-3 bg-blue-100 rounded-lg mb-4">
                  <Target className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                  Personalized
                </h3>
                <p className="text-sm text-[var(--secondary-color)]">
                  Tailored explanations and examples for you
                </p>
              </div>

              <div className="text-center">
                <div className="inline-flex p-3 bg-orange-100 rounded-lg mb-4">
                  <Clock className="w-6 h-6 text-orange-600 dark:text-orange-300" />
                </div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                  Instant Feedback
                </h3>
                <p className="text-sm text-[var(--secondary-color)]">
                  Get immediate answers and clarifications
                </p>
              </div>

              <div className="text-center">
                <div className="inline-flex p-3 bg-purple-100 rounded-lg mb-4">
                  <Star className="w-6 h-6 text-purple-600" />
                </div>
                <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                  Progress Tracking
                </h3>
                <p className="text-sm text-[var(--secondary-color)]">
                  Monitor your learning journey and achievements
                </p>
              </div>
            </div>
          </div>

          {/* Quick Access Section */}
          <div className="mt-8 text-center">
            <p className="text-[var(--secondary-color)] mb-4">
              Quick access to your learning history
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <button
                onClick={() => router.push('/study-center/learn/saved-lessons')}
                className="flex items-center px-6 py-3 bg-[var(--card)] border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] transition-colors"
              >
                <Save className="w-5 h-5 mr-2 text-[var(--secondary-color)]" />
                Saved Lessons
              </button>
              <button
                onClick={() => router.push('/study-center/learn/saved-paths')}
                className="flex items-center px-6 py-3 bg-[var(--card)] border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] transition-colors"
              >
                <Map className="w-5 h-5 mr-2 text-[var(--secondary-color)]" />
                Learning Paths
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
