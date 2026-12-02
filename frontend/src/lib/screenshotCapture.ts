import { domToJpeg, domToPng } from 'modern-screenshot';

export interface CapturedScreenshot {
  data: string; // base64 encoded (without data URL prefix)
  mimeType: string; // e.g., 'image/jpeg'
  size: number; // bytes
  width: number; // original width
  height: number; // original height
  timestamp: string;
}

export interface ScreenshotOptions {
  quality?: number; // 0.0 - 1.0 (default: 0.7)
  maxWidth?: number; // resize if larger (default: 1920)
  maxHeight?: number; // resize if larger (default: 1080)
  format?: 'png' | 'jpeg'; // default: jpeg for smaller size
}

/**
 * Captures the current viewport as a screenshot using modern-screenshot
 * Supports modern CSS features like oklch() colors
 * Excludes the Learning Assistant panel from the capture
 *
 * @param options Screenshot quality and size options
 * @returns CapturedScreenshot object or null if capture fails
 */
export async function captureViewport(
  options: ScreenshotOptions = {}
): Promise<CapturedScreenshot | null> {
  const {
    quality = 0.7,
    maxWidth = 1920,
    maxHeight = 1080,
    format = 'jpeg'
  } = options;

  try {
    // Get viewport dimensions
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Calculate target dimensions (maintain aspect ratio)
    let targetWidth = viewportWidth;
    let targetHeight = viewportHeight;

    if (viewportWidth > maxWidth || viewportHeight > maxHeight) {
      const widthRatio = maxWidth / viewportWidth;
      const heightRatio = maxHeight / viewportHeight;
      const ratio = Math.min(widthRatio, heightRatio);

      targetWidth = Math.floor(viewportWidth * ratio);
      targetHeight = Math.floor(viewportHeight * ratio);
    }

    // Capture screenshot with modern-screenshot
    // This library natively supports oklch() and all modern CSS - no warnings!
    const captureFunction = format === 'png' ? domToPng : domToJpeg;

    const dataUrl = await captureFunction(document.body, {
      quality,
      scale: Math.min(window.devicePixelRatio || 1, 2), // Cap at 2x to avoid memory issues
      width: targetWidth,
      height: targetHeight,
      // Filter function to exclude elements
      filter: (element) => {
        // Only filter Element nodes (not text nodes, etc.)
        if (!(element instanceof Element)) return true;

        // Exclude Learning Assistant panel
        if (element.id === 'learning-assistant-panel') return false;
        if (element.classList?.contains('learning-assistant-panel')) return false;

        // Exclude modals and dialogs
        if (element.getAttribute('role') === 'dialog') return false;
        if (element.classList?.contains('modal')) return false;

        // Include all other elements
        return true;
      },
      // Enable CORS for cross-origin images
      // @ts-ignore - modern-screenshot types may not include this
      drawImageInterval: 100, // Helps with rendering stability
    });

    if (!dataUrl) {
      console.error('Screenshot capture returned no data');
      return null;
    }

    // Strip data URL prefix to get base64 only
    const base64Data = dataUrl.split(',')[1];
    if (!base64Data) {
      console.error('Failed to extract base64 data from data URL');
      return null;
    }

    // Calculate size in bytes
    let size = Math.ceil((base64Data.length * 3) / 4);
    let finalDataUrl = dataUrl;
    let finalBase64 = base64Data;
    let currentQuality = quality;

    // If screenshot is too large (>1MB), reduce quality
    const maxSizeBytes = 1 * 1024 * 1024; // 1MB limit
    while (size > maxSizeBytes && currentQuality > 0.3 && format === 'jpeg') {
      currentQuality -= 0.1;

      // Re-capture with lower quality
      finalDataUrl = await domToJpeg(document.body, {
        quality: currentQuality,
        scale: Math.min(window.devicePixelRatio || 1, 2),
        width: targetWidth,
        height: targetHeight,
        filter: (element) => {
          if (!(element instanceof Element)) return true;
          if (element.id === 'learning-assistant-panel') return false;
          if (element.classList?.contains('learning-assistant-panel')) return false;
          if (element.getAttribute('role') === 'dialog') return false;
          if (element.classList?.contains('modal')) return false;
          return true;
        },
      });

      finalBase64 = finalDataUrl.split(',')[1];
      size = Math.ceil((finalBase64.length * 3) / 4);
    }

    // If still too large, return null
    if (size > maxSizeBytes) {
      console.error(`Screenshot too large even at minimum quality: ${(size / 1024 / 1024).toFixed(2)}MB`);
      return null;
    }

    const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';

    return {
      data: finalBase64,
      mimeType,
      size,
      width: targetWidth,
      height: targetHeight,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Screenshot capture failed:', error);
    return null;
  }
}

/**
 * Compresses an image data URL to reduce file size
 *
 * @param dataUrl Data URL of the image
 * @param maxSizeMB Maximum size in megabytes
 * @returns Compressed data URL or original if compression fails
 */
export async function compressImage(
  dataUrl: string,
  maxSizeMB: number = 2
): Promise<string> {
  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  try {
    // Load image
    const img = new Image();
    img.src = dataUrl;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('Failed to get 2D context for compression');
      return dataUrl;
    }

    ctx.drawImage(img, 0, 0);

    // Try different quality levels
    let quality = 0.9;
    let compressedDataUrl = dataUrl;

    while (quality > 0.1) {
      compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      const size = Math.ceil((compressedDataUrl.length * 3) / 4);

      if (size <= maxSizeBytes) {
        break;
      }

      quality -= 0.1;
    }

    return compressedDataUrl;
  } catch (error) {
    console.error('Image compression failed:', error);
    return dataUrl;
  }
}
