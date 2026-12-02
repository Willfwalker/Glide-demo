/**
 * Utility functions for parsing JSON responses from AI services
 * Handles common issues like comments, trailing commas, and malformed JSON
 */

class JSONParser {
  /**
   * Clean JSON text to remove common AI-generated issues
   * @param {string} jsonText - Raw JSON text
   * @returns {string} Cleaned JSON text
   */
  static cleanJsonText(jsonText) {
    // Remove JavaScript-style comments (// comments)
    jsonText = jsonText.replace(/\/\/.*$/gm, '');

    // Remove multi-line comments (/* comments */)
    jsonText = jsonText.replace(/\/\*[\s\S]*?\*\//g, '');

    // Remove trailing commas before closing brackets/braces
    jsonText = jsonText.replace(/,(\s*[}\]])/g, '$1');

    // Fix common quote issues - ensure all property names are quoted
    jsonText = jsonText.replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g, '$1"$2":');

    // Remove any remaining trailing commas at the end of arrays/objects
    jsonText = jsonText.replace(/,\s*}/g, '}');
    jsonText = jsonText.replace(/,\s*]/g, ']');

    return jsonText;
  }

  /**
   * Repair unescaped control characters inside JSON string values
   * Walks character-by-character to properly handle content inside quotes
   * @param {string} jsonText - JSON text that may have unescaped characters in strings
   * @returns {string} Repaired JSON text
   */
  static repairStringValues(jsonText) {
    let result = '';
    let inString = false;
    let i = 0;

    while (i < jsonText.length) {
      const ch = jsonText[i];

      if (inString) {
        if (ch === '\\') {
          // Escaped character — keep the backslash and the next char as-is
          result += ch;
          i++;
          if (i < jsonText.length) {
            result += jsonText[i];
          }
        } else if (ch === '"') {
          // End of string
          result += ch;
          inString = false;
        } else if (ch === '\n') {
          result += '\\n';
        } else if (ch === '\r') {
          result += '\\r';
        } else if (ch === '\t') {
          result += '\\t';
        } else {
          result += ch;
        }
      } else {
        if (ch === '"') {
          inString = true;
        }
        result += ch;
      }
      i++;
    }

    return result;
  }

  /**
   * Extract and parse JSON from AI response text
   * @param {string} response - Raw response from AI
   * @param {Object} options - Parsing options
   * @param {boolean} options.expectArray - Whether to expect a JSON array instead of object
   * @param {boolean} options.removeMarkdown - Whether to remove markdown code blocks
   * @returns {Object|Array} Parsed JSON
   * @throws {Error} If JSON cannot be parsed
   */
  static parseAIResponse(response, options = {}) {
    const { expectArray = false, removeMarkdown = true } = options;
    
    try {
      let jsonText = response.trim();

      // Remove markdown code blocks if requested
      if (removeMarkdown) {
        jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      }

      // Extract JSON based on expected type
      if (expectArray) {
        // For arrays, find first [ and last ]
        const startIndex = jsonText.indexOf('[');
        const lastIndex = jsonText.lastIndexOf(']');
        
        if (startIndex !== -1 && lastIndex !== -1 && lastIndex > startIndex) {
          jsonText = jsonText.substring(startIndex, lastIndex + 1);
        }
      } else {
        // For objects, find first { and last }
        const startIndex = jsonText.indexOf('{');
        const lastIndex = jsonText.lastIndexOf('}');
        
        if (startIndex !== -1 && lastIndex !== -1 && lastIndex > startIndex) {
          jsonText = jsonText.substring(startIndex, lastIndex + 1);
        }
      }

      // Clean up common JSON issues
      jsonText = this.cleanJsonText(jsonText);

      // Try parsing, and if it fails, attempt to repair unescaped string characters
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (initialError) {
        console.warn('Initial JSON parse failed, attempting string repair:', initialError.message);
        const repaired = this.repairStringValues(jsonText);
        parsed = JSON.parse(repaired);
      }
      
      // Validate expected type
      if (expectArray && !Array.isArray(parsed)) {
        throw new Error('Expected JSON array but got object');
      }
      
      if (!expectArray && Array.isArray(parsed)) {
        throw new Error('Expected JSON object but got array');
      }

      return parsed;
    } catch (error) {
      console.error('JSON parsing error:', error.message);
      console.error('Raw response:', response);
      throw new Error(`Failed to parse AI response: ${error.message}`);
    }
  }

  /**
   * Safe JSON parse with fallback
   * @param {string} response - Raw response from AI
   * @param {Function} fallbackFn - Function to call if parsing fails
   * @param {Object} options - Parsing options
   * @returns {Object|Array} Parsed JSON or fallback result
   */
  static safeParseAIResponse(response, fallbackFn, options = {}) {
    try {
      return this.parseAIResponse(response, options);
    } catch (error) {
      console.warn('JSON parsing failed, using fallback:', error.message);
      return fallbackFn ? fallbackFn(response, error) : null;
    }
  }
}

module.exports = JSONParser;
