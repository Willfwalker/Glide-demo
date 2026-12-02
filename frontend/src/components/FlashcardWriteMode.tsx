'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  CheckCircle,
  XCircle,
  RotateCcw,
  Shuffle,
  X,
  ArrowRight,
  Keyboard
} from 'lucide-react';
import { useCustomAnalytics } from '@/hooks/useCustomAnalytics';
import { recordBatchStudyResults, type Flashcard } from '@/services/flashcardSetsService';

interface FlashcardWriteModeProps {
  flashcards: Flashcard[];
  courseName: string;
  setId?: string;
  userId?: string;
  onClose: () => void;
  onSessionComplete?: () => void;
}

// Fuzzy matching utilities
const normalizeString = (str: string): string => {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, '') // Remove punctuation
    .replace(/\s+/g, ' '); // Normalize whitespace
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

const getSimilarity = (str1: string, str2: string): number => {
  const normalized1 = normalizeString(str1);
  const normalized2 = normalizeString(str2);

  if (normalized1 === normalized2) return 1;

  const distance = levenshteinDistance(normalized1, normalized2);
  const maxLen = Math.max(normalized1.length, normalized2.length);

  if (maxLen === 0) return 1;
  return 1 - distance / maxLen;
};

type AnswerResult = 'correct' | 'close' | 'incorrect' | null;

export const FlashcardWriteMode: React.FC<FlashcardWriteModeProps> = ({
  flashcards,
  courseName,
  setId,
  userId,
  onClose,
  onSessionComplete
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [studyCards, setStudyCards] = useState<Flashcard[]>(flashcards);
  const [userAnswer, setUserAnswer] = useState('');
  const [answerResult, setAnswerResult] = useState<AnswerResult>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [correctPile, setCorrectPile] = useState<Flashcard[]>([]);
  const [incorrectPile, setIncorrectPile] = useState<Flashcard[]>([]);
  const [studyResults, setStudyResults] = useState<Array<{ cardId: string; correct: boolean }>>([]);
  const [sessionStartTime] = useState(Date.now());
  const [showShortcuts, setShowShortcuts] = useState(false);
  const { trackFlashcards } = useCustomAnalytics();
  const inputRef = useRef<HTMLInputElement>(null);

  const currentCard = studyCards[currentIndex];
  const remainingCards = studyCards.length - currentIndex;
  const isSessionComplete = currentIndex >= studyCards.length;

  useEffect(() => {
    setStudyCards(flashcards);
    setCurrentIndex(0);
    setCorrectPile([]);
    setIncorrectPile([]);
    setStudyResults([]);
    setUserAnswer('');
    setAnswerResult(null);
    setShowAnswer(false);
  }, [flashcards]);

  // Focus input when card changes
  useEffect(() => {
    if (!isSessionComplete && !showAnswer && inputRef.current) {
      inputRef.current.focus();
    }
  }, [currentIndex, showAnswer, isSessionComplete]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onClose();
        return;
      }

      // Enter to submit or continue
      if (e.code === 'Enter' && !e.shiftKey) {
        if (showAnswer) {
          handleNextCard();
        } else if (userAnswer.trim()) {
          handleCheckAnswer();
        }
      }

      // Don't capture other keys if typing
      if (e.target instanceof HTMLInputElement) return;

      switch (e.code) {
        case 'KeyR':
          handleRestart();
          break;
        case 'KeyS':
          handleShuffle();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnswer, userAnswer]);

  const handleCheckAnswer = () => {
    if (!currentCard || !userAnswer.trim()) return;

    const similarity = getSimilarity(userAnswer, currentCard.back);

    let result: AnswerResult;
    let isCorrect: boolean;

    if (similarity >= 0.9) {
      result = 'correct';
      isCorrect = true;
    } else if (similarity >= 0.7) {
      result = 'close';
      isCorrect = true; // Close enough counts as correct
    } else {
      result = 'incorrect';
      isCorrect = false;
    }

    setAnswerResult(result);
    setShowAnswer(true);
    setStudyResults(prev => [...prev, { cardId: currentCard.id, correct: isCorrect }]);

    if (isCorrect) {
      setCorrectPile(prev => [...prev, currentCard]);
    } else {
      setIncorrectPile(prev => [...prev, currentCard]);
    }
  };

  const handleNextCard = () => {
    setCurrentIndex(prev => prev + 1);
    setUserAnswer('');
    setAnswerResult(null);
    setShowAnswer(false);
  };

  const handleOverrideCorrect = () => {
    if (!currentCard) return;

    // Move from incorrect to correct
    setIncorrectPile(prev => prev.filter(c => c.id !== currentCard.id));
    setCorrectPile(prev => [...prev, currentCard]);

    // Update study result
    setStudyResults(prev =>
      prev.map(r => r.cardId === currentCard.id ? { ...r, correct: true } : r)
    );
  };

  const handleShuffle = () => {
    const shuffled = [...flashcards].sort(() => Math.random() - 0.5);
    setStudyCards(shuffled);
    setCurrentIndex(0);
    setCorrectPile([]);
    setIncorrectPile([]);
    setStudyResults([]);
    setUserAnswer('');
    setAnswerResult(null);
    setShowAnswer(false);
  };

  const handleRestart = () => {
    setStudyCards(flashcards);
    setCurrentIndex(0);
    setCorrectPile([]);
    setIncorrectPile([]);
    setStudyResults([]);
    setUserAnswer('');
    setAnswerResult(null);
    setShowAnswer(false);
  };

  const handleStudyIncorrect = () => {
    if (incorrectPile.length === 0) return;
    setStudyCards(incorrectPile);
    setCurrentIndex(0);
    setCorrectPile([]);
    setIncorrectPile([]);
    setUserAnswer('');
    setAnswerResult(null);
    setShowAnswer(false);
  };

  const handleSessionComplete = async () => {
    const duration = Date.now() - sessionStartTime;
    trackFlashcards(studyCards.length, duration);

    if (setId && userId && studyResults.length > 0) {
      try {
        await recordBatchStudyResults(userId, setId, studyResults);
      } catch (error) {
        console.error('[FlashcardWriteMode] Failed to save study results:', error);
      }
    }

    onSessionComplete?.();
    onClose();
  };

  // Session complete screen
  if (isSessionComplete) {
    const accuracy = studyCards.length > 0
      ? Math.round((correctPile.length / studyCards.length) * 100)
      : 0;

    return (
      <div className="min-h-screen bg-[var(--card)] flex flex-col">
        <div className="p-4">
          <button
            onClick={onClose}
            className="p-2 -ml-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6">
          <div className="text-center max-w-sm">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>

            <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-2">
              Write Mode Complete!
            </h2>

            <p className="text-[var(--text-secondary)] mb-2">
              You answered {studyCards.length} cards
            </p>
            <p className="text-2xl font-bold text-[var(--glide-blue)] mb-8">
              {accuracy}% Accuracy
            </p>

            <div className="flex justify-center gap-8 mb-8">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-500">{correctPile.length}</div>
                <div className="text-sm text-[var(--text-secondary)]">Correct</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-500">{incorrectPile.length}</div>
                <div className="text-sm text-[var(--text-secondary)]">Incorrect</div>
              </div>
            </div>

            <div className="space-y-3">
              {incorrectPile.length > 0 && (
                <button
                  onClick={handleStudyIncorrect}
                  className="w-full py-3 px-6 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors"
                >
                  Practice {incorrectPile.length} missed cards
                </button>
              )}

              <button
                onClick={handleRestart}
                className="w-full py-3 px-6 bg-[var(--muted)] text-[var(--text-primary)] font-semibold rounded-xl hover:bg-[var(--muted)] transition-colors"
              >
                Start over
              </button>

              <button
                onClick={handleSessionComplete}
                className="w-full py-3 px-6 text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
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
          <div className="text-xs text-[var(--text-secondary)]">{remainingCards} left • Write Mode</div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowShortcuts(!showShortcuts)}
            className={`p-2 transition-colors ${showShortcuts ? 'text-[var(--glide-blue)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-secondary)]'}`}
            title="Keyboard shortcuts"
          >
            <Keyboard className="w-5 h-5" />
          </button>
          <button
            onClick={handleShuffle}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
            title="Shuffle (S)"
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            onClick={handleRestart}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors"
            title="Restart (R)"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Keyboard shortcuts */}
      {showShortcuts && (
        <div className="bg-gray-900 text-white text-xs p-3 mx-4 mt-2 rounded-lg">
          <div className="grid grid-cols-2 gap-2">
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Enter</kbd> Submit / Next</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">S</kbd> Shuffle</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">R</kbd> Restart</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Esc</kbd> Close</div>
          </div>
        </div>
      )}

      {/* Progress bar */}
      <div className="px-4 pt-4">
        <div className="h-2 bg-[var(--muted)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--glide-blue)] transition-all duration-300"
            style={{ width: `${(currentIndex / studyCards.length) * 100}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-[var(--text-secondary)] mt-1">
          <span>{currentIndex} / {studyCards.length}</span>
          <span className="flex gap-3">
            <span className="text-green-500">{correctPile.length} ✓</span>
            <span className="text-red-500">{incorrectPile.length} ✗</span>
          </span>
        </div>
      </div>

      {/* Card area */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-lg">
          {/* Question card */}
          <div className="bg-[var(--card)] rounded-2xl shadow-lg border border-[var(--border)] p-8 mb-6">
            <p className="text-sm text-[var(--text-secondary)] mb-2">Term</p>
            <p className="text-xl font-medium text-[var(--text-primary)] text-center">
              {currentCard?.front}
            </p>
          </div>

          {/* Answer input */}
          {!showAnswer ? (
            <div className="space-y-4">
              <input
                ref={inputRef}
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Type your answer..."
                className="w-full px-4 py-4 text-lg border-2 border-[var(--border)] rounded-xl focus:border-[var(--glide-blue)] focus:ring-0 outline-none transition-colors"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
              />
              <button
                onClick={handleCheckAnswer}
                disabled={!userAnswer.trim()}
                className="w-full py-4 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Check Answer
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Result feedback */}
              <div className={`p-4 rounded-xl ${
                answerResult === 'correct'
                  ? 'bg-green-50 border-2 border-green-200'
                  : answerResult === 'close'
                  ? 'bg-yellow-50 border-2 border-yellow-200'
                  : 'bg-red-50 border-2 border-red-200'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  {answerResult === 'correct' ? (
                    <>
                      <CheckCircle className="w-5 h-5 text-green-500" />
                      <span className="font-semibold text-green-700">Correct!</span>
                    </>
                  ) : answerResult === 'close' ? (
                    <>
                      <CheckCircle className="w-5 h-5 text-yellow-500" />
                      <span className="font-semibold text-yellow-700">Close enough!</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 text-red-500" />
                      <span className="font-semibold text-red-700">Not quite</span>
                    </>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-[var(--text-secondary)]">Your answer: </span>
                    <span className={answerResult === 'incorrect' ? 'text-red-600 line-through' : 'text-green-600'}>
                      {userAnswer}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)]">Correct answer: </span>
                    <span className="text-[var(--text-primary)] font-medium">{currentCard?.back}</span>
                  </div>
                </div>

                {answerResult === 'incorrect' && (
                  <button
                    onClick={handleOverrideCorrect}
                    className="mt-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
                  >
                    Override: I was right
                  </button>
                )}
              </div>

              <button
                onClick={handleNextCard}
                className="w-full py-4 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
              >
                Continue
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
