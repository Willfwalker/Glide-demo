'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { FlashcardStudySession } from '@/components/FlashcardStudySession';
import { FlashcardWriteMode } from '@/components/FlashcardWriteMode';
import { FlashcardTestMode } from '@/components/FlashcardTestMode';
import {
  getSharedSetByCode,
  toggleLikeFlashcardSet,
  copySharedSetToMySets,
  type SharedFlashcardSet,
  type Flashcard
} from '@/services/flashcardSetsService';
import {
  ChevronLeft,
  Loader2,
  Play,
  ChevronRight,
  BookOpen,
  PenLine,
  FileText,
  Link as LinkIcon,
  Heart,
  Download
} from 'lucide-react';

type StudyMode = 'flashcards' | 'write' | 'test';

export default function SharedSetPage() {
  const params = useParams();
  const router = useRouter();
  const auth = useAuth();
  const user = (auth as any).user;
  const shareCode = params.shareCode as string;

  const [sharedSet, setSharedSet] = useState<SharedFlashcardSet | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Study state
  const [view, setView] = useState<'details' | 'study'>('details');
  const [studyMode, setStudyMode] = useState<StudyMode>('flashcards');
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [savingToMySets, setSavingToMySets] = useState(false);

  useEffect(() => {
    if (shareCode) {
      loadSharedSet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareCode]);

  const loadSharedSet = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get the shared set metadata
      const set = await getSharedSetByCode(shareCode);
      if (!set) {
        setError('This shared set was not found or may have been removed.');
        return;
      }

      setSharedSet(set);

      // Get flashcards from the shared set document directly
      // The flashcards are now stored in the shared set document
      const cards = (set as any).flashcards || [];
      setFlashcards(cards);

    } catch (err) {
      console.error('Error loading shared set:', err);
      setError('Failed to load this shared set. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartStudy = (mode: StudyMode) => {
    setStudyMode(mode);
    setView('study');
    setShowModeSelector(false);
  };

  const handleToggleLike = async () => {
    if (!user?.uid || !sharedSet) return;

    const isCurrentlyLiked = sharedSet.likedBy?.includes(user.uid);

    // Optimistic update
    setSharedSet(prev => prev ? {
      ...prev,
      likeCount: isCurrentlyLiked ? prev.likeCount - 1 : prev.likeCount + 1,
      likedBy: isCurrentlyLiked
        ? prev.likedBy.filter(id => id !== user.uid)
        : [...(prev.likedBy || []), user.uid]
    } : null);

    try {
      await toggleLikeFlashcardSet(shareCode, user.uid);
    } catch (error) {
      console.error('Error toggling like:', error);
      // Revert on error
      setSharedSet(prev => prev ? {
        ...prev,
        likeCount: isCurrentlyLiked ? prev.likeCount + 1 : prev.likeCount - 1,
        likedBy: isCurrentlyLiked
          ? [...(prev.likedBy || []), user.uid]
          : prev.likedBy.filter(id => id !== user.uid)
      } : null);
    }
  };

  const handleStudyClose = () => {
    setView('details');
    setShowModeSelector(false);
  };

  const handleSaveToMySets = async () => {
    if (!user?.uid || !sharedSet) return;

    // Check if user is trying to save their own set
    if (sharedSet.ownerId === user.uid) {
      alert('This is already your set!');
      return;
    }

    try {
      setSavingToMySets(true);
      await copySharedSetToMySets(user.uid, shareCode);
      alert(`"${sharedSet.title}" has been saved to your sets!`);
    } catch (error) {
      console.error('Error saving set:', error);
      alert('Failed to save set. Please try again.');
    } finally {
      setSavingToMySets(false);
    }
  };

  // Render study modes
  if (view === 'study' && sharedSet && flashcards.length > 0) {
    const studyProps = {
      flashcards,
      courseName: sharedSet.title,
      setId: sharedSet.originalSetId,
      userId: user?.uid,
      onClose: handleStudyClose,
      onSessionComplete: () => {} // No mastery tracking for shared sets viewing
    };

    if (studyMode === 'write') {
      return <FlashcardWriteMode {...studyProps} />;
    }
    if (studyMode === 'test') {
      return <FlashcardTestMode {...studyProps} />;
    }
    return <FlashcardStudySession {...studyProps} />;
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Shared Flashcards" />

      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        {/* Back button */}
        <button
          onClick={() => router.push('/study-center/flashcard-maker')}
          className="flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] mb-6 transition-colors"
        >
          <ChevronLeft className="w-5 h-5 mr-1" />
          Back to Flashcards
        </button>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)] mb-4" />
            <p className="text-[var(--secondary-color)]">Loading shared set...</p>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <LinkIcon className="w-8 h-8 text-red-500" />
            </div>
            <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
              Set Not Found
            </h2>
            <p className="text-[var(--secondary-color)] mb-6 max-w-md mx-auto">
              {error}
            </p>
            <button
              onClick={() => router.push('/study-center/flashcard-maker')}
              className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Go to My Flashcards
            </button>
          </div>
        ) : sharedSet ? (
          <div className="space-y-6">
            {/* Set Header Card */}
            <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                    {sharedSet.title}
                  </h1>
                  <div className="flex flex-wrap gap-3 text-sm text-[var(--secondary-color)]">
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      {flashcards.length} {flashcards.length === 1 ? 'card' : 'cards'}
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2">
                  {/* Save to My Sets button */}
                  {user && sharedSet.ownerId !== user.uid && (
                    <button
                      onClick={handleSaveToMySets}
                      disabled={savingToMySets}
                      className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:brightness-95 hover:text-[var(--glide-blue)] transition-colors disabled:opacity-50"
                    >
                      {savingToMySets ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Save
                    </button>
                  )}

                  {/* Like button */}
                  {user && (
                    <button
                      onClick={handleToggleLike}
                      className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        sharedSet.likedBy?.includes(user.uid)
                          ? 'bg-red-50 text-red-500'
                          : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:brightness-95 hover:text-red-500'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${sharedSet.likedBy?.includes(user.uid) ? 'fill-current' : ''}`} />
                      {(sharedSet.likeCount ?? 0) > 0 ? sharedSet.likeCount : 'Like'}
                    </button>
                  )}

                  {/* Study button */}
                {flashcards.length > 0 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowModeSelector(!showModeSelector)}
                      className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      <Play className="w-4 h-4 mr-1.5" />
                      Study
                      <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${showModeSelector ? 'rotate-90' : ''}`} />
                    </button>

                    {showModeSelector && (
                      <div className="absolute right-0 top-full mt-2 w-48 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] py-2 z-50">
                        <button
                          onClick={() => handleStartStudy('flashcards')}
                          className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                        >
                          <Play className="w-4 h-4 text-[var(--glide-blue)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-primary)]">Flashcards</div>
                            <div className="text-xs text-[var(--text-secondary)]">Swipe through cards</div>
                          </div>
                        </button>
                        <button
                          onClick={() => handleStartStudy('write')}
                          className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                        >
                          <PenLine className="w-4 h-4 text-green-500" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-primary)]">Write</div>
                            <div className="text-xs text-[var(--text-secondary)]">Type your answers</div>
                          </div>
                        </button>
                        <button
                          onClick={() => handleStartStudy('test')}
                          className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                        >
                          <FileText className="w-4 h-4 text-purple-500" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-primary)]">Test</div>
                            <div className="text-xs text-[var(--text-secondary)]">Multiple choice quiz</div>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                )}
                </div>
              </div>

              {/* Course info */}
              <div className="pt-4 border-t border-[var(--border)]">
                <p className="text-sm text-[var(--secondary-color)]">
                  <span className="font-medium">Course:</span> {sharedSet.courseName}
                </p>
              </div>
            </div>

            {/* Cards Preview */}
            <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6">
              <h2 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                Cards in this set
              </h2>

              {flashcards.length === 0 ? (
                <p className="text-[var(--secondary-color)] text-center py-8">
                  No cards in this set
                </p>
              ) : (
                <div className="space-y-2">
                  {flashcards.map((card, index) => (
                    <div
                      key={card.id || index}
                      className="p-4 bg-[var(--muted)] rounded-xl"
                    >
                      <p className="font-medium text-[var(--primary-color)] text-sm mb-1">
                        {card.front}
                      </p>
                      <p className="text-[var(--secondary-color)] text-sm">
                        {card.back}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
