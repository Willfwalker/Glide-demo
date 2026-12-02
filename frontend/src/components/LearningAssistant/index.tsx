'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { LearningAssistant } from './LearningAssistant';
import { isChatbotDisabled } from '@/utils/contextParser';

/**
 * Main container component for the Learning Assistant
 * Manages state and visibility based on current route
 */
export function LearningAssistantContainer() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  // Check if chatbot should be disabled on current route
  const isDisabled = isChatbotDisabled(pathname);

  // Define handlers with useCallback to ensure stable references
  const handleToggle = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Close chatbot if navigating to disabled route
  useEffect(() => {
    if (isDisabled && isOpen) {
      setIsOpen(false);
    }
  }, [isDisabled, isOpen]);

  // Handle page resize when chatbot opens/closes
  useEffect(() => {
    if (isOpen) {
      // Add class to body to adjust main content area
      document.body.classList.add('chatbot-open');
    } else {
      document.body.classList.remove('chatbot-open');
    }

    // Cleanup on unmount
    return () => {
      document.body.classList.remove('chatbot-open');
    };
  }, [isOpen]);

  // Listen for global chatbot toggle event
  useEffect(() => {
    const handleToggleEvent = () => {
      handleToggle();
    };

    window.addEventListener('toggleLearningAssistant', handleToggleEvent);
    return () => {
      window.removeEventListener('toggleLearningAssistant', handleToggleEvent);
    };
  }, [handleToggle]);

  // Add Command+I / Ctrl+I keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'i') {
        e.preventDefault();
        handleToggle();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleToggle]);

  // Don't render on disabled routes
  if (isDisabled) {
    return null;
  }

  return (
    <LearningAssistant
      isOpen={isOpen}
      onClose={handleClose}
    />
  );
}

export { LearningAssistant } from './LearningAssistant';
export { ToggleButton } from './ToggleButton';
