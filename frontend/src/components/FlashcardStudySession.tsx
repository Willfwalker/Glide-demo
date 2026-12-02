'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  RotateCcw,
  CheckCircle,
  X,
  Check,
  Shuffle,
  ChevronLeft,
  Keyboard
} from 'lucide-react';
import { useCustomAnalytics } from '@/hooks/useCustomAnalytics';
import { recordBatchStudyResults, type Flashcard } from '@/services/flashcardSetsService';

interface FlashcardStudySessionProps {
  flashcards: Flashcard[];
  courseName: string;
  setId?: string;
  userId?: string;
  onClose: () => void;
  onUpdateFlashcard?: (flashcardId: string, updates: Partial<Flashcard>) => void;
  onSessionComplete?: () => void;
}

export const FlashcardStudySession: React.FC<FlashcardStudySessionProps> = ({
  flashcards,
  courseName,
  setId,
  userId,
  onClose,
  onSessionComplete
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [studyCards, setStudyCards] = useState<Flashcard[]>(flashcards);
  const [reviewAgainPile, setReviewAgainPile] = useState<Flashcard[]>([]);
  const [knownPile, setKnownPile] = useState<Flashcard[]>([]);
  const [sessionStartTime] = useState(Date.now());
  const [studyResults, setStudyResults] = useState<Array<{ cardId: string; correct: boolean }>>([]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const { trackFlashcards } = useCustomAnalytics();

  // Swipe state
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const currentCard = studyCards[currentIndex];
  const remainingCards = studyCards.length - currentIndex;

  useEffect(() => {
    setStudyCards(flashcards);
    setCurrentIndex(0);
    setIsFlipped(false);
    setReviewAgainPile([]);
    setKnownPile([]);
    setStudyResults([]);
  }, [flashcards]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Prevent default for our shortcuts
      if (['Space', 'ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'KeyR', 'KeyS'].includes(e.code)) {
        e.preventDefault();
      }

      switch (e.code) {
        case 'Space':
          // Spacebar: flip card
          if (!isAnimating && currentIndex < studyCards.length) {
            setIsFlipped(prev => !prev);
          }
          break;
        case 'ArrowRight':
        case 'Digit2':
          // Right arrow or 2: Got it (correct)
          if (!isAnimating && currentIndex < studyCards.length) {
            handleSwipe('right');
          }
          break;
        case 'ArrowLeft':
        case 'Digit1':
          // Left arrow or 1: Review again (incorrect)
          if (!isAnimating && currentIndex < studyCards.length) {
            handleSwipe('left');
          }
          break;
        case 'KeyR':
          // R: Restart
          handleRestart();
          break;
        case 'KeyS':
          // S: Shuffle
          handleShuffle();
          break;
        case 'Escape':
          // Escape: Close
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, studyCards.length, isAnimating, isFlipped]);

  // Mouse/Touch handlers
  const handleDragStart = (clientX: number, clientY: number) => {
    if (isAnimating) return;
    setDragStart({ x: clientX, y: clientY });
    setIsDragging(true);
  };

  const handleDragMove = (clientX: number, clientY: number) => {
    if (!dragStart || !isDragging || isAnimating) return;
    const deltaX = clientX - dragStart.x;
    const deltaY = clientY - dragStart.y;
    setDragOffset({ x: deltaX, y: deltaY });
  };

  const handleDragEnd = () => {
    if (!isDragging || isAnimating) return;

    const threshold = 100;

    if (dragOffset.x > threshold) {
      handleSwipe('right');
    } else if (dragOffset.x < -threshold) {
      handleSwipe('left');
    } else {
      setDragOffset({ x: 0, y: 0 });
    }

    setDragStart(null);
    setIsDragging(false);
  };

  const handleSwipe = useCallback((direction: 'left' | 'right') => {
    if (!currentCard || isAnimating) return;

    setIsAnimating(true);
    setExitDirection(direction);

    // Record study result
    const correct = direction === 'right';
    setStudyResults(prev => [...prev, { cardId: currentCard.id, correct }]);

    setTimeout(() => {
      if (direction === 'right') {
        setKnownPile(prev => [...prev, currentCard]);
      } else {
        setReviewAgainPile(prev => [...prev, currentCard]);
      }

      setCurrentIndex(prev => prev + 1);
      setIsFlipped(false);
      setDragOffset({ x: 0, y: 0 });
      setExitDirection(null);
      setIsAnimating(false);
    }, 300);
  }, [currentCard, isAnimating]);

  const handleShuffle = () => {
    const shuffled = [...flashcards].sort(() => Math.random() - 0.5);
    setStudyCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setReviewAgainPile([]);
    setKnownPile([]);
    setStudyResults([]);
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setReviewAgainPile([]);
    setKnownPile([]);
    setStudyCards(flashcards);
    setStudyResults([]);
  };

  const handleStudyReviewPile = () => {
    if (reviewAgainPile.length === 0) return;
    setStudyCards(reviewAgainPile);
    setCurrentIndex(0);
    setIsFlipped(false);
    setReviewAgainPile([]);
    setKnownPile([]);
  };

  const handleSessionComplete = async () => {
    const duration = Date.now() - sessionStartTime;
    trackFlashcards(studyCards.length, duration);

    // Save mastery data if we have setId and userId
    if (setId && userId && studyResults.length > 0) {
      try {
        await recordBatchStudyResults(userId, setId, studyResults);
      } catch (error) {
        console.error('[FlashcardStudySession] Failed to save study results:', error);
      }
    }

    onSessionComplete?.();
    onClose();
  };

  // Calculate card transform based on drag
  const getCardStyle = (index: number) => {
    const isTop = index === currentIndex;
    const offset = index - currentIndex;

    if (offset < 0 || offset > 2) return { display: 'none' };

    let transform = '';
    let opacity = 1;
    const zIndex = 10 - offset;

    if (isTop) {
      const rotation = dragOffset.x * 0.05;
      const exitX = exitDirection === 'right' ? 500 : exitDirection === 'left' ? -500 : 0;

      if (exitDirection) {
        transform = `translateX(${exitX}px) rotate(${exitDirection === 'right' ? 20 : -20}deg)`;
        opacity = 0;
      } else {
        transform = `translateX(${dragOffset.x}px) translateY(${dragOffset.y * 0.3}px) rotate(${rotation}deg)`;
      }
    } else {
      const scale = 1 - offset * 0.05;
      const translateY = offset * 8;
      transform = `translateY(${translateY}px) scale(${scale})`;
      opacity = 1 - offset * 0.2;
    }

    return {
      transform,
      opacity,
      zIndex,
      transition: isDragging && isTop ? 'none' : 'all 0.3s ease-out'
    };
  };

  // Get mastery info for current card
  const getMasteryBadge = (card: Flashcard) => {
    if (card.mastered) {
      return <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded-full">Mastered</span>;
    }
    if (card.correctCount && card.correctCount > 0) {
      return <span className="text-xs bg-yellow-100 text-yellow-600 px-2 py-0.5 rounded-full">{card.correctCount}/2</span>;
    }
    return null;
  };

  // Session complete screen
  if (currentIndex >= studyCards.length) {
    const masteredThisSession = knownPile.filter(c => (c.correctCount || 0) >= 1).length;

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
              Nice work!
            </h2>

            <p className="text-[var(--text-secondary)] mb-8">
              You studied {studyCards.length} cards
            </p>

            {/* Stats */}
            <div className="flex justify-center gap-8 mb-8">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-500">{knownPile.length}</div>
                <div className="text-sm text-[var(--text-secondary)]">Got it</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-500">{reviewAgainPile.length}</div>
                <div className="text-sm text-[var(--text-secondary)]">Review again</div>
              </div>
            </div>

            {/* Mastery progress */}
            {masteredThisSession > 0 && (
              <p className="text-sm text-green-600 mb-6">
                🎯 {masteredThisSession} card{masteredThisSession > 1 ? 's' : ''} closer to mastery!
              </p>
            )}

            {/* Actions */}
            <div className="space-y-3">
              {reviewAgainPile.length > 0 && (
                <button
                  onClick={handleStudyReviewPile}
                  className="w-full py-3 px-6 bg-[var(--glide-blue)] text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors"
                >
                  Study {reviewAgainPile.length} cards again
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

  const swipeIndicatorOpacity = Math.min(Math.abs(dragOffset.x) / 100, 1);
  const isSwipingRight = dragOffset.x > 30;
  const isSwipingLeft = dragOffset.x < -30;

  return (
    <div className="h-screen overflow-hidden bg-[var(--muted)] flex flex-col">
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
          <div className="text-xs text-[var(--text-secondary)]">{remainingCards} left</div>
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

      {/* Keyboard shortcuts tooltip */}
      {showShortcuts && (
        <div className="bg-gray-900 text-white text-xs p-3 mx-4 mt-2 rounded-lg">
          <div className="grid grid-cols-2 gap-2">
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Space</kbd> Flip card</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">←</kbd> / <kbd className="bg-gray-700 px-1.5 py-0.5 rounded">1</kbd> Review again</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">→</kbd> / <kbd className="bg-gray-700 px-1.5 py-0.5 rounded">2</kbd> Got it</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">S</kbd> Shuffle</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">R</kbd> Restart</div>
            <div><kbd className="bg-gray-700 px-1.5 py-0.5 rounded">Esc</kbd> Close</div>
          </div>
        </div>
      )}

      {/* Card stack area */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-hidden">
        <div className="relative w-full max-w-sm h-[400px]">
          {studyCards.slice(currentIndex, currentIndex + 3).map((card, i) => {
            const actualIndex = currentIndex + i;
            const isTopCard = actualIndex === currentIndex;

            return (
              <div
                key={card.id}
                ref={isTopCard ? cardRef : null}
                className="absolute inset-0 cursor-grab active:cursor-grabbing select-none"
                style={getCardStyle(actualIndex)}
                onMouseDown={(e) => isTopCard && handleDragStart(e.clientX, e.clientY)}
                onMouseMove={(e) => isTopCard && handleDragMove(e.clientX, e.clientY)}
                onMouseUp={() => isTopCard && handleDragEnd()}
                onMouseLeave={() => isTopCard && isDragging && handleDragEnd()}
                onTouchStart={(e) => isTopCard && handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchMove={(e) => isTopCard && handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={() => isTopCard && handleDragEnd()}
                onClick={() => isTopCard && !isDragging && setIsFlipped(!isFlipped)}
              >
                {/* Swipe indicators */}
                {isTopCard && (
                  <>
                    <div
                      className="absolute top-6 right-6 px-4 py-2 bg-green-500 text-white font-bold rounded-lg transform rotate-12 z-20 pointer-events-none"
                      style={{
                        opacity: isSwipingRight ? swipeIndicatorOpacity : 0,
                        transition: 'opacity 0.1s'
                      }}
                    >
                      GOT IT
                    </div>
                    <div
                      className="absolute top-6 left-6 px-4 py-2 bg-orange-500 text-white font-bold rounded-lg transform -rotate-12 z-20 pointer-events-none"
                      style={{
                        opacity: isSwipingLeft ? swipeIndicatorOpacity : 0,
                        transition: 'opacity 0.1s'
                      }}
                    >
                      AGAIN
                    </div>
                  </>
                )}

                {/* Card content */}
                <div className="w-full h-full bg-[var(--card)] rounded-2xl shadow-lg border border-[var(--border)] overflow-hidden">
                  <div
                    className={`w-full h-full transition-transform duration-500 transform-style-preserve-3d ${
                      isTopCard && isFlipped ? 'rotate-y-180' : ''
                    }`}
                  >
                    {/* Front */}
                    <div className="absolute inset-0 backface-hidden flex flex-col items-center justify-center p-8">
                      {/* Mastery badge */}
                      {isTopCard && (
                        <div className="absolute top-4 left-4">
                          {getMasteryBadge(card)}
                        </div>
                      )}
                      <p className="text-xl font-medium text-[var(--text-primary)] text-center leading-relaxed">
                        {card.front}
                      </p>
                      <p className="absolute bottom-6 text-sm text-[var(--text-secondary)]">
                        Tap to flip • Space
                      </p>
                    </div>

                    {/* Back */}
                    <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[var(--muted)] flex flex-col items-center justify-center p-8">
                      <p className="text-lg text-[var(--text-primary)] text-center leading-relaxed">
                        {card.back}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom action buttons */}
      <div className="p-6 pb-24 sm:pb-6 bg-[var(--card)] border-t border-[var(--border)]">
        <div className="flex justify-center gap-6">
          <button
            onClick={() => handleSwipe('left')}
            disabled={isAnimating}
            className="w-16 h-16 rounded-full bg-orange-100 text-orange-500 flex items-center justify-center hover:bg-orange-200 transition-colors shadow-sm disabled:opacity-50"
          >
            <X className="w-8 h-8" />
          </button>
          <button
            onClick={() => handleSwipe('right')}
            disabled={isAnimating}
            className="w-16 h-16 rounded-full bg-green-100 text-green-500 flex items-center justify-center hover:bg-green-200 transition-colors shadow-sm disabled:opacity-50"
          >
            <Check className="w-8 h-8" />
          </button>
        </div>

        <p className="text-center text-sm text-[var(--text-secondary)] mt-4">
          ← Review again • Got it →
        </p>
      </div>
    </div>
  );
};
