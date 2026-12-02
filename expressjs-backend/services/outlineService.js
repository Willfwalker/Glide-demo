const BaseGeminiService = require('./baseGeminiService');

/**
 * Outline Service
 * Handles AI-powered outline improvement and analysis
 */
class OutlineService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Improve outline structure and content using Gemini AI
   * @param {Object} outline - Outline object with title, introduction, thesis, points, conclusion
   * @returns {Promise<Object>} Improved outline with suggestions
   */
  async improveOutline(outline) {
    try {
      console.log('Analyzing outline for improvements...');

      // Create prompt for outline improvement
      const prompt = this.createOutlineImprovementPrompt(outline);

      console.log('Sending request to Gemini AI for outline improvement...');
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('Received outline improvement response from Gemini AI');

      // Parse the response into structured improvements
      const improvements = this.parseOutlineImprovementResponse(text, outline);

      console.log('Successfully generated outline improvements');
      return improvements;
    } catch (error) {
      console.error('Error improving outline with Gemini:', error);
      throw new Error(`Failed to improve outline: ${error.message}`);
    }
  }

  /**
   * Create prompt for outline improvement
   * @param {Object} outline - Outline object
   * @returns {string} Formatted prompt
   */
  createOutlineImprovementPrompt(outline) {
    const pointsText = outline.points.map((point, index) => {
      const subpointsText = point.subpoints.map((subpoint, subIndex) =>
        `    ${String.fromCharCode(97 + subIndex)}. ${subpoint.text}`
      ).join('\n');

      return `${index + 1}. ${point.text}${subpointsText ? '\n' + subpointsText : ''}`;
    }).join('\n');

    return `You are an expert writing tutor analyzing an academic outline. Provide detailed, constructive feedback and specific improvement suggestions.

Current Outline:
Title: ${outline.title || '[No title provided]'}

Introduction: ${outline.introduction || '[No introduction provided]'}

Thesis Statement: ${outline.thesis || '[No thesis provided]'}

Main Points:
${pointsText || '[No main points provided]'}

Conclusion: ${outline.conclusion || '[No conclusion provided]'}

Please analyze this outline and provide improvement suggestions in the following JSON format:

{
  "overallAssessment": "Brief overall assessment of the outline's strengths and weaknesses",
  "structureScore": "Score from 1-10 for logical structure and organization",
  "suggestions": {
    "title": "Specific suggestions for improving the title (if needed)",
    "introduction": "Specific suggestions for improving the introduction",
    "thesis": "Specific suggestions for improving the thesis statement",
    "mainPoints": [
      {
        "pointIndex": 0,
        "originalText": "Original point text",
        "suggestion": "Specific improvement suggestion",
        "reasoning": "Why this improvement would help"
      }
    ],
    "conclusion": "Specific suggestions for improving the conclusion",
    "structure": "Suggestions for overall structure and organization",
    "additionalPoints": "Suggestions for additional points that might strengthen the outline"
  },
  "improvedOutline": {
    "title": "Improved title suggestion",
    "introduction": "Improved introduction suggestion",
    "thesis": "Improved thesis statement suggestion",
    "points": [
      {
        "text": "Improved main point text",
        "subpoints": [
          {"text": "Improved subpoint text"}
        ]
      }
    ],
    "conclusion": "Improved conclusion suggestion"
  },
  "keyStrengths": ["List of current strengths to maintain"],
  "priorityImprovements": ["List of most important improvements to focus on"]
}

Focus on:
- Logical flow and organization
- Clarity and specificity of points
- Strength of thesis statement
- Balance between main points
- Coherence between introduction, body, and conclusion
- Academic writing best practices
- Specific, actionable suggestions`;
  }

  /**
   * Parse outline improvement response from Gemini AI
   * @param {string} response - Raw response from Gemini
   * @param {Object} originalOutline - Original outline object
   * @returns {Object} Parsed improvement suggestions
   */
  parseOutlineImprovementResponse(response, originalOutline) {
    try {
      console.log('Parsing outline improvement response...');

      // Clean up the response
      let jsonText = response.trim();

      // Remove markdown code blocks if present
      jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

      // Remove any text before the first {
      const startIndex = jsonText.indexOf('{');
      if (startIndex > 0) {
        jsonText = jsonText.substring(startIndex);
      }

      // Remove any text after the last }
      const endIndex = jsonText.lastIndexOf('}');
      if (endIndex > 0) {
        jsonText = jsonText.substring(0, endIndex + 1);
      }

      const parsedResponse = JSON.parse(jsonText);

      // Structure the improvement response
      const improvements = {
        id: `outline_improvement_${Date.now()}`,
        originalOutline: originalOutline,
        overallAssessment: parsedResponse.overallAssessment || 'Analysis completed',
        structureScore: parsedResponse.structureScore || 7,
        suggestions: parsedResponse.suggestions || {},
        improvedOutline: parsedResponse.improvedOutline || originalOutline,
        keyStrengths: parsedResponse.keyStrengths || [],
        priorityImprovements: parsedResponse.priorityImprovements || [],
        createdAt: new Date().toISOString(),
        source: 'ai_generated'
      };

      return improvements;
    } catch (error) {
      console.error('Error parsing outline improvement response:', error);
      console.log('Raw response:', response);

      // Fallback: create basic improvement suggestions
      return this.createFallbackOutlineImprovement(originalOutline);
    }
  }

  /**
   * Create fallback outline improvement if AI parsing fails
   * @param {Object} originalOutline - Original outline object
   * @returns {Object} Basic improvement suggestions
   */
  createFallbackOutlineImprovement(originalOutline) {
    console.log('Creating fallback outline improvement');

    return {
      id: `fallback_improvement_${Date.now()}`,
      originalOutline: originalOutline,
      overallAssessment: 'Your outline shows good organization. Consider strengthening your thesis statement and ensuring each main point directly supports your argument.',
      structureScore: 7,
      suggestions: {
        title: originalOutline.title ? null : 'Consider adding a clear, descriptive title that reflects your main argument.',
        introduction: 'Ensure your introduction provides context and leads naturally to your thesis statement.',
        thesis: 'Make sure your thesis is specific, arguable, and clearly states your main position.',
        mainPoints: originalOutline.points.map((point, index) => ({
          pointIndex: index,
          originalText: point.text,
          suggestion: 'Consider making this point more specific and ensuring it directly supports your thesis.',
          reasoning: 'Specific points are more persuasive and easier to develop with evidence.'
        })),
        conclusion: 'Your conclusion should restate your thesis and summarize how your main points support your argument.',
        structure: 'Ensure logical flow between points and consider if they are arranged in order of importance.',
        additionalPoints: 'Consider if you need additional points to fully support your thesis or if any current points could be combined.'
      },
      improvedOutline: originalOutline,
      keyStrengths: ['Clear organization', 'Good use of main points and subpoints'],
      priorityImprovements: ['Strengthen thesis statement', 'Make main points more specific', 'Ensure logical flow'],
      createdAt: new Date().toISOString(),
      source: 'ai_fallback'
    };
  }
}

module.exports = new OutlineService();
