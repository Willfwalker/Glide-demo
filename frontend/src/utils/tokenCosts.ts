/**
 * Token Costs for Study Center Tools
 * Maps tool IDs to their token costs
 */

export const TOOL_TOKEN_COSTS: Record<string, number> = {
  // AI-Powered Tools
  'learn': 1, // Learning assistant query
  'video-recommender': 1, // Simple AI query
  'document-analyzer': 5, // Document analysis
  'proof-reader': 5, // Essay proofreading with grading
  'improve-my-grade': 2, // Grade improvement suggestions
  'chat-about-notes': 1, // Notes chat (per message)

  // Study Creation Tools
  'flashcard-maker': 2, // Flashcard generation
  'study-guide-maker': 3, // Study guide generation
  'practice-quiz-maker': 2, // Practice quiz generation
  'citation-generator': 1, // Citation generation
  'guided-notes': 0, // No AI, just templates
  'math-notes': 0, // No AI, just editor
  'outline-builder': 2, // Outline generation
  'timeline-builder': 0, // Manual timeline creation
  'lecture-notetaker': 10, // Lecture notes (flat rate per lecture)

  // Study Techniques & Utilities
  'study-techniques': 0, // Informational only
  'ocr-scanner': 5, // OCR processing
  'graphing-calculator': 0, // No AI

  // Saved Content (no costs - just viewing)
  'saved-study-guides': 0,
  'saved-practice-quizzes': 0,
  'saved-flashcards': 0,
  'saved-outlines': 0,
  'past-notes-viewer': 0,
  'saved-bibliographies': 0,
};

/**
 * Get the token cost for a specific tool
 * @param toolId - The tool identifier
 * @returns The token cost (0 if free/not found)
 */
export function getToolTokenCost(toolId: string): number {
  return TOOL_TOKEN_COSTS[toolId] ?? 0;
}

/**
 * Check if a tool requires tokens
 * @param toolId - The tool identifier
 * @returns True if the tool requires tokens
 */
export function toolRequiresTokens(toolId: string): boolean {
  return getToolTokenCost(toolId) > 0;
}
