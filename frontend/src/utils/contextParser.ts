import { PageContext } from '@/services/learningAssistantService';

/**
 * Routes where the chatbot should be disabled (quizzes and tests)
 */
const EXCLUDED_ROUTES = [
  '/study-center/practice-quiz-maker',
  '/study-center/saved-practice-quizzes',
  '/quiz',
  '/quizzes',
];

/**
 * Check if chatbot should be disabled on the current route
 */
export function isChatbotDisabled(pathname: string): boolean {
  return EXCLUDED_ROUTES.some(route => pathname.includes(route));
}

/**
 * Parse the current page context for the learning assistant
 * Extracts relevant information from the DOM to provide context
 */
export function parsePageContext(pathname: string): PageContext {
  const context: PageContext = {
    route: pathname
  };

  // Don't parse context for excluded routes
  if (isChatbotDisabled(pathname)) {
    return context;
  }

  // ========================================
  // HTML PARSING DISABLED - Using API context only
  // Backend now fetches student context (assignments/courses) via API
  // Keeping code below for future reference
  // ========================================

  /* COMMENTED OUT - HTML PARSING CONTEXT
  try {
    // Try to find the most specific content area first (assignment, course content, etc)
    const selectors = [
      { selector: '[id*="assignment"]', name: 'assignment-id' },
      { selector: '[class*="assignment"]', name: 'assignment-class' },
      { selector: '[class*="Assignment"]', name: 'Assignment-class' },
      { selector: '[class*="course-content"]', name: 'course-content' },
      { selector: '[class*="content-wrapper"]', name: 'content-wrapper' },
      { selector: 'article', name: 'article' },
      { selector: '[role="article"]', name: 'role-article' },
      { selector: 'main', name: 'main' },
      { selector: '[role="main"]', name: 'role-main' },
      { selector: '.main-content', name: 'main-content' },
      { selector: '#__next', name: 'next-root' }
    ];

    let mainContent: Element | null = null;
    let selectedSelector = 'unknown';

    for (const { selector, name } of selectors) {
      mainContent = document.querySelector(selector);
      if (mainContent) {
        selectedSelector = name;
        break;
      }
    }

    if (!mainContent) {
      mainContent = document.body;
      selectedSelector = 'body';
    }

      selector: selectedSelector,
      textLength: mainContent.textContent?.length || 0,
      hasChildren: mainContent.children.length,
      className: mainContent.className,
      tagName: mainContent.tagName,
      textPreview: mainContent.textContent?.slice(0, 200)
    });

    if (mainContent) {
      // Clone the element to avoid modifying the DOM
      const contentClone = mainContent.cloneNode(true) as HTMLElement;

      // First, remove all script and style tags (they contain code, not content)
      const scriptsAndStyles = contentClone.querySelectorAll('script, style, noscript, link, meta');
      scriptsAndStyles.forEach(el => el.remove());

      // Remove hidden elements (display: none, visibility: hidden, etc.)
      // Check against the original mainContent since we can't check computed styles on clones
      const allElements = mainContent.querySelectorAll('*');
      allElements.forEach(el => {
        const htmlEl = el as HTMLElement;
        const computedStyle = window.getComputedStyle(htmlEl);
        if (computedStyle.display === 'none' ||
            computedStyle.visibility === 'hidden' ||
            htmlEl.hidden ||
            htmlEl.getAttribute('aria-hidden') === 'true') {
          // Find matching element in clone and remove it
          const clonedEl = contentClone.querySelector(`[class="${htmlEl.className}"]`);
          if (clonedEl) clonedEl.remove();
        }
      });


      // Remove header, nav, modals, dialogs, chatbot, and other non-content elements
      // Be careful not to remove legitimate content containers
      const selectorsToRemove = [
        // Semantic header/nav elements (always remove)
        'header',
        'nav',
        '[role="navigation"]',
        '[role="banner"]',
        // Dialogs and modals
        '[role="dialog"]',
        '[role="alertdialog"]',
        '[data-dialog]',
        '[aria-modal="true"]',
        '[class*="modal"]',
        '[class*="Modal"]',
        '[class*="dialog"]',
        '[class*="Dialog"]',
        '[class*="popup"]',
        '[class*="Popup"]',
        // Command palette
        '[class*="CommandPalette"]',
        '[id*="command-palette"]',
        // Learning assistant chatbot
        '[class*="LearningAssistant"]',
        '[class*="learning-assistant"]',
        '[id*="learning-assistant"]',
        // Navigation sidebar only (not content sidebars)
        'aside[role="navigation"]',
        'aside[class*="nav"]'
      ];

      const elementsToRemove = contentClone.querySelectorAll(selectorsToRemove.join(', '));
        selectors: selectorsToRemove.length,
        elementsFound: elementsToRemove.length,
        elementTypes: Array.from(elementsToRemove).map(el => el.tagName + '.' + el.className.slice(0, 30)).slice(0, 10)
      });
      elementsToRemove.forEach(el => el.remove());

      // Also remove any fixed position overlays from the original mainContent
      // (these don't clone well, so check the real DOM)
      const fixedElements = mainContent.querySelectorAll('[style*="position: fixed"], [style*="position:fixed"]');
      fixedElements.forEach(el => {
        const clonedEl = contentClone.querySelector(`[class="${el.className}"]`);
        if (clonedEl) clonedEl.remove();
      });

        removedElements: elementsToRemove.length,
        remainingTextLength: contentClone.textContent?.length || 0,
        remainingChildren: contentClone.children.length
      });

      // Get headings for context (from cleaned content)
      const uiElementKeywords = ['command palette', 'learning assistant', 'command k', 'ask ai', 'search', 'navigation'];
      const headings = Array.from(contentClone.querySelectorAll('h1, h2, h3, h4'))
        .map(h => h.textContent?.trim())
        .filter(Boolean)
        .filter(text => text.length > 0)
        .filter(text => {
          // Filter out UI element headings
          const lowerText = text.toLowerCase();
          return !uiElementKeywords.some(keyword => lowerText.includes(keyword));
        })
        .slice(0, 10); // Limit to first 10 headings

      // Get paragraph content for better context (from cleaned content)
      const uiKeywordsForParagraphs = ['command palette', 'search for a command', 'learning assistant', 'ask ai', 'command k'];
      const paragraphs = Array.from(contentClone.querySelectorAll('p, div[class*="content"], div[class*="description"], div[class*="text"]'))
        .map(p => p.textContent?.trim())
        .filter(Boolean)
        .filter(text => text.length > 20) // Filter out very short text
        .filter(text => {
          // Filter out paragraphs with UI keywords
          const lowerText = text.toLowerCase();
          return !uiKeywordsForParagraphs.some(keyword => lowerText.includes(keyword));
        })
        .slice(0, 15) // Get first 15 meaningful paragraphs
        .join(' ');

      // Get visible text content (limited to avoid huge context) from cleaned content
      let textContent = contentClone.textContent?.trim() || '';

      // Remove any remaining UI element text by filtering out lines with keywords
      // Only filter if the line ONLY contains UI text, not if it's part of larger content
      const uiTextPatterns = [
        /^command palette$/gi,
        /^search for a command/gi,
        /^learning assistant$/gi,
        /^ask ai$/gi,
        /^press.*to send$/gi,
        /^shift.*enter.*new line$/gi
      ];

      // Split into lines, filter out ONLY lines that are purely UI text
      const originalLineCount = textContent.split('\n').length;
      textContent = textContent
        .split('\n')
        .filter(line => {
          const trimmedLine = line.trim();
          // Keep non-empty lines
          if (!trimmedLine) return false;
          // Only filter if line is purely UI text (entire line matches)
          const isPureUIText = uiTextPatterns.some(pattern => pattern.test(trimmedLine));
          return !isPureUIText;
        })
        .join('\n')
        .trim();

        originalLines: originalLineCount,
        filteredLines: textContent.split('\n').length,
        removed: originalLineCount - textContent.split('\n').length
      });

      const limitedContent = textContent.slice(0, 3000); // Increased to 3000 chars

        beforeLength: contentClone.textContent?.length || 0,
        afterLength: textContent.length,
        filtered: textContent.slice(0, 300)
      });

      // Build context string
      const contentParts: string[] = [];

      if (headings.length > 0) {
        contentParts.push(`Page Headings: ${headings.join(' | ')}`);
      }

      // Add meaningful paragraph content only if we have substantial content
      if (paragraphs.length > 100) { // Increased threshold to ensure real content
        const summary = paragraphs.slice(0, 1500);
        // Double check it's not just UI text
        const hasSubstantialContent = summary.length > 100 &&
          !summary.toLowerCase().includes('command palette');
        if (hasSubstantialContent) {
          contentParts.push(`Content Summary: ${summary}`);
        }
      }

      // Add route-specific context
      if (pathname.includes('/dashboard')) {
        contentParts.push('User is on the dashboard');

        // Extract course names if available
        const courseCards = document.querySelectorAll('[data-course-name]');
        if (courseCards.length > 0) {
          const courses = Array.from(courseCards)
            .map(card => card.getAttribute('data-course-name'))
            .filter(Boolean)
            .slice(0, 5);
          contentParts.push(`Visible courses: ${courses.join(', ')}`);
        }
      } else if (pathname.includes('/study-center')) {
        contentParts.push('User is in the Study Center');

        // Identify which tool they're using
        const toolMatch = pathname.match(/\/study-center\/([^/]+)/);
        if (toolMatch) {
          const toolName = toolMatch[1].replace(/-/g, ' ');
          contentParts.push(`Using tool: ${toolName}`);
        }
      } else if (pathname.includes('/courses/')) {
        contentParts.push('User is viewing a course');

        // Try to extract course name
        const courseTitle = document.querySelector('h1')?.textContent?.trim();
        if (courseTitle) {
          context.courseName = courseTitle;
          contentParts.push(`Course: ${courseTitle}`);
        }
      } else if (pathname.includes('/assignments')) {
        contentParts.push('User is viewing an assignment');

        // Try to extract assignment details from the actual page
        const assignmentTitle = document.querySelector('h1')?.textContent?.trim();
        if (assignmentTitle) {
          contentParts.push(`Assignment Title: ${assignmentTitle}`);
        }

        // Look for grade/score information - try multiple possible selectors
        const gradeElements = document.querySelectorAll('[class*="score"], [class*="grade"], [class*="points"], h1 + div, h1 ~ div');
        gradeElements.forEach(el => {
          const text = el.textContent?.trim();
          if (text && (text.includes('%') || text.includes('/') || text.match(/\d+\/\d+/))) {
            contentParts.push(`Grade/Score visible: ${text}`);
          }
        });

        // Look for due date
        const dueDate = Array.from(document.querySelectorAll('*'))
          .find(el => el.textContent?.toLowerCase().includes('due:'))
          ?.textContent?.trim();
        if (dueDate) {
          contentParts.push(`Due date: ${dueDate}`);
        }

        // Look for tabs (Description, Submission, Feedback, etc.)
        const tabs = Array.from(document.querySelectorAll('[role="tab"], button[class*="tab"], [class*="Tab"]'))
          .map(tab => tab.textContent?.trim())
          .filter(Boolean);
        if (tabs.length > 0) {
          contentParts.push(`Available sections: ${tabs.join(', ')}`);
        }
      }

      // Add limited text content if we don't have enough from paragraphs
      if (paragraphs.length < 100 && limitedContent && limitedContent.length > 50) {
        // Only add if it doesn't look like UI text
        if (!limitedContent.toLowerCase().includes('command palette')) {
          contentParts.push(`Page Text: ${limitedContent}`);
        }
      }

      context.content = contentParts.join('\n\n');

      // If context is suspiciously short or empty, log warning
      if (!context.content || context.content.length < 100) {
        console.warn('⚠️ Context Parser - Very little content captured!', {
          contentLength: context.content?.length || 0,
          headingsFound: headings.length,
          paragraphsLength: paragraphs.length,
          textContentLength: textContent.length
        });
      }

      // Log for debugging
        route: pathname,
        headingsCount: headings.length,
        contentLength: context.content?.length || 0,
        preview: context.content?.slice(0, 200) + '...'
      });
    } else {
      console.warn('⚠️ Context Parser - No main element found');
      context.content = `Page: ${pathname}\nNo main content element found. User is on ${pathname}.`;
    }
  } catch (error) {
    console.error('❌ Context Parser - Error parsing page context:', error);
    // Return basic context on error
    context.content = `Page: ${pathname}\nUnable to parse detailed page content.`;
  }
  END COMMENTED OUT HTML PARSING */


  return context;
}

/**
 * Get a simplified description of the current page for display
 */
export function getPageDescription(pathname: string): string {
  if (pathname.includes('/dashboard')) {
    return 'Dashboard';
  } else if (pathname.includes('/study-center/practice-quiz-maker')) {
    return 'Practice Quiz Maker';
  } else if (pathname.includes('/study-center/chat-about-notes')) {
    return 'Notes Chat';
  } else if (pathname.includes('/study-center')) {
    const toolMatch = pathname.match(/\/study-center\/([^/]+)/);
    if (toolMatch) {
      return toolMatch[1].split('-').map(word =>
        word.charAt(0).toUpperCase() + word.slice(1)
      ).join(' ');
    }
    return 'Study Center';
  } else if (pathname.includes('/courses/')) {
    return 'Course View';
  } else if (pathname.includes('/assignments')) {
    return 'Assignments';
  } else if (pathname.includes('/calendar')) {
    return 'Calendar';
  } else if (pathname.includes('/todo')) {
    return 'To-Do List';
  } else if (pathname.includes('/announcements')) {
    return 'Announcements';
  } else if (pathname.includes('/settings')) {
    return 'Settings';
  }

  return 'Glide';
}
