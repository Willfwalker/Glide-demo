'use client';

import React from 'react';
import { Sparkles, X } from 'lucide-react';

interface ToggleButtonProps {
  isOpen: boolean;
  onClick: () => void;
}

export function ToggleButton({ isOpen, onClick }: ToggleButtonProps) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-6 right-6 z-40 w-14 h-14 bg-[var(--glide-blue)] text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center group hover:scale-110 animate-spring-in"
      style={{
        boxShadow: '0 4px 20px rgba(65, 105, 225, 0.4)'
      }}
      title={isOpen ? 'Close Learning Assistant' : 'Open Learning Assistant'}
      aria-label={isOpen ? 'Close Learning Assistant' : 'Open Learning Assistant'}
    >
      {isOpen ? (
        <X className="w-6 h-6 transition-transform group-hover:rotate-90 duration-300" />
      ) : (
        <Sparkles className="w-6 h-6 transition-transform group-hover:rotate-12 duration-300" />
      )}

      {/* Pulse effect when closed */}
      {!isOpen && (
        <span className="absolute inset-0 rounded-full bg-[var(--glide-blue)] animate-ping opacity-20"></span>
      )}
    </button>
  );
}
