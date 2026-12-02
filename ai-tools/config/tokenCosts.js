/**
 * Token Costs Configuration
 * Defines the cost in tokens for each AI tool operation
 *
 * Token allocation per plan:
 * - Glide: 20 tokens/month
 * - Pro: 100 tokens/month
 * - Ultimate: 300 tokens/month
 */

const TOKEN_COSTS = {
  // Heavy operations (transcription/OCR)
  LECTURE_NOTES: 1,                // Dynamic: 1 token per 6 minutes (calculated in controller after transcription)
  OCR: 5,                          // OCR processing
  DOCUMENT_ANALYSIS: 5,            // Large PDF analysis
  PROOF_READER: 5,                  // Essay proofreading with grading

  // Medium-heavy operations
  STUDY_GUIDE: 3,                  // Study guide generation
  PRACTICE_QUIZ: 2,                // Practice quiz generation

  // Medium operations
  FLASHCARD_GENERATION: 2,         // Flashcard set generation
  WEEKLY_PLANNER: 2,               // AI weekly planning
  GRADE_IMPROVEMENT: 2,            // Grade improvement suggestions

  // Light operations
  CITATION_GENERATOR: 1,           // Citation generation
  LEARNING_ASSISTANT: 1,           // Learning assistant query (per message)
  NOTES_CHAT: 1,                   // Notes chat (per message)
  SIMPLE_QUERY: 1,                 // Any simple AI query

  // Add more tools as needed
  DOCUMENT_CHAT: 1,                // Document chat (per message)
  SUMMARY_GENERATION: 2,           // Document summary
  OUTLINE_GENERATION: 2,           // Outline generation
  ASSIGNMENT_HELPER: 2,            // Assignment helper
};

/**
 * Get token cost for a specific tool
 * @param {string} toolName - Name of the AI tool
 * @returns {number} Token cost (defaults to 1 if not found)
 */
function getTokenCost(toolName) {
  const normalizedName = toolName.toUpperCase().replace(/[- ]/g, '_');
  return TOKEN_COSTS[normalizedName] || 1; // Default to 1 token if not found
}

/**
 * Get all token costs as an object
 * @returns {Object} All token costs
 */
function getAllTokenCosts() {
  return { ...TOKEN_COSTS };
}

/**
 * Check if a tool requires tokens
 * @param {string} toolName - Name of the AI tool
 * @returns {boolean} True if tool requires tokens
 */
function requiresTokens(toolName) {
  return getTokenCost(toolName) > 0;
}

/**
 * Calculate token cost for lecture notes based on audio duration
 * Formula: 1 token per 6 minutes of audio (360 seconds)
 * @param {number} durationInSeconds - Audio duration in seconds
 * @returns {number} Token cost (minimum 1 token)
 */
function calculateLectureNotesTokenCost(durationInSeconds) {
  if (!durationInSeconds || durationInSeconds <= 0) {
    return 1; // Minimum 1 token for any lecture
  }

  const tokensNeeded = Math.ceil(durationInSeconds / 360); // 360 seconds = 6 minutes
  return Math.max(1, tokensNeeded); // Ensure at least 1 token
}

module.exports = {
  TOKEN_COSTS,
  getTokenCost,
  getAllTokenCosts,
  requiresTokens,
  calculateLectureNotesTokenCost
};
