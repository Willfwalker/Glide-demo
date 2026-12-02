const BaseGeminiService = require('./baseGeminiService');
const JSONParser = require('../utils/jsonParser');

/**
 * Study Guide Service
 * Handles AI-powered study guide generation from document content
 */
class StudyGuideService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Generate study guide from document content using Gemini AI
   * @param {Array} documents - Array of document objects with content
   * @param {string} studyGuideType - Type of study guide to generate
   * @param {string} customPrompt - Optional custom prompt from user
   * @param {string} userId - User ID for logging
   * @returns {Promise<Object>} Generated study guide
   */
  async generateStudyGuide(documents, studyGuideType, customPrompt = null, userId = 'anonymous', additionalContext = null) {
    try {
      console.log(`🔍 [StudyGuideService] Generating ${studyGuideType} study guide from ${documents.length} documents`);

      // Debug log documents received
      documents.forEach((doc, index) => {
        console.log(`🔍 [StudyGuideService] Document ${index + 1}:`, {
          id: doc.id,
          name: doc.name,
          type: doc.type,
          contentLength: doc.content?.length || 0,
          hasContent: !!doc.content && doc.content.trim() !== ''
        });
      });

      // Combine all document content
      const combinedContent = documents.map(doc =>
        `Document: ${doc.name}\nType: ${doc.type}\nContent: ${doc.content}\n\n`
      ).join('');

      console.log(`🔍 [StudyGuideService] Combined content length: ${combinedContent.length} characters`);

      // Create prompt based on study guide type
      const prompt = this.createStudyGuidePrompt(combinedContent, studyGuideType, customPrompt, additionalContext);

      // Use enhanced logging from base service
      const text = await this.generateContent(prompt, { studyGuideType, customPrompt: !!customPrompt }, userId, 'study-guides');

      // Parse the response into a structured study guide
      const studyGuide = this.parseStudyGuideResponse(text, documents, studyGuideType);

      console.log('Successfully generated study guide');
      return studyGuide;
    } catch (error) {
      console.error('Error generating study guide with Gemini:', error);
      throw new Error(`Failed to generate study guide: ${error.message}`);
    }
  }

  /**
   * Create a prompt for study guide generation based on type
   * @param {string} content - Combined document content
   * @param {string} studyGuideType - Type of study guide
   * @param {string} customPrompt - Optional custom prompt
   * @returns {string} Generated prompt
   */
  createStudyGuidePrompt(content, studyGuideType, customPrompt, additionalContext = null) {
    const basePrompt = `
You are an expert educational content creator and study guide specialist. Generate a comprehensive reference guide that provides complete explanations and answers rather than questions or prompts to analyze.

IMPORTANT: This study guide should serve as a complete reference document that students can study from. Provide complete explanations, answers, and information directly. Do NOT use instructional language like "analyze," "explain," "discuss," "identify," "consider," or "examine." Instead, provide the actual information and explanations.

Content to analyze:
${content}

`;

    const typeSpecificInstructions = {
      'comprehensive': `
Create a comprehensive reference guide with:
- Executive summary that presents key topics with complete explanations
- Detailed topic breakdown with full explanations and context
- Important concepts and definitions with thorough descriptions
- Key formulas, equations, or procedures with complete explanations of when and how to use them
- Complete answers to common questions about the material
- Study tips and memory aids with specific techniques

Focus on creating a complete reference that provides all the information students need to understand the topics thoroughly. Present information declaratively with complete explanations.
`,
      'exam-prep': `
Create an exam preparation reference guide with:
- Quick review summary that provides essential information with complete explanations
- Key concepts likely to appear on exams with full descriptions and context
- Important formulas and definitions with complete explanations and applications
- Complete answers to common exam question types with detailed explanations
- Comprehensive strategies for different question formats with specific examples
- Complete review checklist with all necessary information included

Focus on providing complete information that students can reference for exam preparation. Present all answers and explanations directly.
`,
      'concept-map': `
Create a concept-focused reference guide with:
- Complete explanations of concept relationships and connections
- Core concepts with detailed descriptions and full context
- Comprehensive explanations of how concepts build upon each other
- Real-world applications with complete examples and explanations
- Detailed scenarios that demonstrate concept applications
- Complete memory techniques with step-by-step instructions

Focus on providing complete understanding of relationships between ideas with full explanations and context.
`,
      'quick-reference': `
Create a quick reference guide with:
- Condensed but complete summary of all key points with essential details
- Essential facts and figures with context and explanations
- Complete definitions with sufficient detail for understanding
- Bullet-point format that includes complete information for easy scanning
- Highlighted critical information with full explanations
- Complete review checklist with all necessary details

Focus on brevity while providing complete information and explanations that students can reference quickly.
`,
      'custom': customPrompt ? `
Create a reference guide based on this custom request:
${customPrompt}

Ensure the guide provides complete information, explanations, and answers rather than questions or prompts. Present information declaratively and comprehensively.
` : `
Create a comprehensive reference guide that provides complete explanations and information covering all important aspects of the provided content.
`
    };

    const formatInstructions = `
Format your response as a JSON object with the following structure:
{
  "title": "Study Guide Title",
  "summary": "Brief overview of what this study guide covers",
  "sections": [
    {
      "title": "Section Title",
      "content": "Detailed content for this section",
      "subsections": [
        {
          "title": "Subsection Title",
          "content": "Subsection content"
        }
      ]
    }
  ],
  "keyTerms": [
    {
      "term": "Important Term",
      "definition": "Clear definition"
    }
  ],
  "studyTips": [
    "Helpful study tip 1",
    "Helpful study tip 2"
  ],
  "practiceQuestions": [
    {
      "question": "Practice question",
      "answer": "Expected answer or explanation"
    }
  ]
}

Requirements:
- Create 3-8 main sections depending on content complexity
- Include 5-15 key terms with complete definitions
- Provide 3-6 study tips with specific techniques
- Include 3-8 practice questions
- Use clear, declarative language that provides complete information
- Organize information logically from basic to advanced concepts
- Make content comprehensive and serve as a complete reference
- Provide complete explanations rather than questions or prompts
`;

    let finalPrompt = basePrompt + typeSpecificInstructions[studyGuideType] + formatInstructions;

    if (additionalContext && additionalContext.trim()) {
      finalPrompt += `

ADDITIONAL USER INSTRUCTIONS:
${additionalContext.trim()}`;
    }

    return finalPrompt;
  }

  /**
   * Parse Gemini response into study guide object
   * @param {string} response - Raw response from Gemini
   * @param {Array} documents - Original documents for metadata
   * @param {string} studyGuideType - Type of study guide
   * @returns {Object} Parsed study guide
   */
  parseStudyGuideResponse(response, documents, studyGuideType) {
    try {
      // Use the robust JSONParser utility to handle common AI-generated JSON issues
      // like trailing commas, comments, and malformed JSON
      const parsedGuide = JSONParser.parseAIResponse(response, {
        expectArray: false,
        removeMarkdown: true
      });

      // Add metadata to the study guide
      const primaryDoc = documents[0];

      const studyGuide = {
        id: `study_guide_${Date.now()}`,
        title: parsedGuide.title || 'Generated Study Guide',
        summary: parsedGuide.summary || 'AI-generated study guide',
        sections: parsedGuide.sections || [],
        keyTerms: parsedGuide.keyTerms || [],
        studyTips: parsedGuide.studyTips || [],
        practiceQuestions: parsedGuide.practiceQuestions || [],
        type: studyGuideType,
        courseId: primaryDoc.courseId,
        courseName: primaryDoc.courseName || `Course ${primaryDoc.courseId}`,
        documentIds: documents.map(doc => doc.id),
        createdAt: new Date().toISOString(),
        source: 'ai_generated'
      };

      return studyGuide;
    } catch (error) {
      console.error('Error parsing study guide response:', error);
      console.log('Raw response:', response);

      // Throw error instead of creating fallback
      throw new Error(`Failed to parse AI-generated study guide response: ${error.message}`);
    }
  }


}

module.exports = new StudyGuideService();
