'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getSavedPracticeQuizzes } from '@/services/api';
import {
  BookOpen,
  FileText,
  Search,
  Download,
  Loader2,
  Plus,
  Filter,
  HelpCircle,
  Target,
  Clock,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Play,
  Check,
  RotateCcw
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Question {
  id: string;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay';
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  points: number;
}

interface PracticeQuiz {
  id: string;
  title: string;
  description: string;
  questions: Question[];
  totalPoints: number;
  estimatedTime: string;
  topics: string[];
  type: string;
  difficulty: string;
  questionCount: number;
  courseId: string;
  courseName: string;
  documentIds: string[];
  createdAt: string;
  source: string;
}

interface PracticeQuizzesByClass {
  [classId: string]: {
    courseId: string;
    courseName: string;
    practiceQuizzes: PracticeQuiz[];
  };
}

export default function SavedPracticeQuizzes() {
  const { user } = useTypedAuth();
  const router = useRouter();
  const [practiceQuizzesByClass, setPracticeQuizzesByClass] = useState<PracticeQuizzesByClass>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedPracticeQuiz, setSelectedPracticeQuiz] = useState<PracticeQuiz | null>(null);

  // Retake quiz states
  const [isRetaking, setIsRetaking] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (user) {
      loadSavedPracticeQuizzes();
    }
  }, [user]);

  const loadSavedPracticeQuizzes = async () => {
    try {
      setLoading(true);

      const response = await getSavedPracticeQuizzes();

      if ((response as any)?.success && (response as any)?.practiceQuizzes) {
        // Group practice quizzes by class
        const groupedQuizzes: PracticeQuizzesByClass = {};

        (response as any).practiceQuizzes.forEach((quiz: PracticeQuiz) => {
          if (!groupedQuizzes[quiz.courseId]) {
            groupedQuizzes[quiz.courseId] = {
              courseId: quiz.courseId,
              courseName: quiz.courseName,
              practiceQuizzes: []
            };
          }
          groupedQuizzes[quiz.courseId].practiceQuizzes.push(quiz);
        });

        setPracticeQuizzesByClass(groupedQuizzes);
      }
    } catch (error) {
      console.error('Error loading saved practice quizzes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    router.push('/study-center/practice-quiz-maker');
  };

  const getFilteredPracticeQuizzes = () => {
    // Flatten all practice quizzes
    const allQuizzes: PracticeQuiz[] = [];
    Object.values(practiceQuizzesByClass).forEach(classData => {
      allQuizzes.push(...classData.practiceQuizzes);
    });

    // Apply filters
    let filtered = allQuizzes;

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(quiz =>
        quiz.title.toLowerCase().includes(searchLower) ||
        quiz.description.toLowerCase().includes(searchLower) ||
        quiz.courseName.toLowerCase().includes(searchLower) ||
        quiz.topics.some(topic => topic.toLowerCase().includes(searchLower))
      );
    }

    if (selectedType !== 'all') {
      filtered = filtered.filter(quiz => quiz.type === selectedType);
    }

    if (selectedDifficulty !== 'all') {
      filtered = filtered.filter(quiz => quiz.difficulty === selectedDifficulty);
    }

    // Group back by class
    const groupedFiltered: PracticeQuizzesByClass = {};
    filtered.forEach(quiz => {
      if (!groupedFiltered[quiz.courseId]) {
        groupedFiltered[quiz.courseId] = {
          courseId: quiz.courseId,
          courseName: quiz.courseName,
          practiceQuizzes: []
        };
      }
      groupedFiltered[quiz.courseId].practiceQuizzes.push(quiz);
    });

    return groupedFiltered;
  };

  const filteredPracticeQuizzes = getFilteredPracticeQuizzes();
  const totalCount = Object.values(practiceQuizzesByClass).reduce(
    (total, classData) => total + classData.practiceQuizzes.length,
    0
  );

  const quizTypes = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'mixed'];
  const difficulties = ['easy', 'medium', 'hard'];

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'text-green-800 bg-green-100';
      case 'medium': return 'text-yellow-700 bg-yellow-50';
      case 'hard': return 'text-red-800 bg-red-100';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  const getQuestionTypeIcon = (type: string) => {
    switch (type) {
      case 'multiple_choice': return <Target className="w-4 h-4" />;
      case 'true_false': return <BookOpen className="w-4 h-4" />;
      case 'short_answer': return <FileText className="w-4 h-4" />;
      case 'essay': return <FileText className="w-4 h-4" />;
      case 'mixed': return <HelpCircle className="w-4 h-4" />;
      default: return <HelpCircle className="w-4 h-4" />;
    }
  };

  // Retake quiz functions
  const startRetake = () => {
    setIsRetaking(true);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setShowResults(false);
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    setUserAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const nextQuestion = () => {
    if (selectedPracticeQuiz && currentQuestionIndex < selectedPracticeQuiz.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const prevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const finishQuiz = () => {
    setShowResults(true);
  };

  const exitRetake = () => {
    setIsRetaking(false);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setShowResults(false);
  };

  const isAnswerCorrect = (question: Question, userAnswer: string): boolean => {
    if (!userAnswer || userAnswer.trim() === '') return false;
    const correctAnswer = question.correctAnswer.toLowerCase().trim();
    const userAnswerLower = userAnswer.toLowerCase().trim();

    if (question.type === 'multiple_choice' || question.type === 'true_false') {
      return userAnswerLower === correctAnswer ||
             userAnswerLower === correctAnswer.replace(/^[a-d]\.\s*/i, '');
    }
    return userAnswerLower.includes(correctAnswer) || correctAnswer.includes(userAnswerLower);
  };

  const getScore = () => {
    if (!selectedPracticeQuiz) return { correct: 0, total: 0, percentage: 0 };
    let correct = 0;
    selectedPracticeQuiz.questions.forEach(question => {
      if (isAnswerCorrect(question, userAnswers[question.id] || '')) {
        correct++;
      }
    });
    return {
      correct,
      total: selectedPracticeQuiz.questions.length,
      percentage: Math.round((correct / selectedPracticeQuiz.questions.length) * 100)
    };
  };

  if (selectedPracticeQuiz) {
    const currentQuestion = selectedPracticeQuiz.questions[currentQuestionIndex];
    const score = getScore();

    // Retake mode - taking the quiz
    if (isRetaking && !showResults) {
      return (
        <div className="min-h-screen bg-[var(--light-grey)]">
          <Header title={selectedPracticeQuiz.title} />
          <div className="p-4 sm:p-8">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center justify-between mb-6">
                <button
                  onClick={exitRetake}
                  className="flex items-center text-[var(--glide-blue)] hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Exit Quiz
                </button>
                <div className="text-sm text-[var(--secondary-color)]">
                  {Object.keys(userAnswers).length} of {selectedPracticeQuiz.questions.length} answered
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-6">
                <div
                  className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentQuestionIndex + 1) / selectedPracticeQuiz.questions.length) * 100}%` }}
                />
              </div>

              {/* Current Question */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                    Question {currentQuestionIndex + 1} of {selectedPracticeQuiz.questions.length}
                  </h3>
                  <div className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(currentQuestion.difficulty)}`}>
                    {currentQuestion.difficulty}
                  </div>
                </div>

                <h4 className="text-lg font-medium text-[var(--primary-color)] mb-2">
                  {currentQuestion.question}
                </h4>
                <p className="text-sm text-[var(--secondary-color)] mb-4">
                  Topic: {currentQuestion.topic} • {currentQuestion.points} point{currentQuestion.points !== 1 ? 's' : ''}
                </p>

                {/* Answer Input */}
                <div className="space-y-3">
                  {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
                    <div className="space-y-2">
                      {currentQuestion.options.map((option, index) => (
                        <label
                          key={index}
                          className={`flex items-start p-3 border rounded-lg cursor-pointer transition-colors ${
                            userAnswers[currentQuestion.id] === option
                              ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                              : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`question-${currentQuestion.id}`}
                            value={option}
                            checked={userAnswers[currentQuestion.id] === option}
                            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                            className="w-4 h-4 text-[var(--glide-blue)] mt-0.5 flex-shrink-0"
                          />
                          <span className="ml-3 text-[var(--primary-color)]">{option}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {currentQuestion.type === 'true_false' && (
                    <div className="grid grid-cols-2 gap-3">
                      {['True', 'False'].map((option) => (
                        <label
                          key={option}
                          className={`flex items-center justify-center p-4 border rounded-lg cursor-pointer transition-colors ${
                            userAnswers[currentQuestion.id] === option
                              ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                              : 'border-[var(--border)] hover:border-[var(--glide-blue)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`question-${currentQuestion.id}`}
                            value={option}
                            checked={userAnswers[currentQuestion.id] === option}
                            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                            className="w-4 h-4 text-[var(--glide-blue)] mr-2"
                          />
                          <span className="font-medium text-[var(--primary-color)]">{option}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {(currentQuestion.type === 'short_answer' || currentQuestion.type === 'essay') && (
                    <textarea
                      value={userAnswers[currentQuestion.id] || ''}
                      onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                      placeholder="Type your answer here..."
                      rows={currentQuestion.type === 'essay' ? 6 : 3}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                    />
                  )}
                </div>

                {/* Navigation */}
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-[var(--border)]">
                  <button
                    onClick={prevQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="flex items-center px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </button>

                  {currentQuestionIndex === selectedPracticeQuiz.questions.length - 1 ? (
                    <button
                      onClick={finishQuiz}
                      className="flex items-center px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Finish Quiz
                    </button>
                  ) : (
                    <button
                      onClick={nextQuestion}
                      className="flex items-center px-4 py-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Results mode - showing score after retake
    if (isRetaking && showResults) {
      return (
        <div className="min-h-screen bg-[var(--light-grey)]">
          <Header title="Quiz Results" />
          <div className="p-4 sm:p-8">
            <div className="max-w-4xl mx-auto">
              {/* Score Card */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 mb-6 text-center">
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                  {selectedPracticeQuiz.title}
                </h2>
                <div className={`text-6xl font-bold mb-4 ${
                  score.percentage >= 80 ? 'text-green-500' :
                  score.percentage >= 60 ? 'text-yellow-500' : 'text-red-500'
                }`}>
                  {score.percentage}%
                </div>
                <p className="text-[var(--secondary-color)] mb-6">
                  You got {score.correct} out of {score.total} questions correct
                </p>
                <div className="flex items-center justify-center space-x-4">
                  <button
                    onClick={startRetake}
                    className="flex items-center px-6 py-3 border border-[var(--border)] text-[var(--secondary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-5 h-5 mr-2" />
                    Try Again
                  </button>
                  <button
                    onClick={exitRetake}
                    className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                  >
                    View Answers
                  </button>
                </div>
              </div>

              {/* Questions Review */}
              <div className="space-y-4">
                {selectedPracticeQuiz.questions.map((question, index) => {
                  const userAnswer = userAnswers[question.id] || '';
                  const correct = isAnswerCorrect(question, userAnswer);
                  return (
                    <div key={question.id} className={`bg-[var(--card)] rounded-lg shadow-sm border p-4 ${
                      correct ? 'border-green-500/50' : 'border-red-500/50'
                    }`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              correct ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {correct ? 'Correct' : 'Incorrect'}
                            </span>
                          </div>
                          <h4 className="font-medium text-[var(--primary-color)] mb-1">
                            {index + 1}. {question.question}
                          </h4>
                          <p className="text-sm text-[var(--secondary-color)]">
                            Your answer: {userAnswer || '(No answer)'}
                          </p>
                          {!correct && (
                            <p className="text-sm text-green-600 mt-1">
                              Correct answer: {question.correctAnswer}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Review mode - viewing quiz with answers (default)
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title={selectedPracticeQuiz.title} />
        <div className="p-8">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <button
                onClick={() => {
                  setSelectedPracticeQuiz(null);
                  exitRetake();
                }}
                className="flex items-center text-[var(--glide-blue)] hover:text-blue-600 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Practice Quizzes
              </button>
              <div className="flex space-x-2">
                <button
                  onClick={startRetake}
                  className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Take Quiz
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Print
                </button>
              </div>
            </div>

            {/* Quiz Header */}
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                    {selectedPracticeQuiz.title}
                  </h1>
                  <p className="text-[var(--secondary-color)] mb-4">
                    {selectedPracticeQuiz.description}
                  </p>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Clock className="w-4 h-4 mr-1" />
                      {selectedPracticeQuiz.estimatedTime}
                    </div>
                    <div className="flex items-center text-sm text-[var(--secondary-color)]">
                      <Target className="w-4 h-4 mr-1" />
                      {selectedPracticeQuiz.totalPoints} points
                    </div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(selectedPracticeQuiz.difficulty)}`}>
                      {selectedPracticeQuiz.difficulty}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-[var(--secondary-color)]">
                    {selectedPracticeQuiz.courseName}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {new Date(selectedPracticeQuiz.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Questions */}
            <div className="space-y-6">
              {selectedPracticeQuiz.questions.map((question, index) => (
                <div key={question.id} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-start space-x-3">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        {getQuestionTypeIcon(question.type)}
                      </div>
                      <div className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(question.difficulty)}`}>
                        {question.difficulty}
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">
                        {index + 1}. {question.question}
                      </h3>
                      <p className="text-sm text-[var(--secondary-color)] mb-4">
                        Topic: {question.topic} • {question.points} point{question.points !== 1 ? 's' : ''}
                      </p>

                      {/* Options for multiple choice */}
                      {question.type === 'multiple_choice' && question.options && (
                        <div className="space-y-2 mb-4">
                          {question.options.map((option, optionIndex) => (
                            <div key={optionIndex} className="flex items-center p-2 border border-[var(--border)] rounded">
                              <span className="text-[var(--primary-color)]">{option}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Answer */}
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                        <h4 className="font-medium text-green-800 mb-2">Correct Answer:</h4>
                        <p className="text-green-700 mb-2">{question.correctAnswer}</p>
                        <h4 className="font-medium text-green-800 mb-2">Explanation:</h4>
                        <p className="text-green-700">{question.explanation}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Quizzes" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-6xl mx-auto">

          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-[var(--secondary-color)]">
                View and manage your AI-generated practice quizzes ({totalCount} total)
              </p>
            </div>
            <button
              onClick={handleCreateNew}
              className="flex items-center px-6 py-3 bg-[var(--card)] border border-[var(--border)] text-[var(--primary-color)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create New Practice Quiz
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
                    placeholder="Search practice quizzes..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                  <select
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    className="pl-10 pr-8 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] cursor-pointer"
                  >
                    <option value="all">All Types</option>
                    {quizTypes.map(type => (
                      <option key={type} value={type}>
                        {type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                  className="px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent appearance-none bg-[var(--card)] cursor-pointer"
                >
                  <option value="all">All Difficulties</option>
                  {difficulties.map(difficulty => (
                    <option key={difficulty} value={difficulty}>
                      {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Practice Quizzes List */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
              <span className="ml-2 text-[var(--secondary-color)]">Loading practice quizzes...</span>
            </div>
          ) : Object.keys(filteredPracticeQuizzes).length === 0 ? (
            <div className="text-center py-12">
              <HelpCircle className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-4" />
              <p className="text-[var(--secondary-color)] mb-4">
                {searchTerm || selectedType !== 'all' || selectedDifficulty !== 'all'
                  ? 'No practice quizzes found matching your filters'
                  : 'No practice quizzes found'
                }
              </p>
              <button
                onClick={handleCreateNew}
                className="flex items-center mx-auto px-6 py-3 bg-[var(--card)] border border-[var(--border)] text-[var(--primary-color)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
              >
                <Plus className="w-5 h-5 mr-2" />
                Create Your First Practice Quiz
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(filteredPracticeQuizzes).map(([classId, classData]) => (
                <div key={classId} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                  <div className="p-6 border-b border-[var(--border)]">
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                      {classData.courseName}
                    </h3>
                    <p className="text-sm text-[var(--secondary-color)]">
                      {classData.practiceQuizzes.length} practice quiz{classData.practiceQuizzes.length !== 1 ? 'es' : ''}
                    </p>
                  </div>

                  <div className="p-6 space-y-4">
                    {classData.practiceQuizzes.map((quiz) => (
                      <div
                        key={quiz.id}
                        onClick={() => setSelectedPracticeQuiz(quiz)}
                        className="p-4 border border-[var(--border)] rounded-lg hover:border-[var(--glide-blue)] hover:bg-[var(--muted)] cursor-pointer transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-medium text-[var(--primary-color)]">
                                {quiz.title}
                              </h4>
                              <div className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(quiz.difficulty)}`}>
                                {quiz.difficulty}
                              </div>
                            </div>
                            <p className="text-sm text-[var(--secondary-color)] mb-2">
                              {quiz.description}
                            </p>
                            <div className="flex items-center space-x-4 text-xs text-[var(--text-secondary)]">
                              <span className="flex items-center">
                                <HelpCircle className="w-3 h-3 mr-1" />
                                {quiz.questions.length} questions
                              </span>
                              <span className="flex items-center">
                                <Clock className="w-3 h-3 mr-1" />
                                {quiz.estimatedTime}
                              </span>
                              <span className="flex items-center">
                                <Target className="w-3 h-3 mr-1" />
                                {quiz.totalPoints} points
                              </span>
                              <span>
                                {quiz.type.replace('_', ' ')}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-[var(--text-secondary)]">
                              {new Date(quiz.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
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
