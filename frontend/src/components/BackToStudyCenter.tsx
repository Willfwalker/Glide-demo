'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

interface BackToStudyCenterProps {
  className?: string;
  text?: string;
}

export const BackToStudyCenter: React.FC<BackToStudyCenterProps> = ({ 
  className = '',
  text = 'Back to Study Center'
}) => {
  const router = useRouter();

  const handleBackToStudyCenter = () => {
    router.push('/study-center');
  };

  return (
    <button
      onClick={handleBackToStudyCenter}
      className={`flex items-center gap-2 text-[var(--primary-color)] hover:text-blue-600 transition-colors ${className}`}
    >
      <ArrowLeft className="w-5 h-5" />
      <span className="text-lg font-medium">{text}</span>
    </button>
  );
};
