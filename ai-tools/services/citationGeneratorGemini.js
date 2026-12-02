const { GoogleGenerativeAI } = require('@google/generative-ai');
const geminiLogger = require('./geminiLogger');

/**
 * Gemini-based Citation Generator Service
 * Uses Gemini 2.5 Pro with Google Search grounding to generate citations
 * This approach uses AI with web search to find and format citations accurately
 */
class CitationGeneratorGemini {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // Using Gemini 2.5 Flash for cost-effectiveness and higher rate limits
    // Flash model is sufficient for citation generation with grounding
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    this.logger = geminiLogger;
  }

  /**
   * Generate a citation using Gemini with Google Search grounding
   * @param {string} input - The input (DOI, URL, title, or any citation source)
   * @param {string} style - The citation style (apa, mla, or chicago)
   * @param {string} userId - User ID for logging (optional)
   * @returns {Promise<string>} - The formatted citation as plain text
   */
  async generateCitation(input, style = 'apa', userId = 'anonymous') {
    const requestLog = this.logger.logRequestStart(
      `Generate ${style} citation for: ${input}`,
      { style, input },
      userId,
      'citation-generator'
    );

    try {
      // Validate input
      if (!input || typeof input !== 'string') {
        throw new Error('Invalid input. Please provide a DOI, URL, title, or citation source.');
      }

      const trimmedInput = input.trim();
      if (trimmedInput.length === 0) {
        throw new Error('Input cannot be empty.');
      }

      // Normalize style
      const normalizedStyle = style.toLowerCase().trim();
      const validStyles = ['apa', 'mla', 'chicago'];
      if (!validStyles.includes(normalizedStyle)) {
        throw new Error(`Invalid citation style. Please use one of: ${validStyles.join(', ')}`);
      }

      // Create a focused prompt that instructs the model to return ONLY the citation
      const prompt = this.buildCitationPrompt(trimmedInput, normalizedStyle);

      // Configure the model with Google Search grounding
      const result = await this.model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools: [{ googleSearch: {} }], // Enable Google Search grounding
        generationConfig: {
          temperature: 0.1, // Low temperature for more consistent, factual output
          maxOutputTokens: 500, // Limit output to keep costs down
        }
      });

      const response = await result.response;
      const citation = response.text().trim();

      // Log successful completion
      await this.logger.logRequestComplete(requestLog, citation, {
        candidateCount: response.candidates?.length || 1,
        finishReason: response.candidates?.[0]?.finishReason || 'unknown',
        style: normalizedStyle,
        inputLength: trimmedInput.length,
        outputLength: citation.length
      });

      console.log(`[Citation Generator Gemini] Successfully generated ${normalizedStyle} citation`);
      return citation;

    } catch (error) {
      // Log error
      await this.logger.logRequestError(requestLog, error);
      console.error('[Citation Generator Gemini] Error:', error.message);
      throw new Error(`Failed to generate citation: ${error.message}`);
    }
  }

  /**
   * Build a focused prompt for citation generation
   * @param {string} input - The citation source
   * @param {string} style - The citation style
   * @returns {string} - The prompt
   */
  buildCitationPrompt(input, style) {
    const styleInstructions = {
      apa: 'APA 7th edition format',
      mla: 'MLA 9th edition format',
      chicago: 'Chicago Manual of Style 17th edition (Notes and Bibliography) format'
    };

    const styleFormat = styleInstructions[style] || styleInstructions.apa;

    return `You are a citation generator. Your task is to generate a properly formatted citation in ${styleFormat}.

Input: ${input}

Instructions:
1. Use web search to find accurate information about this source (author, title, publication date, publisher, URL, DOI, etc.)
2. Generate a complete, properly formatted citation in ${styleFormat}
3. Return ONLY the citation text itself - no explanations, no additional text, no markdown formatting
4. Ensure all formatting (italics, punctuation, capitalization) follows ${styleFormat} exactly
5. If the input is a DOI, resolve it to get full publication details
6. If the input is a URL, extract metadata from the webpage
7. If the input is a title or partial information, search for the complete source details

Return only the formatted citation, nothing else.`;
  }

  /**
   * Generate multiple citations in batch
   * @param {Array<{input: string, style: string}>} inputs - Array of citation requests
   * @param {string} userId - User ID for logging
   * @returns {Promise<Array<{input: string, citation: string, style: string, success: boolean}>>}
   */
  async generateMultipleCitations(inputs, userId = 'anonymous') {
    if (!Array.isArray(inputs)) {
      throw new Error('Invalid input. Expected an array of citation requests.');
    }

    console.log(`[Citation Generator Gemini] Generating ${inputs.length} citations`);

    const results = await Promise.all(
      inputs.map(async ({ input, style = 'apa' }) => {
        try {
          const citation = await this.generateCitation(input, style, userId);
          return {
            input,
            citation,
            style,
            success: true
          };
        } catch (error) {
          console.error(`[Citation Generator Gemini] Error for input "${input}":`, error.message);
          return {
            input,
            citation: `Error: ${error.message}`,
            style,
            success: false
          };
        }
      })
    );

    const successCount = results.filter(r => r.success).length;
    console.log(`[Citation Generator Gemini] Completed ${successCount}/${inputs.length} citations successfully`);

    return results;
  }

  /**
   * Generate citation with retry logic
   * @param {string} input - The citation source
   * @param {string} style - The citation style
   * @param {string} userId - User ID for logging
   * @param {number} maxRetries - Maximum number of retries
   * @returns {Promise<string>} - The formatted citation
   */
  async generateCitationWithRetry(input, style = 'apa', userId = 'anonymous', maxRetries = 3) {
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const citation = await this.generateCitation(input, style, userId);

        if (attempt > 1) {
          console.log(`[Citation Generator Gemini] Succeeded on attempt ${attempt}/${maxRetries}`);
        }

        return citation;
      } catch (error) {
        lastError = error;
        console.error(`[Citation Generator Gemini] Attempt ${attempt}/${maxRetries} failed:`, error.message);

        // If it's a 503 (overloaded) or rate limit error and we have retries left, wait and try again
        if ((error.status === 503 || error.status === 429) && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`[Citation Generator Gemini] Waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // If it's the last attempt or a different error, break
        if (attempt === maxRetries) {
          break;
        }
      }
    }

    throw lastError;
  }

  /**
   * Test the citation generator
   * @returns {Promise<boolean>} - Test result
   */
  async testConnection() {
    try {
      console.log('[Citation Generator Gemini] Testing connection...');
      const testCitation = await this.generateCitation(
        '10.1038/s41586-020-2649-2',
        'apa',
        'test-user'
      );
      
      console.log('[Citation Generator Gemini] Test citation:', testCitation);
      return testCitation.length > 0;
    } catch (error) {
      console.error('[Citation Generator Gemini] Test failed:', error.message);
      return false;
    }
  }
}

module.exports = CitationGeneratorGemini;

