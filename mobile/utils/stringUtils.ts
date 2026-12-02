/**
 * String utility functions for the mobile app
 */

/**
 * Strip HTML tags and decode HTML entities from a string
 * Preserves line breaks from HTML structure
 */
export function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Strip HTML tags for preview text (collapses whitespace)
 */
export function stripHtmlForPreview(html: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncate text at word boundaries
 */
export function truncateText(text: string, maxLength: number = 80): string {
  const cleaned = stripHtmlForPreview(text);
  if (cleaned.length <= maxLength) return cleaned;

  const truncated = cleaned.substring(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  return truncated.substring(0, lastSpace > maxLength * 0.7 ? lastSpace : maxLength) + "…";
}

// URL regex pattern
const URL_REGEX = /(https?:\/\/[^\s]+)/g;

// Image tag regex pattern
const IMG_REGEX = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;

export interface ExtractedImage {
  url: string;
  alt?: string;
}

/**
 * Extract image URLs from HTML content
 */
export function extractImagesFromHtml(html: string): ExtractedImage[] {
  if (!html) return [];

  const images: ExtractedImage[] = [];
  let match;

  // Reset regex state
  IMG_REGEX.lastIndex = 0;

  while ((match = IMG_REGEX.exec(html)) !== null) {
    const url = match[1];
    // Extract alt attribute if present
    const altMatch = match[0].match(/alt=["']([^"']*?)["']/i);
    images.push({
      url,
      alt: altMatch ? altMatch[1] : undefined,
    });
  }

  return images;
}

export interface TextSegment {
  type: "text" | "link";
  value: string;
}

/**
 * Parse text and return array of text/link segments for rendering
 */
export function parseContentWithLinks(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  // Reset regex state
  URL_REGEX.lastIndex = 0;

  let match;
  while ((match = URL_REGEX.exec(text)) !== null) {
    // Add text before the URL
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    // Add the URL
    segments.push({ type: "link", value: match[0] });
    lastIndex = match.index + match[0].length;
  }

  // Add remaining text after last URL
  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}
