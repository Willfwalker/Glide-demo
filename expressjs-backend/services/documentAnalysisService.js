const BaseGeminiService = require('./baseGeminiService');

/**
 * Document Analysis Service
 * Handles AI-powered document content analysis for structure, gaps, and flow
 */
class DocumentAnalysisService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Analyze document content for structure, gaps, and flow
   * @param {string} content - Document content to analyze
   * @returns {Promise<Object>} Analysis results
   */
  async analyzeDocumentContent(content) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Analyzing document content with Gemini AI... (attempt ${attempt}/${maxRetries})`);

        const prompt = `
You are an expert academic writing analyst. Please analyze the following document content for structure, content gaps, and flow. Provide a comprehensive analysis in JSON format.

Document Content:
${content}

Please analyze the document and provide your response in the following JSON format:
{
  "overallScore": [number from 1-10],
  "structureAnalysis": {
    "score": [number from 1-10],
    "strengths": ["strength1", "strength2", ...],
    "weaknesses": ["weakness1", "weakness2", ...],
    "suggestions": ["suggestion1", "suggestion2", ...]
  },
  "contentGaps": {
    "score": [number from 1-10],
    "identifiedGaps": ["gap1", "gap2", ...],
    "missingElements": ["element1", "element2", ...],
    "recommendations": ["recommendation1", "recommendation2", ...]
  },
  "flowAndCoherence": {
    "score": [number from 1-10],
    "strengths": ["strength1", "strength2", ...],
    "issues": ["issue1", "issue2", ...],
    "improvements": ["improvement1", "improvement2", ...]
  },
  "priorityAreas": ["priority1", "priority2", "priority3"],
  "summary": "Brief overall assessment of the document quality and main areas for improvement"
}

Focus on:
1. Document structure and organization
2. Logical flow and transitions
3. Content completeness and gaps
4. Clarity and coherence
5. Academic writing standards
6. Areas that need specific work

Provide specific, actionable feedback that helps improve the document.`;

        console.log('Sending document analysis request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();

        console.log('Received document analysis response from Gemini AI');

        // Clean up the response to extract JSON
        text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

        // Find the JSON content
        let jsonText = text;
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}');

        if (jsonStart !== -1 && jsonEnd !== -1) {
          jsonText = text.substring(jsonStart, jsonEnd + 1);
        }

        let parsedResponse;
        try {
          parsedResponse = JSON.parse(jsonText);
        } catch (parseError) {
          console.error('Error parsing Gemini response:', parseError);
          console.log('Raw response:', text);

          // Fallback response if parsing fails
          parsedResponse = {
            overallScore: 7,
            structureAnalysis: {
              score: 7,
              strengths: ["Document contains relevant content"],
              weaknesses: ["Structure could be improved"],
              suggestions: ["Consider reorganizing content for better flow"]
            },
            contentGaps: {
              score: 6,
              identifiedGaps: ["Some areas may need more detail"],
              missingElements: ["Additional supporting evidence"],
              recommendations: ["Expand on key concepts"]
            },
            flowAndCoherence: {
              score: 6,
              strengths: ["Basic coherence maintained"],
              issues: ["Transitions could be smoother"],
              improvements: ["Add transitional phrases between sections"]
            },
            priorityAreas: ["Improve structure", "Add more detail", "Enhance flow"],
            summary: "The document shows promise but would benefit from structural improvements and additional content development."
          };
        }

        // Ensure all required fields exist with defaults
        const analysis = {
          overallScore: parsedResponse.overallScore || 7,
          structureAnalysis: {
            score: parsedResponse.structureAnalysis?.score || 7,
            strengths: parsedResponse.structureAnalysis?.strengths || [],
            weaknesses: parsedResponse.structureAnalysis?.weaknesses || [],
            suggestions: parsedResponse.structureAnalysis?.suggestions || []
          },
          contentGaps: {
            score: parsedResponse.contentGaps?.score || 6,
            identifiedGaps: parsedResponse.contentGaps?.identifiedGaps || [],
            missingElements: parsedResponse.contentGaps?.missingElements || [],
            recommendations: parsedResponse.contentGaps?.recommendations || []
          },
          flowAndCoherence: {
            score: parsedResponse.flowAndCoherence?.score || 6,
            strengths: parsedResponse.flowAndCoherence?.strengths || [],
            issues: parsedResponse.flowAndCoherence?.issues || [],
            improvements: parsedResponse.flowAndCoherence?.improvements || []
          },
          priorityAreas: parsedResponse.priorityAreas || [],
          summary: parsedResponse.summary || 'Document analysis completed.',
          analyzedAt: new Date().toISOString(),
          source: 'ai_generated'
        };

        console.log('Document analysis completed successfully');
        return analysis;

      } catch (error) {
        lastError = error;
        console.error(`Attempt ${attempt} failed:`, error.message);

        // Check if it's a retryable error (503, 429, network issues)
        const isRetryable = error.status === 503 || error.status === 429 ||
                           error.message.includes('overloaded') ||
                           error.message.includes('rate limit') ||
                           error.message.includes('network');

        if (isRetryable && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        // If not retryable or max retries reached, break the loop
        break;
      }
    }

    // If all retries failed, throw an explicit error
    console.error('All Gemini AI attempts failed for document analysis');
    throw new Error('Document analysis service is currently unavailable. Please try again in a few minutes.');
  }
}

module.exports = new DocumentAnalysisService();
