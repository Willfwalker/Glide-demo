'use client';

import React from 'react';
import {
  Trophy,
  Target,
  CheckCircle,
  Clock,
  Zap
} from 'lucide-react';
import { getSetStudyStats, type FlashcardSetWithCards } from '@/services/flashcardSetsService';

interface FlashcardProgressDashboardProps {
  sets: FlashcardSetWithCards[];
}

export const FlashcardProgressDashboard: React.FC<FlashcardProgressDashboardProps> = ({
  sets
}) => {
  // Calculate overall stats
  const allCards = sets.flatMap(set => set.flashcards);
  const overallStats = getSetStudyStats(allCards);

  // Calculate per-set stats
  const setStats = sets.map(set => ({
    ...set,
    stats: getSetStudyStats(set.flashcards)
  }));

  // Get cards that need review (studied but not mastered)
  const needsReview = allCards.filter(c =>
    (c.correctCount || 0) > 0 && !c.mastered
  ).length;

  // Get never studied cards
  const neverStudied = allCards.filter(c =>
    (c.correctCount || 0) === 0 && (c.incorrectCount || 0) === 0
  ).length;

  // Calculate streak stats
  const totalStreakCards = allCards.filter(c => (c.streak || 0) >= 3).length;

  if (sets.length === 0) {
    return (
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 text-center">
        <p className="text-[var(--text-secondary)]">Create some flashcard sets to see your progress!</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overall Stats */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Your Progress</h3>

        {/* Main mastery ring */}
        <div className="flex items-center justify-center mb-6">
          <div className="relative">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="#E5E7EB"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="#3B82F6"
                strokeWidth="12"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 56}`}
                strokeDashoffset={`${2 * Math.PI * 56 * (1 - overallStats.masteryPercentage / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-[var(--text-primary)]">
                {overallStats.masteryPercentage}%
              </span>
              <span className="text-xs text-[var(--text-secondary)]">Mastered</span>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-green-50 rounded-xl">
            <CheckCircle className="w-5 h-5 text-green-500 mx-auto mb-1" />
            <div className="text-xl font-bold text-green-600">
              {overallStats.masteredCards}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">Mastered</div>
          </div>

          <div className="text-center p-3 bg-yellow-50 rounded-xl">
            <Target className="w-5 h-5 text-yellow-500 mx-auto mb-1" />
            <div className="text-xl font-bold text-yellow-600">
              {needsReview}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">In Progress</div>
          </div>

          <div className="text-center p-3 bg-[var(--muted)] rounded-xl">
            <Clock className="w-5 h-5 text-[var(--text-secondary)] mx-auto mb-1" />
            <div className="text-xl font-bold text-[var(--text-secondary)]">
              {neverStudied}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">Not Studied</div>
          </div>

          <div className="text-center p-3 bg-purple-50 rounded-xl">
            <Zap className="w-5 h-5 text-purple-500 mx-auto mb-1" />
            <div className="text-xl font-bold text-purple-600">
              {totalStreakCards}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">On Streak</div>
          </div>
        </div>

        {/* Additional stats */}
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <div className="flex justify-between text-sm">
            <span className="text-[var(--text-secondary)]">Total Cards</span>
            <span className="font-medium text-[var(--text-primary)]">{overallStats.totalCards}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="text-[var(--text-secondary)]">Total Correct Answers</span>
            <span className="font-medium text-green-600">{overallStats.totalCorrect}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="text-[var(--text-secondary)]">Total Incorrect Answers</span>
            <span className="font-medium text-red-600">{overallStats.totalIncorrect}</span>
          </div>
        </div>
      </div>

      {/* Per-Set Progress */}
      {setStats.length > 0 && (
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6">
          <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Set Progress</h3>

          <div className="space-y-4">
            {setStats.map((set) => (
              <div key={set.id} className="p-4 bg-[var(--muted)] rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h4 className="font-medium text-[var(--text-primary)]">{set.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)]">{set.courseName}</p>
                  </div>
                  <div className="text-right">
                    <span className={`text-lg font-bold ${
                      set.stats.masteryPercentage >= 80 ? 'text-green-600' :
                      set.stats.masteryPercentage >= 50 ? 'text-yellow-600' :
                      'text-[var(--text-secondary)]'
                    }`}>
                      {set.stats.masteryPercentage}%
                    </span>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {set.stats.masteredCards}/{set.stats.totalCards} mastered
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-2 bg-[var(--muted)] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      set.stats.masteryPercentage >= 80 ? 'bg-green-500' :
                      set.stats.masteryPercentage >= 50 ? 'bg-yellow-500' :
                      'bg-blue-500'
                    }`}
                    style={{ width: `${set.stats.masteryPercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Achievement badges */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Achievements</h3>

        <div className="grid grid-cols-3 gap-4">
          {/* First Card */}
          <div className={`text-center p-4 rounded-xl ${
            overallStats.totalCards > 0 ? 'bg-yellow-50' : 'bg-[var(--muted)] opacity-50'
          }`}>
            <div className={`w-10 h-10 mx-auto mb-2 rounded-full flex items-center justify-center ${
              overallStats.totalCards > 0 ? 'bg-yellow-100' : 'bg-[var(--muted)]'
            }`}>
              <Trophy className={`w-5 h-5 ${
                overallStats.totalCards > 0 ? 'text-yellow-500' : 'text-[var(--text-secondary)]'
              }`} />
            </div>
            <p className="text-xs font-medium text-[var(--text-primary)]">First Card</p>
            <p className="text-xs text-[var(--text-secondary)]">Create a card</p>
          </div>

          {/* 10 Mastered */}
          <div className={`text-center p-4 rounded-xl ${
            overallStats.masteredCards >= 10 ? 'bg-green-50' : 'bg-[var(--muted)] opacity-50'
          }`}>
            <div className={`w-10 h-10 mx-auto mb-2 rounded-full flex items-center justify-center ${
              overallStats.masteredCards >= 10 ? 'bg-green-100' : 'bg-[var(--muted)]'
            }`}>
              <CheckCircle className={`w-5 h-5 ${
                overallStats.masteredCards >= 10 ? 'text-green-500' : 'text-[var(--text-secondary)]'
              }`} />
            </div>
            <p className="text-xs font-medium text-[var(--text-primary)]">Scholar</p>
            <p className="text-xs text-[var(--text-secondary)]">Master 10 cards</p>
          </div>

          {/* Streak Master */}
          <div className={`text-center p-4 rounded-xl ${
            totalStreakCards >= 5 ? 'bg-purple-50' : 'bg-[var(--muted)] opacity-50'
          }`}>
            <div className={`w-10 h-10 mx-auto mb-2 rounded-full flex items-center justify-center ${
              totalStreakCards >= 5 ? 'bg-purple-100' : 'bg-[var(--muted)]'
            }`}>
              <Zap className={`w-5 h-5 ${
                totalStreakCards >= 5 ? 'text-purple-500' : 'text-[var(--text-secondary)]'
              }`} />
            </div>
            <p className="text-xs font-medium text-[var(--text-primary)]">On Fire</p>
            <p className="text-xs text-[var(--text-secondary)]">5 cards on streak</p>
          </div>
        </div>
      </div>
    </div>
  );
};
