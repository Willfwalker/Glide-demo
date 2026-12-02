'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Coins } from 'lucide-react';
import { useTokens } from '../context/TokenContext';

export function SimpleTokenCounter() {
  const router = useRouter();
  const { totalAvailable, loading } = useTokens();

  const handleClick = () => {
    router.push('/settings?tab=subscription');
  };

  if (loading) {
    return (
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--muted)] rounded-full cursor-pointer transition-all hover:opacity-80"
      >
        <Coins className="w-3.5 h-3.5 text-[var(--text-secondary)] animate-pulse" />
        <span className="text-sm font-medium text-[var(--text-secondary)]">...</span>
      </button>
    );
  }

  const isLow = totalAvailable < 10;
  const isEmpty = totalAvailable === 0;

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full cursor-pointer transition-all hover:opacity-80 hover:scale-105 ${
        isEmpty
          ? 'bg-red-100 text-red-700'
          : isLow
          ? 'bg-amber-100 text-amber-700'
          : 'bg-blue-100 text-blue-700'
      }`}
      title="Manage tokens"
    >
      <Coins className="w-3.5 h-3.5" />
      <span className="text-sm font-medium">{totalAvailable}</span>
    </button>
  );
}
