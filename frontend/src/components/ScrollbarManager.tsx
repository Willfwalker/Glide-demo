'use client';

import { useEffect } from 'react';
import { useUserSettings } from '@/context/UserSettingsContext';

/**
 * ScrollbarManager component
 * Manages global scrollbar visibility based on user settings
 */
export function ScrollbarManager() {
  const { settings } = useUserSettings();

  useEffect(() => {
    // Apply scrollbar visibility setting to the document
    // Default to false (hidden) if the setting is undefined
    const showScrollbar = settings.display.showScrollbar ?? false;

    if (showScrollbar) {
      // Show scrollbars - remove the hide class and apply custom scrollbar styles
      document.documentElement.classList.remove('hide-scrollbar');
      document.documentElement.classList.add('show-scrollbar');
    } else {
      // Hide scrollbars - add the hide class
      document.documentElement.classList.remove('show-scrollbar');
      document.documentElement.classList.add('hide-scrollbar');
    }

    // Cleanup function
    return () => {
      document.documentElement.classList.remove('hide-scrollbar', 'show-scrollbar');
    };
  }, [settings.display.showScrollbar]);

  return null; // This component doesn't render anything
}

