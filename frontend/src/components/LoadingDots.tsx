'use client';

import React from 'react';

interface LoadingDotsProps {
  size?: 'sm' | 'md' | 'lg';
  color?: string;
}

export function LoadingDots({ size = 'md', color = 'var(--glide-blue)' }: LoadingDotsProps) {
  const sizeClasses = {
    sm: 'w-1.5 h-1.5',
    md: 'w-2 h-2',
    lg: 'w-3 h-3'
  };

  const dotClass = sizeClasses[size];

  return (
    <div className="flex items-center justify-center gap-1.5">
      <div
        className={`${dotClass} rounded-full animate-bounce`}
        style={{
          backgroundColor: color,
          animationDelay: '-0.32s',
          animationDuration: '1s'
        }}
      />
      <div
        className={`${dotClass} rounded-full animate-bounce`}
        style={{
          backgroundColor: color,
          animationDelay: '-0.16s',
          animationDuration: '1s'
        }}
      />
      <div
        className={`${dotClass} rounded-full animate-bounce`}
        style={{
          backgroundColor: color,
          animationDuration: '1s'
        }}
      />
    </div>
  );
}
