'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  X,
  RotateCcw,
  Clock,
  Trophy
} from 'lucide-react';
import { useCustomAnalytics } from '@/hooks/useCustomAnalytics';
import { recordBatchStudyResults, type Flashcard } from '@/services/flashcardSetsService';

interface FlashcardTestModeProps {
  flashcards: Flashcard[];
  courseName: string;
  setId?: string;
  userId?: string;
  onClose: () => void;
  onSessionComplete?: () => void;
}

type QuestionType = 'multiple_choice' | 'true_false' | 'written';

interface TestQuestion {
  id: string;
  card: Flashcard;
  type: QuestionType;
  question: string;
  correctAnswer: string;
  options?: string[];
  userAnswer?: string;
  isCorrect?: boolean;
}

// Fuzzy matching for written answers
const normalizeString = (str: string): string => {
  return str.toLowerCase().trim().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ');
};

const levenshteinDistance = (str1: string, str2: string): number => {
  const m = str1.length;
  const n = str2.length;
  const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }

  return dp[m][n];
};

const checkWrittenAnswer = (userAnswer: string, correctAnswer: string): boolean => {
  const normalized1 = normalizeString(userAnswer);
  const normalized2 = normalizeString(correctAnswer);

  if (normalized1 === normalized2) return true;

  const distance = levenshteinDistance(normalized1, normalized2);
  const maxLen = Math.max(normalized1.length, normalized2.length);
  const similarity = maxLen === 0 ? 1 : 1 - distance / maxLen;

  return similarity >= 0.75;
};

export const FlashcardTestMode: React.FC<FlashcardTestModeProps> = ({
  flashcards,
  courseName,
  setId,
  userId,
  onClose,
  onSessionComplete
}) => {
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [startTime] = useState(Date.now());
  const [endTime, setEndTime] = useState<number | null>(null);
  const { trackFlashcards } = useCustomAnalytics();

  // Generate test questions on mount
  useEffect(() => {
    if (flashcards.length === 0) return;

    const shuffledCards = [...flashcards].sort(() => Math.random() - 0.5);
    const generatedQuestions: TestQuestion[] = [];

    shuffledCards.forEach((card, index) => {
      // Determine question type based on card count and position
      let type: QuestionType;
      if (flashcards.length >= 4) {
        // Mix of question types
        const typeIndex = index % 3;
        type = typeIndex === 0 ? 'multiple_choice' : typeIndex === 1 ? 'true_false' : 'written';
      } else {
        // Not enough cards for MC, use written and T/F
        type = index % 2 === 0 ? 'written' : 'true_false';
      }

      const question: TestQuestion = {
        id: `q-${card.id}-${index}`,
        card,
        type,
        question: card.front,
        correctAnswer: card.back
      };

      // Generate options for multiple choice
      if (type === 'multiple_choice') {
        const wrongAnswers = flashcards
          .filter(c => c.id !== card.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3)
          .map(c => c.back);

        const allOptions = [card.back, ...wrongAnswers].sort(() => Math.random() - 0.5);
        question.options = allOptions;
      }

      // Generate T/F statement
      if (type === 'true_false') {
        const isTrue = Math.random() > 0.5;
        if (isTrue) {
          question.question = `"${card.front}" means "${card.back}"`;
          question.correctAnswer = 'true';
        } else {
          // Pick a wrong answer
          const wrongCard = flashcards.find(c => c.id !== card.id);
          if (wrongCard) {
            question.question = `"${card.front}" means "${wrongCard.back}"`;
            question.correctAnswer = 'false';
          } else {
            question.question = `"${card.front}" means "${card.back}"`;
            question.correctAnswer = 'true';
          }
        }
        question.options = ['true', 'false'];
      }

      generatedQuestions.push(question);
    });

    setQuestions(generatedQuestions);
  }, [flashcards]);

  const currentQuestion = questions[currentIndex];

  const handleAnswer = (answer: string) => {
    if (isSubmitted) return;

    setQuestions(prev => prev.map((q, i) =>
      i === currentIndex ? { ...q, userAnswer: answer } : q
    ));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const handleSubmitTest = async () => {
    // Grade all questions
    const gradedQuestions = questions.map(q => {
      let isCorrect = false;

      if (q.type === 'multiple_choice' || q.type === 'true_false') {
        isCorrect = q.userAnswer?.toLowerCase() === q.correctAnswer.toLowerCase();
      } else if (q.type === 'written') {
        isCorrect = q.userAnswer ? checkWrittenAnswer(q.userAnswer, q.correctAnswer) : false;
      }

      return { ...q, isCorrect };
    });

    setQuestions(gradedQuestions);
    setIsSubmitted(true);
    setShowResults(true);
    setEndTime(Date.now());

    // Save study results
    const studyResults = gradedQuestions.map(q => ({
      cardId: q.card.id,
      correct: q.isCorrect || false
    }));

    const duration = Date.now() - startTime;
    trackFlashcards(questions.length, duration);

    if (setId && userId && studyResults.length > 0) {
      try {
        await recordBatchStudyResults(userId, setId, studyResults);
      } catch (error) {
        console.error('[FlashcardTestMode] Failed to save study results:', error);
      }
    }
  };

  const handleRetake = () => {
    // Re-generate questions
    const shuffledCards = [...flashcards].sort(() => Math.random() - 0.5);
    const generatedQuestions: TestQuestion[] = [];

    shuffledCards.forEach((card, index) => {
      let type: QuestionType;
      if (flashcards.length >= 4) {
        const typeIndex = index % 3;
        type = typeIndex === 0 ? 'multiple_choice' : typeIndex === 1 ? 'true_false' : 'written';
      } else {
        type = index % 2 === 0 ? 'written' : 'true_false';
      }

      const question: TestQuestion = {
        id: `q-${card.id}-${index}-${Date.now()}`,
        card,
        type,
        question: card.front,
        correctAnswer: card.back
      };

      if (type === 'multiple_choice') {
        const wrongAnswers = flashcards
          .filter(c => c.id !== card.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3)
          .map(c => c.back);

        question.options = [card.back, ...wrongAnswers].sort(() => Math.random() - 0.5);
      }

      if (type === 'true_false') {
        const isTrue = Math.random() > 0.5;
        if (isTrue) {
          question.question = `"${card.front}" means "${card.back}"`;
          question.correctAnswer = 'true';
        } else {
          const wrongCard = flashcards.find(c => c.id !== card.id);
          if (wrongCard) {
            question.question = `"${card.front}" means "${wrongCard.back}"`;
            question.correctAnswer = 'false';
          } else {
            question.question = `"${card.front}" means "${card.back}"`;
            question.correctAnswer = 'true';
          }
        }
        question.options = ['true', 'false'];
      }

      generatedQuestions.push(question);
    });

    setQuestions(generatedQuestions);
    setCurrentIndex(0);
    setIsSubmitted(false);
    setShowResults(false);
  };

  const handleDone = () => {
    onSessionComplete?.();
    onClose();
  };

  // Calculate results
  const results = useMemo(() => {
    const correct = questions.filter(q => q.isCorrect).length;
    const total = questions.length;
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
    const timeTaken = endTime ? Math.round((endTime - startTime) / 1000) : 0;

    return { correct, total, percentage, timeTaken };
  }, [questions, endTime, startTime]);

  const answeredCount = questions.filter(q => q.userAnswer !== undefined).length;

  // Results screen
  if (showResults) {
    const incorrectQuestions = questions.filter(q => !q.isCorrect);

    return (
      <div className="min-h-screen bg-[var(--card)]">
        {/* Header */}
        <div className="p-4 border-b border-[var(--border)]">
          <button
            onClick={onClose}
            className="p-2 -ml-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="max-w-2xl mx-auto p-6">
          {/* Score card */}
          <div className="text-center mb-8">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4 ${
              results.percentage >= 80 ? 'bg-green-100' :
              results.percentage >= 60 ? 'bg-yellow-100' : 'bg-red-100'
            }`}>
              <Trophy className={`w-12 h-12 ${
                results.percentage >= 80 ? 'text-green-500' :
                results.percentage >= 60 ? 'text-yellow-500' : 'text-red-500'
              }`} />
            </div>

            <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
              {results.percentage}%
            </h2>
            <p className="text-[var(--text-secondary)] mb-4">
              {results.correct} of {results.total} correct
            </p>

            <div className="flex items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
              <Clock className="w-4 h-4" />
              <span>
                {Math.floor(results.timeTaken / 60)}:{(results.timeTaken % 60).toString().padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Question review */}
          {incorrectQuestions.length > 0 && (
            <div className="mb-8">
              <h3 className="font-semibold text-[var(--text-primary)] mb-4">
                Review incorrect answers ({incorrectQuestions.length})
              </h3>
              <div className="space-y-4">
                {incorrectQuestions.map((q) => (
                  <div key={q.id} className="bg-red-50 border border-red-100 rounded-xl p-4">
                    <p className="font-medium text-[var(--text-primary)] mb-2">{q.card.front}</p>
                    <div className="text-sm space-y-1">
                      <p className="text-red-600">
                        Your answer: {q.userAnswer || '(no answer)'}
                      </p>
                      <p className="text-green-600">
                        Correct: {q.type === 'true_false' ? (q.correctAnswer === 'true' ? 'True' : 'False') : q.card.back}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-3">
            <button
              onClick={handleRetake}
              className="w-full py-3 px-6 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Retake Test
            </button>
            <button
              onClick={handleDone}
              className="w-full py-3 px-6 bg-[var(--muted)] text-[var(--text-primary)] font-semibold rounded-xl hover:bg-[var(--muted)] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-[var(--muted)] flex items-center justify-center">
        <p className="text-[var(--text-secondary)]">Loading test...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--muted)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-[var(--card)] border-b border-[var(--border)]">
        <button
          onClick={onClose}
          className="p-2 -ml-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="text-center">
          <div className="font-semibold text-[var(--text-primary)]">{courseName}</div>
          <div className="text-xs text-[var(--text-secondary)]">Test Mode</div>
        </div>

        <div className="w-10" /> {/* Spacer */}
      </div>

      {/* Progress */}
      <div className="px-4 pt-4 bg-[var(--card)]">
        <div className="flex gap-1">
          {questions.map((q, i) => (
            <div
              key={q.id}
              className={`h-2 flex-1 rounded-full transition-colors ${
                i === currentIndex
                  ? 'bg-[var(--glide-blue)]'
                  : q.userAnswer !== undefined
                  ? 'bg-green-400'
                  : 'bg-[var(--muted)]'
              }`}
            />
          ))}
        </div>
        <p className="text-xs text-[var(--text-secondary)] text-center mt-2">
          Question {currentIndex + 1} of {questions.length}
        </p>
      </div>

      {/* Question */}
      <div className="flex-1 p-6">
        <div className="max-w-lg mx-auto">
          {/* Question type badge */}
          <div className="mb-4">
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${
              currentQuestion.type === 'multiple_choice'
                ? 'bg-blue-100 text-blue-700'
                : currentQuestion.type === 'true_false'
                ? 'bg-purple-100 text-purple-700 dark:text-purple-300'
                : 'bg-green-100 text-green-700'
            }`}>
              {currentQuestion.type === 'multiple_choice' ? 'Multiple Choice' :
               currentQuestion.type === 'true_false' ? 'True / False' : 'Written'}
            </span>
          </div>

          {/* Question text */}
          <div className="bg-[var(--card)] rounded-2xl shadow-lg border border-[var(--border)] p-6 mb-6">
            <p className="text-lg font-medium text-[var(--text-primary)]">
              {currentQuestion.question}
            </p>
          </div>

          {/* Answer options */}
          {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
            <div className="space-y-3">
              {currentQuestion.options.map((option, i) => (
                <button
                  key={i}
                  onClick={() => handleAnswer(option)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    currentQuestion.userAnswer === option
                      ? 'border-[var(--glide-blue)] bg-blue-50'
                      : 'border-[var(--border)] hover:border-[var(--border)] bg-[var(--card)]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--muted)] text-[var(--text-secondary)] text-sm font-medium mr-3">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {option}
                </button>
              ))}
            </div>
          )}

          {currentQuestion.type === 'true_false' && (
            <div className="flex gap-4">
              {['true', 'false'].map((option) => (
                <button
                  key={option}
                  onClick={() => handleAnswer(option)}
                  className={`flex-1 p-4 rounded-xl border-2 font-semibold transition-all ${
                    currentQuestion.userAnswer === option
                      ? 'border-[var(--glide-blue)] bg-blue-50 text-[var(--glide-blue)]'
                      : 'border-[var(--border)] hover:border-[var(--border)] bg-[var(--card)] text-[var(--text-primary)]'
                  }`}
                >
                  {option === 'true' ? 'True' : 'False'}
                </button>
              ))}
            </div>
          )}

          {currentQuestion.type === 'written' && (
            <input
              type="text"
              value={currentQuestion.userAnswer || ''}
              onChange={(e) => handleAnswer(e.target.value)}
              placeholder="Type your answer..."
              className="w-full px-4 py-4 text-lg border-2 border-[var(--border)] rounded-xl focus:border-[var(--glide-blue)] focus:ring-0 outline-none transition-colors"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
            />
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="p-4 bg-[var(--card)] border-t border-[var(--border)]">
        <div className="max-w-lg mx-auto flex gap-3">
          <button
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="px-6 py-3 border border-[var(--border)] text-[var(--text-primary)] font-medium rounded-xl hover:bg-[var(--muted)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              onClick={handleNext}
              className="flex-1 py-3 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleSubmitTest}
              disabled={answeredCount < questions.length}
              className="flex-1 py-3 bg-green-500 text-white font-semibold rounded-xl hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Submit Test ({answeredCount}/{questions.length})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
