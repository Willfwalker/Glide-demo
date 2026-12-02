'use client';

import React from 'react';
import { Coins } from 'lucide-react';

interface TokenCostBadgeProps {
  cost: number;
  size?: 'sm' | 'md';
}

export function TokenCostBadge({ cost, size = 'sm' }: TokenCostBadgeProps) {
  const sizeClasses = {
    sm: 'text-xs px-2 py-1',
    md: 'text-sm px-3 py-1.5'
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4'
  };

  return (
    <div className={`inline-flex items-center space-x-1 bg-blue-50 text-blue-700 rounded-full font-medium ${sizeClasses[size]}`}>
      <Coins className={iconSizes[size]} />
      <span>{cost} {cost === 1 ? 'token' : 'tokens'}</span>
    </div>
  );
}
