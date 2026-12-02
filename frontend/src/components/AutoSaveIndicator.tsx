'use client';

import React, { useState, useEffect } from 'react';
import { Check, Save } from 'lucide-react';

interface AutoSaveIndicatorProps {
  isActive: boolean;
  lastSaved?: Date | null;
}

export function AutoSaveIndicator({ isActive, lastSaved }: AutoSaveIndicatorProps) {
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (isActive) {
      setShowSaved(false);
    } else if (lastSaved) {
      setShowSaved(true);
      const timer = setTimeout(() => setShowSaved(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isActive, lastSaved]);

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (!isActive && !showSaved) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className={`
        flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg transition-all duration-300
        ${isActive 
          ? 'bg-blue-100 text-blue-800 border border-blue-200' 
          : 'bg-green-100 text-green-800 border border-green-200'
        }
      `}>
        {isActive ? (
          <>
            <Save className="w-4 h-4 animate-pulse" />
            <span className="text-sm font-medium">Auto-saving...</span>
          </>
        ) : (
          <>
            <Check className="w-4 h-4" />
            <span className="text-sm font-medium">
              Saved {lastSaved ? formatTime(lastSaved) : 'now'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
