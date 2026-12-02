'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CardBasedDocumentSelection } from '@/components/shared/CardBasedDocumentSelection';
import { DocumentCreationModal } from '@/components/shared/DocumentCreationModal';
import { CompactStepIndicator } from '@/components/shared/StepIndicator';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import { PracticeQuizFeedbackModal } from '@/components/PracticeQuizFeedbackModal';
import { getAvailableCoursesForPracticeQuizzes, getCourseDocumentsForPracticeQuizzes, generatePracticeQuiz, savePracticeQuiz, generateQuizFeedback, gradeQuestion, uploadFilesToCourse } from '@/services/api';
import {
  BookOpen,
  FileText,
  Sparkles,
  Save,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Check,
  X,
  Eye,
  EyeOff,
  HelpCircle,
  Clock,
  Target,
  ChevronDown,
  Hash,
  BarChart3,
  AlertCircle,
  Flag,
  Lightbulb,
} from 'lucide-react';

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  dueDate?: string;
  points?: number;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}

interface CourseDocuments {
  notes: Document[];
  materials: Document[];
}

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
  totalDocuments?: number;
  documents?: CourseDocuments;
  isExpanded?: boolean;
  isLoading?: boolean;
}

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

type QuizType = 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'mixed';
type Difficulty = 'easy' | 'medium' | 'hard';

export default function PracticeQuizMaker() {
  const { user } = useTypedAuth();
  const [step, setStep] = useState<'select' | 'generate' | 'review'>('select');
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [promptOnly, setPromptOnly] = useState(false);
  const [additionalContext, setAdditionalContext] = useState('');
  const [quizType, setQuizType] = useState<QuizType>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [generatedQuiz, setGeneratedQuiz] = useState<PracticeQuiz | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});

  // Dropdown states
  const [isQuizTypeDropdownOpen, setIsQuizTypeDropdownOpen] = useState(false);
  const [isQuestionCountDropdownOpen, setIsQuestionCountDropdownOpen] = useState(false);
  const [isDifficultyDropdownOpen, setIsDifficultyDropdownOpen] = useState(false);
  const quizTypeDropdownRef = useRef<HTMLDivElement>(null);
  const questionCountDropdownRef = useRef<HTMLDivElement>(null);
  const difficultyDropdownRef = useRef<HTMLDivElement>(null);
  const [questionGrades, setQuestionGrades] = useState<Record<string, boolean>>({});
  const [gradingQuestion, setGradingQuestion] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [feedback, setFeedback] = useState<any>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showDocumentCreationModal, setShowDocumentCreationModal] = useState(false);

  // Step definitions for the indicator
  const steps = [
    {
      number: 1,
      label: 'Select Documents',
      shortLabel: 'Select',
      helper: 'Choose assignments or notes to generate practice questions from.'
    },
    {
      number: 2,
      label: 'Generate Quiz',
      shortLabel: 'Generate',
      helper: 'We build your quiz from the selected documents.'
    },
    {
      number: 3,
      label: 'Review & Save',
      shortLabel: 'Review',
      helper: 'Review questions, tweak anything, and save the quiz.'
    }
  ];

  // Get current step number
  const getCurrentStepNumber = () => {
    switch (step) {
      case 'select': return 1;
      case 'generate': return 2;
      case 'review': return 3;
      default: return 1;
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (quizTypeDropdownRef.current && !quizTypeDropdownRef.current.contains(event.target as Node)) {
        setIsQuizTypeDropdownOpen(false);
      }
      if (questionCountDropdownRef.current && !questionCountDropdownRef.current.contains(event.target as Node)) {
        setIsQuestionCountDropdownOpen(false);
      }
      if (difficultyDropdownRef.current && !difficultyDropdownRef.current.contains(event.target as Node)) {
        setIsDifficultyDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Load available courses
  useEffect(() => {
    if (user) {
      loadAvailableCourses();
    }
  }, [user]);

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      setCoursesError(null);
      const response = await getAvailableCoursesForPracticeQuizzes();
      if ((response as any)?.success) {
        setAvailableCourses((response as any).courses.map((course: any) => ({
          ...course,
          isExpanded: false,
          isLoading: false
        })));
      } else {
        setAvailableCourses([]);
        setCoursesError((response as any)?.error || 'Failed to load courses. Please try again.');
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setAvailableCourses([]);
      const message = error instanceof Error ? error.message : 'Failed to load courses. Please try again.';
      setCoursesError(
        (error as { code?: string })?.code === 'NETWORK_ERROR'
          ? 'AI tools service is unreachable. Make sure the AI tools server is running and try again.'
          : message
      );
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course) return;

    if (course.isExpanded) {
      // Collapse course
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isExpanded: false } : c
      ));
    } else {
      // Expand course and load documents if not already loaded
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: true } : c
      ));

      try {
        const response = await getCourseDocumentsForPracticeQuizzes(courseId);
        if ((response as any)?.success) {
          setAvailableCourses(prev => prev.map(c =>
            c.id === courseId ? {
              ...c,
              documents: (response as any)?.documents,
              totalDocuments: (response as any)?.totalDocuments,
              isExpanded: true,
              isLoading: false
            } : c
          ));
        }
      } catch (error) {
        console.error(`Error loading documents for course ${courseId}:`, error);
        setAvailableCourses(prev => prev.map(c =>
          c.id === courseId ? { ...c, isLoading: false } : c
        ));
      }
    }
  };

  const handleDocumentToggle = (doc: Document) => {
    setSelectedDocs(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [...prev, doc];
      }
    });
  };

  // Removed unused function - was not being called

  const handleFileUpload = async (files: File[], courseId: string) => {
    try {

      // Find course name
      const course = availableCourses.find(c => c.id === courseId);
      const courseName = course?.name || '';

      // Upload files to Google Drive
      const result = await uploadFilesToCourse(files, courseId, courseName);

      if (result.success) {
        // Refresh documents for this course to show newly uploaded files
        await handleCourseExpand(courseId);

        // Auto-select the newly uploaded documents
        if (result.files && result.files.length > 0) {
          const newDocs = result.files.map(file => ({
            id: file.id,
            name: file.name,
            type: file.type as any,
            courseId: file.courseId,
            courseName: file.courseName,
            url: file.url,
            size: file.size,
            contentType: file.mimeType,
            createdDate: file.createdDate
          }));

          // Add new documents to selected documents
          setSelectedDocs(prev => [...prev, ...newDocs]);
        }

        // Show success message
        const successCount = result.files?.length || 0;
        const errorCount = result.errors?.length || 0;

        if (errorCount > 0) {
          alert(`Uploaded ${successCount} of ${files.length} file(s). ${errorCount} file(s) failed.`);
        } else {
          alert(`Successfully uploaded ${successCount} file(s) to ${courseName}!`);
        }
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Error uploading files:', error);
      if (error?.requiresAuth || error?.authUrl || error?.status === 401 || error?.message?.includes('GOOGLE_AUTH_EXPIRED')) {
        setShowGoogleAuthModal(true);
        return;
      }
      alert(`Failed to upload files: ${error.message}`);
    }
  };

  const handleScanNotes = (courseId: string) => {
    // Navigate to OCR scanner with pre-selected course
    window.location.href = `/study-center/ocr-scanner?courseId=${courseId}`;
  };

  const generatePracticeQuizFromDocs = async () => {
    if (!promptOnly && selectedDocs.length === 0) return;
    if (promptOnly && !additionalContext.trim()) return;

    try {
      setLoading(true);
      setStep('generate');

      // Separate OCR docs (inline content) from regular Google Drive docs
      const ocrDocs = promptOnly ? [] : selectedDocs.filter(doc => doc.id.startsWith('ocr_') && doc.content);
      const regularDocs = promptOnly ? [] : selectedDocs.filter(doc => !doc.id.startsWith('ocr_') || !doc.content);
      const documentIds = regularDocs.map(doc => doc.id);
      const inlineDocuments = ocrDocs.map(doc => ({
        id: doc.id,
        name: doc.name,
        content: doc.content,
        type: doc.type,
        courseId: doc.courseId,
        courseName: doc.courseName
      }));

      const response = await generatePracticeQuiz(
        documentIds,
        {
          quizType,
          questionCount,
          difficulty,
          promptOnly,
          additionalContext: additionalContext.trim() || undefined,
          ...(inlineDocuments.length > 0 ? { inlineDocuments } : {})
        }
      );

      if ((response as any)?.success) {
        setGeneratedQuiz((response as any).practiceQuiz);
        setUserAnswers({});
        setQuestionGrades({});
        setCurrentQuestionIndex(0);
        setShowAnswers(false);
        setStep('review');
      } else {
        throw new Error('Failed to generate practice quiz');
      }
    } catch (error) {
      console.error('Error generating practice quiz:', error);
      alert('Failed to generate practice quiz. Please try again.');
      setStep('select');
    } finally {
      setLoading(false);
    }
  };

  const generateFeedbackForQuiz = async () => {
    if (!generatedQuiz) return;

    try {
      setLoadingFeedback(true);

      // Grade any remaining ungraded questions before generating feedback
      await gradeRemainingQuestions();

      const response = await generateQuizFeedback({
        practiceQuiz: generatedQuiz,
        userAnswers,
        preGradedResults: questionGrades
      });

      if ((response as any)?.success) {
        setFeedback((response as any).feedback);
        setShowFeedback(true);
      } else {
        throw new Error('Failed to generate feedback');
      }
    } catch (error) {
      console.error('Error generating feedback:', error);
      alert('Failed to generate feedback. Please try again.');
    } finally {
      setLoadingFeedback(false);
    }
  };

  const gradeRemainingQuestions = async () => {
    if (!generatedQuiz) return;

    const ungradedQuestions = generatedQuiz.questions.filter(question => {
      const userAnswer = userAnswers[question.id];
      return userAnswer && userAnswer.trim() !== '' && !(question.id in questionGrades);
    });

    if (ungradedQuestions.length === 0) return;


    // Grade all remaining questions in parallel
    const gradingPromises = ungradedQuestions.map(async (question) => {
      const userAnswer = userAnswers[question.id];
      await gradeCurrentQuestion(question, userAnswer);
    });

    await Promise.all(gradingPromises);
  };

  const savePracticeQuizToFirebase = async () => {
    if (!generatedQuiz) return;

    try {
      setLoading(true);
      const response = await savePracticeQuiz(generatedQuiz);

      if ((response as any)?.success) {
        alert('Practice quiz saved successfully!');
        // Reset the form
        setStep('select');
        setSelectedDocs([]);
        setGeneratedQuiz(null);
        setCurrentQuestionIndex(0);
        setUserAnswers({});
        setQuestionGrades({});
        setShowAnswers(false);
        setFeedback(null);
        setShowFeedback(false);
      } else {
        throw new Error('Failed to save practice quiz');
      }
    } catch (error) {
      console.error('Error saving practice quiz:', error);
      alert('Failed to save practice quiz. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    setUserAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));

    // Instantly grade MC and T/F so the score updates live
    if (generatedQuiz) {
      const question = generatedQuiz.questions.find(q => q.id === questionId);
      if (question && (question.type === 'multiple_choice' || question.type === 'true_false')) {
        const correct = isAnswerCorrect(question, answer);
        setQuestionGrades(prev => ({ ...prev, [questionId]: correct }));
      }
    }
  };

  const nextQuestion = async () => {
    if (!generatedQuiz || currentQuestionIndex >= generatedQuiz.questions.length - 1) return;

    const currentQuestion = generatedQuiz.questions[currentQuestionIndex];
    const userAnswer = userAnswers[currentQuestion.id];

    // Grade the current question if it has an answer and hasn't been graded yet
    if (userAnswer && userAnswer.trim() !== '' && !(currentQuestion.id in questionGrades)) {
      await gradeCurrentQuestion(currentQuestion, userAnswer);
    }

    setCurrentQuestionIndex(prev => prev + 1);
  };

  const gradeCurrentQuestion = async (question: Question, userAnswer: string) => {
    // Only use AI grading for written questions
    if (question.type === 'short_answer' || question.type === 'essay') {
      try {
        setGradingQuestion(true);

        const response = await gradeQuestion({
          question,
          userAnswer
        }) as { success?: boolean; isCorrect?: boolean };

        if (response?.success && response.isCorrect !== undefined) {
          setQuestionGrades(prev => ({
            ...prev,
            [question.id]: response.isCorrect as boolean
          }));
        }
      } catch (error) {
        console.error('Error grading question:', error);
        // Fallback to local grading
        const isCorrect = isAnswerCorrect(question, userAnswer);
        setQuestionGrades(prev => ({
          ...prev,
          [question.id]: isCorrect
        }));
      } finally {
        setGradingQuestion(false);
      }
    } else {
      // Use local grading for multiple choice and true/false
      const isCorrect = isAnswerCorrect(question, userAnswer);
      setQuestionGrades(prev => ({
        ...prev,
        [question.id]: isCorrect
      }));
    }
  };

  const prevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const isAnswerCorrect = (question: Question, userAnswer: string): boolean => {
    if (!userAnswer || userAnswer.trim() === '') return false;

    const correctAnswer = question.correctAnswer.toLowerCase().trim();
    const userAnswerLower = userAnswer.toLowerCase().trim();

    // For multiple choice and true/false, handle both exact match and option prefix formats
    if (question.type === 'multiple_choice' || question.type === 'true_false') {
      // Direct exact match
      if (userAnswerLower === correctAnswer) {
        return true;
      }

      // Handle case where correctAnswer might have option prefix (e.g., "B. Photosynthesis")
      // Extract the answer text after the option label
      const optionPrefixRegex = /^[a-d]\.\s*/i;
      const cleanCorrectAnswer = correctAnswer.replace(optionPrefixRegex, '');

      // Check if user answer matches the cleaned correct answer
      if (userAnswerLower === cleanCorrectAnswer) {
        return true;
      }

      // Handle case where user answer might have option prefix
      const cleanUserAnswer = userAnswerLower.replace(optionPrefixRegex, '');

      // Check various combinations
      return cleanUserAnswer === correctAnswer ||
             cleanUserAnswer === cleanCorrectAnswer;
    }

    // For short answer and essay, use simple keyword matching
    if (question.type === 'short_answer' || question.type === 'essay') {
      const correctKeywords = correctAnswer.split(/\s+/).filter(word => word.length > 3);
      const userKeywords = userAnswerLower.split(/\s+/);

      const matchCount = correctKeywords.filter(keyword =>
        userKeywords.some(userWord => userWord.includes(keyword) || keyword.includes(userWord))
      ).length;

      // Consider correct if at least 50% of key concepts are mentioned
      return matchCount >= Math.ceil(correctKeywords.length * 0.5);
    }

    return false;
  };

  const getScore = () => {
    if (!generatedQuiz) return { correct: 0, total: 0, percentage: 0 };

    let correct = 0;
    generatedQuiz.questions.forEach(question => {
      const userAnswer = userAnswers[question.id];
      if (userAnswer && isAnswerCorrect(question, userAnswer)) {
        correct++;
      }
    });

    return {
      correct,
      total: generatedQuiz.questions.length,
      percentage: Math.round((correct / generatedQuiz.questions.length) * 100)
    };
  };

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
      case 'true_false': return <Check className="w-4 h-4" />;
      case 'short_answer': return <FileText className="w-4 h-4" />;
      case 'essay': return <BookOpen className="w-4 h-4" />;
      default: return <HelpCircle className="w-4 h-4" />;
    }
  };

  const currentQuestion = generatedQuiz?.questions[currentQuestionIndex];
  const score = getScore();

  const handleCreateDocument = () => {
    setShowDocumentCreationModal(true);
  };

  const handleDocumentCreated = () => {
    // Refresh the available courses to show the new document
    loadAvailableCourses();
  };

  const handleGoogleAuthRequired = () => {
    setShowGoogleAuthModal(true);
  };

  const handleGoogleAuthSuccess = () => {
    // If we were trying to create a document, reopen the modal
    if (showDocumentCreationModal) {
      setShowDocumentCreationModal(true);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Practice Quiz" />
      <Breadcrumb />
      <div className="p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">

          {/* Progress Steps */}
          <CompactStepIndicator
            currentStep={getCurrentStepNumber()}
            steps={steps}
          />

          {/* Step 1: Document Selection */}
          {step === 'select' && (
            <div className="space-y-6">

              {/* Quiz Configuration */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Quiz Configuration
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Quiz Type */}
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Quiz Type
                    </label>
                    <div className="relative" ref={quizTypeDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setIsQuizTypeDropdownOpen(!isQuizTypeDropdownOpen)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] focus:outline-none cursor-pointer transition-all hover:bg-[var(--muted)] hover:border-[var(--border)]"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Sparkles className="w-5 h-5 text-[var(--glide-blue)] flex-shrink-0" />
                          <span className="text-sm text-[var(--primary-color)]">
                            {quizType === 'mixed' && 'Mixed Questions'}
                            {quizType === 'multiple_choice' && 'Multiple Choice'}
                            {quizType === 'true_false' && 'True/False'}
                            {quizType === 'short_answer' && 'Short Answer'}
                            {quizType === 'essay' && 'Essay Questions'}
                          </span>
                        </div>
                        <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform ${isQuizTypeDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Dropdown Menu */}
                      {isQuizTypeDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-80 overflow-y-auto">
                          {[
                            { value: 'mixed', label: 'Mixed Questions' },
                            { value: 'multiple_choice', label: 'Multiple Choice' },
                            { value: 'true_false', label: 'True/False' },
                            { value: 'short_answer', label: 'Short Answer' },
                            { value: 'essay', label: 'Essay Questions' }
                          ].map((option, _index, array) => {
                            const isSelected = quizType === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                  setQuizType(option.value as QuizType);
                                  setIsQuizTypeDropdownOpen(false);
                                }}
                                className={`w-full text-left px-4 py-3 transition-all cursor-pointer ${
                                  _index === 0 ? 'rounded-t-xl' : ''
                                } ${
                                  _index === array.length - 1 ? 'rounded-b-xl' : ''
                                } ${
                                  isSelected
                                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                    : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                                }`}
                              >
                                <span className="text-sm">{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Question Count */}
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Number of Questions
                    </label>
                    <div className="relative" ref={questionCountDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setIsQuestionCountDropdownOpen(!isQuestionCountDropdownOpen)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] focus:outline-none cursor-pointer transition-all hover:bg-[var(--muted)] hover:border-[var(--border)]"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Hash className="w-5 h-5 text-[var(--glide-blue)] flex-shrink-0" />
                          <span className="text-sm text-[var(--primary-color)]">
                            {questionCount} Questions
                          </span>
                        </div>
                        <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform ${isQuestionCountDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Dropdown Menu */}
                      {isQuestionCountDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-80 overflow-y-auto">
                          {[5, 10, 15, 20, 25].map((count, _index, array) => {
                            const isSelected = questionCount === count;
                            return (
                              <button
                                key={count}
                                type="button"
                                onClick={() => {
                                  setQuestionCount(count);
                                  setIsQuestionCountDropdownOpen(false);
                                }}
                                className={`w-full text-left px-4 py-3 transition-all cursor-pointer ${
                                  _index === 0 ? 'rounded-t-xl' : ''
                                } ${
                                  _index === array.length - 1 ? 'rounded-b-xl' : ''
                                } ${
                                  isSelected
                                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                    : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                                }`}
                              >
                                <span className="text-sm">{count} Questions</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Difficulty */}
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Difficulty Level
                    </label>
                    <div className="relative" ref={difficultyDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setIsDifficultyDropdownOpen(!isDifficultyDropdownOpen)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] focus:outline-none cursor-pointer transition-all hover:bg-[var(--muted)] hover:border-[var(--border)]"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <BarChart3 className="w-5 h-5 text-[var(--glide-blue)] flex-shrink-0" />
                          <span className="text-sm text-[var(--primary-color)] capitalize">
                            {difficulty}
                          </span>
                        </div>
                        <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform ${isDifficultyDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Dropdown Menu */}
                      {isDifficultyDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-80 overflow-y-auto">
                          {[
                            { value: 'easy', label: 'Easy' },
                            { value: 'medium', label: 'Medium' },
                            { value: 'hard', label: 'Hard' }
                          ].map((option, _index, array) => {
                            const isSelected = difficulty === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                  setDifficulty(option.value as Difficulty);
                                  setIsDifficultyDropdownOpen(false);
                                }}
                                className={`w-full text-left px-4 py-3 transition-all cursor-pointer ${
                                  _index === 0 ? 'rounded-t-xl' : ''
                                } ${
                                  _index === array.length - 1 ? 'rounded-b-xl' : ''
                                } ${
                                  isSelected
                                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                    : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                                }`}
                              >
                                <span className="text-sm capitalize">{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Document Selection */}
              {coursesError && (
                <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                    <AlertCircle className="mt-0.5 h-4 w-4 text-[var(--text-tertiary)]" />
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">Couldn't load courses</p>
                      <p>{coursesError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={loadAvailableCourses}
                    className="self-start rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--card)] cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
              <CardBasedDocumentSelection
                availableCourses={availableCourses}
                selectedDocs={selectedDocs}
                onDocumentToggle={handleDocumentToggle}
                onCourseExpand={handleCourseExpand}
                loading={loadingDocs}
                onFileUpload={handleFileUpload}
                onScanNotes={handleScanNotes}
                onCreateDocument={handleCreateDocument}
                promptOnly={promptOnly}
                onPromptOnlyChange={setPromptOnly}
                additionalContext={additionalContext}
                onAdditionalContextChange={setAdditionalContext}
              />

              {/* Generate Button */}
              <div className="flex justify-center">
                <button
                  onClick={generatePracticeQuizFromDocs}
                  disabled={promptOnly ? !additionalContext.trim() : selectedDocs.length === 0}
                  className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  {promptOnly ? 'Generate from Prompt' : `Generate Practice Quiz (${selectedDocs.length} documents)`}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Generating */}
          {step === 'generate' && (
            <div className="text-center py-12">
              <div className="mb-6">
                <Loader2 className="w-12 h-12 animate-spin text-[var(--glide-blue)] mx-auto" />
              </div>
              <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                Generating Practice Quiz
              </h2>
              <p className="text-[var(--secondary-color)]">
                AI is analyzing your documents and creating {questionCount} {difficulty} {quizType.replace('_', ' ')} questions...
              </p>
            </div>
          )}

          {/* Step 3: Take Quiz & Review */}
          {step === 'review' && generatedQuiz && (
            <div className="max-w-3xl mx-auto space-y-5">

              {/* ── Top info bar ── */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getDifficultyColor(currentQuestion?.difficulty || generatedQuiz.difficulty)}`}>
                    {currentQuestion?.difficulty || generatedQuiz.difficulty}
                  </span>
                  <span className="text-xs text-[var(--secondary-color)]">
                    {currentQuestion?.topic}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[var(--secondary-color)]">
                    {currentQuestion?.points} pt{(currentQuestion?.points || 0) !== 1 ? 's' : ''}
                  </span>
                  <button
                    onClick={() => setShowAnswers(!showAnswers)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      showAnswers
                        ? 'bg-[var(--glide-blue)] text-white'
                        : 'bg-[var(--muted)] text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
                    }`}
                  >
                    {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showAnswers ? 'Hide' : 'Peek'}
                  </button>
                </div>
              </div>

              {/* ── Question card ── */}
              <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
                {/* Progress bar at top of card */}
                <div className="h-1 bg-[var(--muted)]">
                  <div
                    className="h-1 bg-[var(--glide-blue)] transition-all duration-500 ease-out"
                    style={{ width: `${((currentQuestionIndex + 1) / generatedQuiz.questions.length) * 100}%` }}
                  />
                </div>

                {currentQuestion && (
                  <div className="p-5 sm:p-7">
                    {/* Question counter */}
                    <p className="text-xs font-medium text-[var(--secondary-color)] uppercase tracking-wider mb-3">
                      Question {currentQuestionIndex + 1} of {generatedQuiz.questions.length}
                    </p>

                    {/* Question text */}
                    <h3 className="text-base sm:text-lg font-semibold text-[var(--primary-color)] leading-relaxed mb-6">
                      {currentQuestion.question}
                    </h3>

                    {/* ── Answer options ── */}
                    <div className="space-y-2.5">

                      {/* Multiple Choice */}
                      {currentQuestion.type === 'multiple_choice' && currentQuestion.options?.map((option, index) => {
                        const isSelected = userAnswers[currentQuestion.id] === option;
                        const letter = String.fromCharCode(65 + index);
                        return (
                          <button
                            key={index}
                            onClick={() => handleAnswerChange(currentQuestion.id, option)}
                            className={`w-full flex items-center gap-3.5 p-3.5 sm:p-4 rounded-xl border text-left transition-all cursor-pointer touch-manipulation ${
                              isSelected
                                ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)] shadow-sm'
                                : 'border-[var(--border)] hover:border-[var(--glide-blue-50)] hover:bg-[var(--muted)]'
                            }`}
                          >
                            <span className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold transition-colors ${
                              isSelected
                                ? 'bg-[var(--glide-blue)] text-white'
                                : 'bg-[var(--muted)] text-[var(--secondary-color)]'
                            }`}>
                              {letter}
                            </span>
                            <span className={`text-sm sm:text-[15px] leading-relaxed ${
                              isSelected ? 'text-[var(--primary-color)] font-medium' : 'text-[var(--primary-color)]'
                            }`}>
                              {option}
                            </span>
                          </button>
                        );
                      })}

                      {/* True / False */}
                      {currentQuestion.type === 'true_false' && (
                        <div className="grid grid-cols-2 gap-3">
                          {['True', 'False'].map((option) => {
                            const isSelected = userAnswers[currentQuestion.id] === option;
                            return (
                              <button
                                key={option}
                                onClick={() => handleAnswerChange(currentQuestion.id, option)}
                                className={`flex flex-col items-center justify-center gap-2 p-5 sm:p-6 rounded-xl border font-medium transition-all cursor-pointer touch-manipulation ${
                                  isSelected
                                    ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)] text-[var(--glide-blue)] shadow-sm'
                                    : 'border-[var(--border)] text-[var(--primary-color)] hover:border-[var(--glide-blue-50)] hover:bg-[var(--muted)]'
                                }`}
                              >
                                <span className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'bg-[var(--glide-blue)] text-white'
                                    : 'bg-[var(--muted)] text-[var(--secondary-color)]'
                                }`}>
                                  {option === 'True'
                                    ? <Check className="w-5 h-5" />
                                    : <X className="w-5 h-5" />
                                  }
                                </span>
                                <span className="text-sm sm:text-base">{option}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Short Answer */}
                      {currentQuestion.type === 'short_answer' && (
                        <textarea
                          value={userAnswers[currentQuestion.id] || ''}
                          onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                          placeholder="Type your answer..."
                          rows={3}
                          className="w-full px-4 py-3 border border-[var(--border)] rounded-xl bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--secondary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none text-sm sm:text-base transition-shadow"
                        />
                      )}

                      {/* Essay */}
                      {currentQuestion.type === 'essay' && (
                        <div>
                          <textarea
                            value={userAnswers[currentQuestion.id] || ''}
                            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                            placeholder="Write your response..."
                            rows={6}
                            className="w-full px-4 py-3 border border-[var(--border)] rounded-xl bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--secondary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none text-sm sm:text-base transition-shadow"
                          />
                          <p className="text-xs text-[var(--secondary-color)] mt-2 text-right">
                            {(userAnswers[currentQuestion.id] || '').split(/\s+/).filter(Boolean).length} words
                          </p>
                        </div>
                      )}
                    </div>

                    {/* ── Show answer / explanation ── */}
                    {showAnswers && (
                      <div className="mt-5 flex gap-2.5 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                        <Lightbulb className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <div className="space-y-1.5">
                          <p className="text-sm font-medium text-emerald-800">{currentQuestion.correctAnswer}</p>
                          <p className="text-sm text-emerald-700 leading-relaxed">{currentQuestion.explanation}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Card footer navigation ── */}
                <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-t border-[var(--border)] bg-[var(--muted)]/30">
                  <button
                    onClick={prevQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="flex items-center gap-1 text-sm text-[var(--secondary-color)] hover:text-[var(--primary-color)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer touch-manipulation"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Prev
                  </button>

                  {/* Question dot navigator */}
                  <div className="flex items-center gap-1.5">
                    {generatedQuiz.questions.map((q, i) => {
                      const isAnswered = !!userAnswers[q.id];
                      const isCurrent = i === currentQuestionIndex;
                      const isGraded = q.id in questionGrades;
                      const isCorrect = questionGrades[q.id];
                      return (
                        <button
                          key={q.id}
                          onClick={() => { setCurrentQuestionIndex(i); setShowAnswers(false); }}
                          className={`transition-all cursor-pointer rounded-full ${
                            isCurrent
                              ? isGraded
                                ? isCorrect
                                  ? 'w-6 h-2.5 bg-emerald-500'
                                  : 'w-6 h-2.5 bg-red-400'
                                : 'w-6 h-2.5 bg-[var(--glide-blue)]'
                              : isGraded
                              ? isCorrect
                                ? 'w-2.5 h-2.5 bg-emerald-500'
                                : 'w-2.5 h-2.5 bg-red-400'
                              : isAnswered
                              ? 'w-2.5 h-2.5 bg-[var(--glide-blue-50)]'
                              : 'w-2.5 h-2.5 bg-[var(--border)]'
                          }`}
                          title={`Question ${i + 1}${isGraded ? (isCorrect ? ' ✓' : ' ✗') : ''}`}
                        />
                      );
                    })}
                  </div>

                  {currentQuestionIndex === generatedQuiz.questions.length - 1 ? (
                    <button
                      onClick={generateFeedbackForQuiz}
                      disabled={loadingFeedback}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--glide-blue)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer touch-manipulation"
                    >
                      {loadingFeedback ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span className="hidden sm:inline">Submit</span>
                      <span className="sm:hidden">Done</span>
                    </button>
                  ) : (
                    <button
                      onClick={nextQuestion}
                      disabled={gradingQuestion}
                      className="flex items-center gap-1 text-sm text-[var(--secondary-color)] hover:text-[var(--primary-color)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer touch-manipulation"
                    >
                      {gradingQuestion ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Grading
                        </>
                      ) : (
                        <>
                          Next
                          <ChevronRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* ── Bottom actions ── */}
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => {
                    setStep('select');
                    setSelectedDocs([]);
                    setGeneratedQuiz(null);
                    setCurrentQuestionIndex(0);
                    setUserAnswers({});
                    setQuestionGrades({});
                    setShowAnswers(false);
                    setFeedback(null);
                    setShowFeedback(false);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-sm font-medium text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:border-[var(--glide-blue-50)] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  New Quiz
                </button>

                <div className="flex items-center gap-2 text-xs text-[var(--secondary-color)]">
                  {Object.keys(questionGrades).length > 0 && (
                    <>
                      <span className="font-medium">
                        <span className="text-emerald-600">{Object.values(questionGrades).filter(Boolean).length}</span>
                        <span className="text-[var(--border)]">/</span>
                        <span>{Object.keys(questionGrades).length} correct</span>
                      </span>
                      <span className="text-[var(--border)]">&middot;</span>
                    </>
                  )}
                  <span>{Object.keys(userAnswers).length}/{generatedQuiz.questions.length} answered</span>
                </div>

                <button
                  onClick={savePracticeQuizToFirebase}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--glide-blue)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Google Authentication Modal */}
      <GoogleAuthModal
        isOpen={showGoogleAuthModal}
        onClose={() => setShowGoogleAuthModal(false)}
        onSuccess={handleGoogleAuthSuccess}
        title="Google Authentication Required"
        description="To generate practice quizzes from your Google Docs, please authenticate with Google to allow access to your documents."
      />

      {/* Document Creation Modal */}
      <DocumentCreationModal
        open={showDocumentCreationModal}
        onOpenChange={setShowDocumentCreationModal}
        onDocumentCreated={handleDocumentCreated}
        availableCourses={availableCourses}
        onGoogleAuthRequired={handleGoogleAuthRequired}
        useAIToolsAPI={true}
      />

      {/* Practice Quiz Feedback Modal */}
      <PracticeQuizFeedbackModal
        isOpen={showFeedback}
        onClose={() => setShowFeedback(false)}
        feedback={feedback}
      />
    </div>
  );
}
