/**
 * Utility functions for caching notes data in localStorage
 */

export interface CachedNotesData {
  selectedCourse: string;
  title?: string;
  topic: string;
  blocks: unknown[];
  lastModified: number;
  userId: string;
}

const CACHE_EXPIRY_HOURS = 24; // Cache expires after 24 hours
const GUIDED_NOTES_CACHE_KEY = 'glide_guided_notes_cache';
const MATH_NOTES_CACHE_KEY = 'glide_math_notes_cache';
const LATEX_DOCUMENT_CACHE_KEY_PREFIX = 'glide_latex_doc_';

/**
 * Check if cached data is still valid (not expired)
 */
const isCacheValid = (lastModified: number): boolean => {
  const now = Date.now();
  const expiryTime = CACHE_EXPIRY_HOURS * 60 * 60 * 1000; // Convert hours to milliseconds
  return (now - lastModified) < expiryTime;
};

/**
 * Save guided notes data to localStorage
 */
export const saveGuidedNotesToCache = (
  selectedCourse: string,
  title: string,
  topic: string,
  blocks: unknown[],
  userId: string
): void => {
  try {
    const cacheData: CachedNotesData = {
      selectedCourse,
      title,
      topic,
      blocks,
      lastModified: Date.now(),
      userId
    };
    
    localStorage.setItem(GUIDED_NOTES_CACHE_KEY, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error saving guided notes to cache:', error);
  }
};

/**
 * Load guided notes data from localStorage
 */
export const loadGuidedNotesFromCache = (userId: string): CachedNotesData | null => {
  try {
    const cachedData = localStorage.getItem(GUIDED_NOTES_CACHE_KEY);
    if (!cachedData) return null;

    const parsedData: CachedNotesData = JSON.parse(cachedData);
    
    // Check if cache is for the same user and still valid
    if (parsedData.userId !== userId || !isCacheValid(parsedData.lastModified)) {
      localStorage.removeItem(GUIDED_NOTES_CACHE_KEY);
      return null;
    }

    return parsedData;
  } catch (error) {
    console.error('Error loading guided notes from cache:', error);
    localStorage.removeItem(GUIDED_NOTES_CACHE_KEY);
    return null;
  }
};

/**
 * Clear guided notes cache
 */
export const clearGuidedNotesCache = (): void => {
  try {
    localStorage.removeItem(GUIDED_NOTES_CACHE_KEY);
  } catch (error) {
    console.error('Error clearing guided notes cache:', error);
  }
};

/**
 * Save math notes data to localStorage
 */
export const saveMathNotesToCache = (
  selectedCourse: string,
  title: string,
  topic: string,
  blocks: unknown[],
  userId: string
): void => {
  try {
    const cacheData: CachedNotesData = {
      selectedCourse,
      title,
      topic,
      blocks,
      lastModified: Date.now(),
      userId
    };
    
    localStorage.setItem(MATH_NOTES_CACHE_KEY, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error saving math notes to cache:', error);
  }
};

/**
 * Load math notes data from localStorage
 */
export const loadMathNotesFromCache = (userId: string): CachedNotesData | null => {
  try {
    const cachedData = localStorage.getItem(MATH_NOTES_CACHE_KEY);
    if (!cachedData) return null;

    const parsedData: CachedNotesData = JSON.parse(cachedData);
    
    // Check if cache is for the same user and still valid
    if (parsedData.userId !== userId || !isCacheValid(parsedData.lastModified)) {
      localStorage.removeItem(MATH_NOTES_CACHE_KEY);
      return null;
    }

    return parsedData;
  } catch (error) {
    console.error('Error loading math notes from cache:', error);
    localStorage.removeItem(MATH_NOTES_CACHE_KEY);
    return null;
  }
};

/**
 * Clear math notes cache
 */
export const clearMathNotesCache = (): void => {
  try {
    localStorage.removeItem(MATH_NOTES_CACHE_KEY);
  } catch (error) {
    console.error('Error clearing math notes cache:', error);
  }
};

/**
 * Check if there's cached data available for guided notes
 */
export const hasGuidedNotesCache = (userId: string): boolean => {
  const cachedData = loadGuidedNotesFromCache(userId);
  return cachedData !== null && (
    !!cachedData.selectedCourse ||
    !!cachedData.topic ||
    cachedData.blocks.length > 0
  );
};

/**
 * Check if there's cached data available for math notes
 */
export const hasMathNotesCache = (userId: string): boolean => {
  const cachedData = loadMathNotesFromCache(userId);
  return cachedData !== null && (
    !!cachedData.selectedCourse ||
    !!cachedData.topic ||
    cachedData.blocks.length > 0
  );
};

/**
 * Get cache info for display purposes
 */
export const getCacheInfo = (cacheKey: string): { lastModified: Date | null, isValid: boolean } => {
  try {
    const cachedData = localStorage.getItem(cacheKey);
    if (!cachedData) return { lastModified: null, isValid: false };

    const parsedData = JSON.parse(cachedData);
    const lastModified = new Date(parsedData.lastModified);
    const isValid = isCacheValid(parsedData.lastModified);

    return { lastModified, isValid };
  } catch {
    return { lastModified: null, isValid: false };
  }
};

/**
 * LaTeX Document Cache Interface
 */
export interface CachedLatexDocumentData {
  documentId: string;
  content: string;
  lastModified: number;
  userId: string;
}

/**
 * Save LaTeX document data to localStorage
 */
export const saveLatexDocumentToCache = (
  documentId: string,
  content: string,
  userId: string
): void => {
  try {
    const cacheData: CachedLatexDocumentData = {
      documentId,
      content,
      lastModified: Date.now(),
      userId
    };

    const cacheKey = `${LATEX_DOCUMENT_CACHE_KEY_PREFIX}${documentId}`;
    localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    // Silent save - no console log to avoid spam
  } catch (error) {
    console.error('Error saving LaTeX document to cache:', error);
  }
};

/**
 * Load LaTeX document data from localStorage
 */
export const loadLatexDocumentFromCache = (
  documentId: string,
  userId: string
): CachedLatexDocumentData | null => {
  try {
    const cacheKey = `${LATEX_DOCUMENT_CACHE_KEY_PREFIX}${documentId}`;
    const cachedData = localStorage.getItem(cacheKey);
    if (!cachedData) return null;

    const parsedData: CachedLatexDocumentData = JSON.parse(cachedData);

    // Check if cache is for the same user and still valid
    if (parsedData.userId !== userId || !isCacheValid(parsedData.lastModified)) {
      localStorage.removeItem(cacheKey);
      return null;
    }

    return parsedData;
  } catch (error) {
    console.error('Error loading LaTeX document from cache:', error);
    const cacheKey = `${LATEX_DOCUMENT_CACHE_KEY_PREFIX}${documentId}`;
    localStorage.removeItem(cacheKey);
    return null;
  }
};

/**
 * Clear LaTeX document cache
 */
export const clearLatexDocumentCache = (documentId: string): void => {
  try {
    const cacheKey = `${LATEX_DOCUMENT_CACHE_KEY_PREFIX}${documentId}`;
    localStorage.removeItem(cacheKey);
  } catch (error) {
    console.error('Error clearing LaTeX document cache:', error);
  }
};

/**
 * Clear all LaTeX document caches for a user
 */
export const clearAllLatexDocumentCaches = (): void => {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LATEX_DOCUMENT_CACHE_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.error('Error clearing all LaTeX document caches:', error);
  }
};
