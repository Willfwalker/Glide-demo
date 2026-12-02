const BaseGeminiService = require('./baseGeminiService');

/**
 * Outline Service
 * Handles AI-powered outline improvement and suggestions
 */
class OutlineService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Improve outline with AI suggestions
   * @param {string} outlineText - The outline text to improve
   * @param {string} userId - User ID for logging
   * @returns {Promise<Object>} Improvement suggestions with new outline
   */
  async improveOutline(outlineText, userId = 'anonymous') {
    try {
      console.log('🔍 [OutlineService] Improving outline');

      // Parse the outline to understand its structure
      const outline = JSON.parse(outlineText);

      // Create a readable version of the outline
      const readableOutline = this.formatOutlineForAI(outline);

      const prompt = `You are an expert academic writing assistant. Analyze the following outline and create an improved version.

CURRENT OUTLINE:
${readableOutline}

Please provide:
1. A brief paragraph (2-3 sentences) explaining what's wrong with the current outline and why it needs improvement
2. A complete, improved outline that the user can apply directly

The improved outline should:
- Have clear, descriptive titles
- Include proper introduction, body sections, and conclusion
- Use hierarchical structure (main points and sub-points)
- Be specific and detailed
- Follow academic writing standards

Provide your response in the following JSON format:
{
  "analysis": "Brief paragraph explaining what's wrong and why (2-3 sentences)",
  "improvedOutline": [
    {
      "id": "unique-id-1",
      "text": "Introduction: [Descriptive text]",
      "level": 0
    },
    {
      "id": "unique-id-2",
      "text": "Main Point 1: [Descriptive text]",
      "level": 0
    },
    {
      "id": "unique-id-3",
      "text": "Sub-point explaining main point 1",
      "level": 1
    },
    {
      "id": "unique-id-4",
      "text": "Another sub-point with more detail",
      "level": 1
    },
    {
      "id": "unique-id-5",
      "text": "Main Point 2: [Descriptive text]",
      "level": 0
    },
    {
      "id": "unique-id-6",
      "text": "Conclusion: [Descriptive text]",
      "level": 0
    }
  ]
}

IMPORTANT:
- Each item must have a unique "id" (use format: "item-1", "item-2", etc.)
- "level" must be 0, 1, 2, or 3 (0 = main point, 1 = sub-point, 2 = sub-sub-point, 3 = deepest level)
- "text" should be clear and descriptive
- Include at least 5-8 items in the improved outline
- Make sure the outline is complete and ready to use`;

      const response = await this.generateContent(prompt, { outlineLength: readableOutline.length }, userId, 'outline-improvements');

      // Parse the JSON response
      let improvements;
      try {
        // Try to extract JSON from the response
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          improvements = JSON.parse(jsonMatch[0]);

          // Validate the structure
          if (!improvements.analysis || !improvements.improvedOutline || !Array.isArray(improvements.improvedOutline)) {
            throw new Error('Invalid response structure');
          }

          // Ensure each item has required fields
          improvements.improvedOutline = improvements.improvedOutline.map((item, index) => ({
            id: item.id || `item-${index + 1}`,
            text: item.text || '',
            level: typeof item.level === 'number' ? Math.max(0, Math.min(3, item.level)) : 0
          }));
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        console.error('Error parsing AI response:', parseError);
        console.error('Raw response:', response);
        // Return a default structure if parsing fails
        improvements = {
          analysis: 'Unable to analyze the outline. Please try again with more content.',
          improvedOutline: outline
        };
      }

      console.log('✅ [OutlineService] Successfully generated outline improvements');
      return improvements;
    } catch (error) {
      console.error('Error improving outline with Gemini:', error);
      throw new Error(`Failed to improve outline: ${error.message}`);
    }
  }

  /**
   * Format outline object into readable text for AI
   * @param {Object} outline - The outline object
   * @returns {string} Formatted outline text
   */
  formatOutlineForAI(outline) {
    let formatted = '';
    
    if (outline.title) {
      formatted += `Title: ${outline.title}\n\n`;
    }

    if (outline.introduction) {
      formatted += `Introduction:\n${outline.introduction}\n\n`;
    }

    if (outline.thesis) {
      formatted += `Thesis: ${outline.thesis}\n\n`;
    }

    if (outline.mainPoints && Array.isArray(outline.mainPoints)) {
      formatted += 'Main Points:\n';
      outline.mainPoints.forEach((point, index) => {
        formatted += this.formatPoint(point, index + 1, 0);
      });
    }

    if (outline.conclusion) {
      formatted += `\nConclusion:\n${outline.conclusion}\n`;
    }

    return formatted;
  }

  /**
   * Format a single point with proper indentation
   * @param {Object|string} point - The point to format
   * @param {number} number - The point number
   * @param {number} level - Indentation level
   * @returns {string} Formatted point
   */
  formatPoint(point, number, level) {
    const indent = '  '.repeat(level);
    let formatted = '';

    if (typeof point === 'string') {
      formatted += `${indent}${number}. ${point}\n`;
    } else if (typeof point === 'object') {
      if (point.text) {
        formatted += `${indent}${number}. ${point.text}\n`;
      }
      if (point.subPoints && Array.isArray(point.subPoints)) {
        point.subPoints.forEach((subPoint, index) => {
          formatted += this.formatPoint(subPoint, `${number}.${index + 1}`, level + 1);
        });
      }
    }

    return formatted;
  }
}

module.exports = new OutlineService();

