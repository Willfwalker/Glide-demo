import { useState, useRef, useCallback, useEffect } from 'react';
import { captureViewport, CapturedScreenshot } from '@/lib/screenshotCapture';

export interface UseViewportCaptureOptions {
  enabled: boolean; // toggle auto-capture
  cacheTimeMs?: number; // reuse screenshot if captured within this time (default: 30000ms)
  onError?: (error: Error) => void;
}

export interface UseViewportCaptureReturn {
  captureScreenshot: () => Promise<CapturedScreenshot | null>;
  isCapturing: boolean;
  lastCapture: CapturedScreenshot | null;
  error: Error | null;
}

interface CachedScreenshot {
  screenshot: CapturedScreenshot;
  capturedAt: number; // timestamp in milliseconds
}

/**
 * React hook for managing viewport screenshot capture with caching
 *
 * Features:
 * - Automatic caching to avoid redundant captures
 * - Error handling with optional callback
 * - Loading state management
 *
 * @param options Configuration options
 * @returns Screenshot capture function and state
 */
export function useViewportCapture(
  options: UseViewportCaptureOptions
): UseViewportCaptureReturn {
  const { enabled, cacheTimeMs = 30000, onError } = options;

  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Cache stored in ref to persist across re-renders without causing re-renders
  const cacheRef = useRef<CachedScreenshot | null>(null);

  /**
   * Capture viewport screenshot with caching
   * Returns cached screenshot if available and within cache time
   */
  const captureScreenshot = useCallback(async (): Promise<CapturedScreenshot | null> => {
    if (!enabled) {
      return null;
    }

    try {
      setError(null);

      // Check if cached screenshot is still valid
      const now = Date.now();
      const cached = cacheRef.current;

      if (cached && now - cached.capturedAt < cacheTimeMs) {
        return cached.screenshot;
      }

      // Capture new screenshot
      setIsCapturing(true);
      const screenshot = await captureViewport({
        quality: 0.7,
        maxWidth: 1920,
        maxHeight: 1080,
        format: 'jpeg',
      });

      if (!screenshot) {
        return null;
      }

      // Update cache
      cacheRef.current = {
        screenshot,
        capturedAt: now,
      };

      return screenshot;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown screenshot capture error');
      setError(error);

      if (onError) {
        onError(error);
      }

      console.error('Screenshot capture failed:', error);
      return null;
    } finally {
      setIsCapturing(false);
    }
  }, [enabled, cacheTimeMs, onError]);

  /**
   * Clear cache when component unmounts
   */
  useEffect(() => {
    return () => {
      cacheRef.current = null;
    };
  }, []);

  return {
    captureScreenshot,
    isCapturing,
    lastCapture: cacheRef.current?.screenshot ?? null,
    error,
  };
}
