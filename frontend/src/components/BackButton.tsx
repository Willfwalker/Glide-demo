'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  className?: string;
  onClick?: () => void;
}

export function BackButton({ className = '', onClick }: BackButtonProps) {
  const router = useRouter();

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      router.back();
    }
  };

  return (
    <button
      onClick={handleClick}
      className={`flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors mr-4 ${className}`}
    >
      <ArrowLeft className="w-5 h-5 mr-1" />
      Back
    </button>
  );
}
