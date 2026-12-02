'use client';

import { useEffect } from 'react';

/**
 * DynamicFavicon - Switches favicon based on dark mode
 *
 * Listens to dark mode changes and updates the favicon accordingly:
 * - Light mode: /glide.png
 * - Dark mode: /glide-dark.png
 */
export function DynamicFavicon() {
  useEffect(() => {
    const updateFavicon = () => {
      // Check if dark mode is active
      const isDark = document.documentElement.classList.contains('dark');
      const faviconPath = isDark ? '/glide-dark.png' : '/glide.png';

      // Remove all existing favicon links
      const existingLinks = document.querySelectorAll('link[rel*="icon"]');
      existingLinks.forEach(link => link.remove());

      // Create new favicon links
      const iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      iconLink.href = faviconPath;
      document.head.appendChild(iconLink);

      const shortcutLink = document.createElement('link');
      shortcutLink.rel = 'shortcut icon';
      shortcutLink.href = faviconPath;
      document.head.appendChild(shortcutLink);

      const appleLink = document.createElement('link');
      appleLink.rel = 'apple-touch-icon';
      appleLink.href = faviconPath;
      document.head.appendChild(appleLink);
    };

    // Initial update
    updateFavicon();

    // Watch for dark mode changes using MutationObserver
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (
          mutation.type === 'attributes' &&
          mutation.attributeName === 'class'
        ) {
          updateFavicon();
        }
      });
    });

    // Observe class changes on html element
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    // Cleanup
    return () => {
      observer.disconnect();
    };
  }, []);

  return null;
}
