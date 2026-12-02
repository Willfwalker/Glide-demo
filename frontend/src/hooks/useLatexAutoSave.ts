import { useState, useEffect, useRef } from 'react';
import { autoSaveLatexDocument } from '../services/latexDocumentService';
import { saveLatexDocumentToCache } from '../utils/notesCache';

/**
 * Custom hook for auto-saving LaTeX documents with debouncing
 * @param userId - The user ID
 * @param documentId - The document ID to save (null if no document selected)
 * @param content - The LaTeX content to save
 * @param debounceMs - Debounce delay in milliseconds (default: 1000ms)
 * @returns Object containing saving state and last saved timestamp
 */
export function useLatexAutoSave(
  userId: string,
  documentId: string | null,
  content: string,
  debounceMs: number = 1000
) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // Track the initial content to avoid unnecessary saves
  const initialContentRef = useRef<string>('');
  const hasChangedRef = useRef(false);

  // Set initial content when document changes
  useEffect(() => {
    initialContentRef.current = content;
    hasChangedRef.current = false;
  }, [documentId]);

  // Track if content has changed
  useEffect(() => {
    if (content !== initialContentRef.current) {
      hasChangedRef.current = true;
    }
  }, [content]);

  useEffect(() => {
    // Don't save if:
    // - No document ID
    // - No user ID
    // - Content hasn't changed from initial
    if (!documentId || !userId || !hasChangedRef.current) {
      return;
    }

    // Debounce the save operation
    const timeoutId = setTimeout(async () => {
      setIsSaving(true);
      setError(null);

      try {
        // Save to Firestore
        await autoSaveLatexDocument(userId, documentId, content);

        // Save to localStorage cache
        saveLatexDocumentToCache(documentId, content, userId);

        setLastSaved(new Date());
        setIsSaving(false);

        // Update initial content ref after successful save
        initialContentRef.current = content;
        hasChangedRef.current = false;
      } catch (err) {
        console.error('Error auto-saving LaTeX document:', err);
        setError(err as Error);
        setIsSaving(false);
      }
    }, debounceMs);

    // Cleanup timeout on unmount or when dependencies change
    return () => clearTimeout(timeoutId);
  }, [userId, documentId, content, debounceMs]);

  return { isSaving, lastSaved, error };
}
