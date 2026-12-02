const BaseGeminiService = require('./baseGeminiService');

/**
 * Proof Reader Service
 * Handles AI-powered essay proofreading with grading, rubric breakdown, and inline critiques
 */
class ProofReaderService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Proofread an essay with grading and critiques
   * @param {string} essayText - The full essay text to proofread
   * @param {string} context - Optional context (essay prompt, rubric, etc.)
   * @returns {Promise<Object>} Proofreading results with grade, rubric, and critiques
   */
  async proofreadEssay(essayText, context = '') {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[ProofReader] Proofreading essay with Gemini AI (attempt ${attempt}/${maxRetries}), length: ${essayText.length} chars`);

        const prompt = this._buildPrompt(essayText, context);

        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();

        console.log('[ProofReader] Received response from Gemini AI');

        // Clean up the response to extract JSON
        text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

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
          console.error('[ProofReader] Error parsing Gemini response:', parseError);
          console.log('[ProofReader] Raw response:', text.substring(0, 500));
          parsedResponse = this._getFallbackResponse();
        }

        const normalized = this._normalizeResponse(parsedResponse);
        normalized.proofreadAt = new Date().toISOString();
        normalized.source = 'ai_generated';

        console.log('[ProofReader] Proofreading completed successfully');
        return normalized;

      } catch (error) {
        lastError = error;
        console.error(`[ProofReader] Attempt ${attempt} failed:`, error.message);

        const isRetryable = error.status === 503 || error.status === 429 ||
                           error.message?.includes('overloaded') ||
                           error.message?.includes('rate limit') ||
                           error.message?.includes('network');

        if (isRetryable && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000;
          console.log(`[ProofReader] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        break;
      }
    }

    console.error('[ProofReader] All Gemini AI attempts failed');
    throw new Error('Proofreading service is currently unavailable. Please try again in a few minutes.');
  }

  _buildPrompt(essayText, context) {
    const contextSection = context
      ? `\nAdditional Context (essay prompt, rubric, or assignment details provided by the student):\n${context}\n`
      : '';

    const rubricInstruction = context
      ? `If the student provided a rubric or grading criteria above, use that for grading. Otherwise, use the default rubric below.`
      : `Use the following default rubric for grading:`;

    return `You are an expert academic writing proofreader and essay grader. Analyze the following essay thoroughly.
${contextSection}
${rubricInstruction}

Default Rubric (100 points total):
- Thesis & Argument: 20 points (clarity of thesis, strength of argument, persuasiveness)
- Evidence & Support: 20 points (use of evidence, citations, examples, data)
- Organization & Structure: 20 points (intro/body/conclusion, paragraph structure, logical ordering)
- Clarity & Style: 15 points (sentence clarity, word choice, tone, readability)
- Grammar & Mechanics: 15 points (spelling, punctuation, grammar, formatting)
- Originality & Critical Thinking: 10 points (unique insights, depth of analysis, critical engagement)

Essay Content:
${essayText}

CRITICAL INSTRUCTIONS FOR CRITIQUE TEXT MATCHING:
- For each critique, the "text" field MUST be an EXACT substring copied directly from the essay above.
- Do NOT paraphrase or summarize — copy the exact characters as they appear in the essay.
- Keep quoted text to 1-3 sentences maximum for precise highlighting.
- Every critique "text" value must be findable via exact string search in the essay content.

GRADING INSTRUCTIONS:
- Grade the essay HONESTLY based on its actual quality. Do NOT default to a B+ or 87.
- A poorly written essay should receive a low score (e.g. 40-60). An average essay should score around 70-75. Only truly excellent essays deserve 90+.
- Use the FULL range of scores: a weak category should get 5-10 out of 20, not 15-18.
- The letter grade and score must accurately reflect the essay's quality. Do not inflate grades.
- For each rubric category, if you do NOT award the maximum score, you MUST explicitly state in the feedback what specific improvements would earn the remaining points. For example, if you give 18/20, explain exactly what 2 points worth of improvement looks like.
- If the writing genuinely deserves a perfect score in a category, give it a perfect score. Do not reflexively withhold points.

GRAMMAR DEEP ANALYSIS:
You must perform an exhaustive grammar analysis. Find ALL grammar errors including but not limited to:
- Spelling mistakes and typos
- Punctuation errors (missing commas, semicolons, periods, apostrophes)
- Subject-verb agreement issues
- Tense consistency problems
- Comma splices and run-on sentences
- Sentence fragments
- Misused words (affect/effect, their/there/they're, its/it's, etc.)
- Awkward or unclear phrasing
- Missing or incorrect articles (a, an, the)
- Pronoun ambiguity or incorrect pronoun reference
- Parallel structure violations
- Dangling or misplaced modifiers
- Redundant or wordy expressions
For grammar critiques, quote individual words or SHORT phrases (not whole sentences). Be granular — flag each individual error separately.

Respond with ONLY a JSON object in this exact format (no markdown, no explanation, just JSON):
{
  "grade": {
    "letter": "<letter grade, e.g. A, A-, B+, B, B-, C+, C, C-, D, F>",
    "score": <total numeric score out of 100>,
    "rubricBreakdown": [
      { "category": "Thesis & Argument", "score": <0-20>, "maxScore": 20, "feedback": "<specific feedback>" },
      { "category": "Evidence & Support", "score": <0-20>, "maxScore": 20, "feedback": "<specific feedback>" },
      { "category": "Organization & Structure", "score": <0-20>, "maxScore": 20, "feedback": "<specific feedback>" },
      { "category": "Clarity & Style", "score": <0-15>, "maxScore": 15, "feedback": "<specific feedback>" },
      { "category": "Grammar & Mechanics", "score": <0-15>, "maxScore": 15, "feedback": "<specific feedback>" },
      { "category": "Originality & Critical Thinking", "score": <0-10>, "maxScore": 10, "feedback": "<specific feedback>" }
    ]
  },
  "critiques": [
    {
      "id": "1",
      "text": "exact quoted text from the essay",
      "type": "grammar",
      "severity": "high",
      "critique": "explanation of the issue",
      "suggestion": "suggested fix or improvement",
      "correctedText": "the corrected version of the quoted text"
    }
  ],
  "overallFeedback": "2-3 sentence summary of the essay quality and key areas for improvement"
}

Rules:
- For "type": use one of: grammar, structure, clarity, style, argument, evidence
- For "severity": use one of: high, medium, low
- Provide 15-40 critiques, with AT LEAST 10 being grammar-type critiques
- For grammar critiques, always include "correctedText" with the fixed version of the quoted text
- For non-grammar critiques (structure, clarity, style, argument, evidence), "correctedText" can be empty
- Ensure the grade score equals the sum of all rubric category scores
- Be constructive and specific in all feedback
- Do NOT critique the essay for missing citations, lack of in-text citations, or bibliography formatting. Ignore citation-related issues entirely.`;
  }

  _normalizeResponse(parsed) {
    return {
      grade: {
        letter: parsed.grade?.letter || 'N/A',
        score: parsed.grade?.score || 0,
        rubricBreakdown: (parsed.grade?.rubricBreakdown || []).map(item => ({
          category: item.category || 'Unknown',
          score: item.score || 0,
          maxScore: item.maxScore || 0,
          feedback: item.feedback || ''
        }))
      },
      critiques: (parsed.critiques || []).map((c, i) => ({
        id: c.id || String(i + 1),
        text: c.text || '',
        type: c.type || 'clarity',
        severity: c.severity || 'medium',
        critique: c.critique || '',
        suggestion: c.suggestion || '',
        correctedText: c.correctedText || ''
      })),
      overallFeedback: parsed.overallFeedback || 'Proofreading completed.'
    };
  }

  _getFallbackResponse() {
    return {
      grade: { letter: 'N/A', score: 0, rubricBreakdown: [] },
      critiques: [],
      overallFeedback: 'Unable to parse proofreading results. Please try again.'
    };
  }
}

module.exports = new ProofReaderService();
