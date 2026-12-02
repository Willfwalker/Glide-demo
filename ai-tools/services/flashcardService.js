const BaseGeminiService = require('./baseGeminiService');

/**
 * Flashcard Service
 * Handles AI-powered flashcard generation from document content
 */
class FlashcardService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Generate flashcards from document content using Gemini AI
   * @param {Array} documents - Array of document objects with content
   * @param {string} flashcardType - Type of flashcards to generate
   * @param {string} userId - User ID for logging
   * @param {number} count - Number of flashcards to generate (default: 10)
   * @returns {Promise<Array>} Generated flashcards
   */
  async generateFlashcards(documents, flashcardType, userId = 'anonymous', count = 10, additionalContext = null) {
    try {
      console.log(`🔍 [FlashcardService] Generating ${count} ${flashcardType} flashcards from ${documents.length} documents`);

      // Debug log documents received
      documents.forEach((doc, index) => {
        console.log(`🔍 [FlashcardService] Document ${index + 1}:`, {
          id: doc.id,
          name: doc.name,
          type: doc.type,
          contentLength: doc.content?.length || 0,
          hasContent: !!doc.content && doc.content.trim() !== ''
        });
      });

      // Combine all document content
      const combinedContent = documents.map(doc =>
        `Document: ${doc.name}\nContent: ${doc.content}\n\n`
      ).join('');

      console.log(`🔍 [FlashcardService] Combined content length: ${combinedContent.length} characters`);

      // Create prompt based on flashcard type
      const prompt = this.createFlashcardPrompt(combinedContent, flashcardType, count, additionalContext);

      // Use enhanced logging from base service
      const text = await this.generateContent(prompt, { flashcardType, count }, userId, 'flashcards');

      // Parse the response into flashcards
      const flashcards = this.parseFlashcardResponse(text, documents);

      console.log(`Successfully generated ${flashcards.length} flashcards`);
      return flashcards;
    } catch (error) {
      console.error('Error generating flashcards with Gemini:', error);
      throw new Error(`Failed to generate flashcards: ${error.message}`);
    }
  }

  /**
   * Create a prompt for flashcard generation based on type
   * @param {string} content - Combined document content
   * @param {string} flashcardType - Type of flashcards
   * @param {number} count - Number of flashcards to generate
   * @returns {string} Generated prompt
   */
  createFlashcardPrompt(content, flashcardType, count = 10, additionalContext = null) {
    const basePrompt = `
You are an expert educational content creator. Generate high-quality flashcards from the following content.

Content to analyze:
${content}

`;

    const typeSpecificInstructions = {
      'vocab': `
Create vocabulary flashcards with:
- Front: Key term or concept
- Back: Clear, concise definition with context

Focus on important terms, technical vocabulary, and key concepts that students should memorize.
`,
      'long-answer': `
Create long-answer flashcards with:
- Front: Complex question or scenario
- Back: Detailed explanation, analysis, or step-by-step solution

Focus on concepts that require deeper understanding and explanation.
`,
      'concept': `
Create concept flashcards with:
- Front: Key concept or principle
- Back: Explanation of the concept, its importance, and how it relates to other ideas

Focus on fundamental ideas and their relationships.
`,
      'definition': `
Create definition flashcards with:
- Front: Term or concept name
- Back: Brief, precise definition

Focus on clear, memorizable definitions of important terms.
`
    };

    const formatInstructions = `
Format your response as a JSON array of flashcard objects. Each flashcard should have:
{
  "front": "Question or term",
  "back": "Answer or definition"
}

Requirements:
- Generate exactly ${count} flashcards
- Ensure each flashcard tests a distinct concept
- Make fronts clear and specific
- Make backs informative but concise
- Use proper grammar and formatting
- Avoid duplicates

Example format:
[
  {
    "front": "What is a variable in programming?",
    "back": "A variable is a storage location with an associated name that contains data which can be modified during program execution."
  }
]
`;

    let finalPrompt = basePrompt + typeSpecificInstructions[flashcardType] + formatInstructions;

    if (additionalContext && additionalContext.trim()) {
      finalPrompt += `

ADDITIONAL USER INSTRUCTIONS:
${additionalContext.trim()}`;
    }

    return finalPrompt;
  }

  /**
   * Parse Gemini response into flashcard objects
   * @param {string} response - Raw response from Gemini
   * @param {Array} documents - Original documents for metadata
   * @returns {Array} Parsed flashcards
   */
  parseFlashcardResponse(response, documents) {
    try {
      // Try to extract JSON from the response
      let jsonText = response;
      
      // Remove markdown code blocks if present
      jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      
      // Try to find JSON array in the response
      const jsonMatch = jsonText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }

      const parsedFlashcards = JSON.parse(jsonText);

      if (!Array.isArray(parsedFlashcards)) {
        throw new Error('Response is not an array');
      }

      // Add metadata to each flashcard
      const flashcards = parsedFlashcards.map((card, index) => {
        // Use the first document's metadata as default
        const primaryDoc = documents[0];
        
        return {
          id: `generated_${Date.now()}_${index}`,
          front: card.front || '',
          back: card.back || '',
          starred: false,
          documentId: primaryDoc.id,
          courseId: primaryDoc.courseId,
          courseName: primaryDoc.courseName || `Course ${primaryDoc.courseId}`,
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      });

      return flashcards.filter(card => card.front && card.back);
    } catch (error) {
      console.error('Error parsing flashcard response:', error);
      console.log('Raw response:', response);
      
      // Fallback: create a few basic flashcards from the content
      return this.createFallbackFlashcards(documents);
    }
  }


}

module.exports = new FlashcardService();
