const BaseGeminiService = require('./baseGeminiService');

/**
 * LaTeX AI Service
 * Provides AI-powered editing capabilities for LaTeX documents
 * - Natural language to LaTeX conversion
 * - Syntax error fixing
 * - Math problem solving
 */
class LatexAIService extends BaseGeminiService {
  constructor() {
    super();
    // Use Gemini 2.5 Flash with low temperature for precise, deterministic edits
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0.1,  // Low temperature for precise edits
        topK: 1,
        topP: 0.8,
        maxOutputTokens: 2048,
      }
    });
  }

  /**
   * Convert natural language to LaTeX
   * @param {string} text - Natural language math expression
   * @param {Object} context - Optional context (documentTitle, courseId)
   * @returns {Promise<Object>} Edit operation object
   */
  async convertToLatex(text, context = {}) {
    const prompt = this.createConversionPrompt(text, context);

    try {
      const result = await this.generateContentWithRetry(
        prompt,
        {},
        context.userId || 'anonymous',
        'latex-convert'
      );

      return this.parseJSONResponse(result);
    } catch (error) {
      console.error('[LATEX AI] Conversion failed:', error);
      throw new Error(`Failed to convert to LaTeX: ${error.message}`);
    }
  }

  /**
   * Fix LaTeX syntax errors
   * @param {string} latexCode - LaTeX code with syntax errors
   * @param {string} errorMessage - Error message from compiler/renderer
   * @param {Object} context - Optional context
   * @returns {Promise<Object>} Edit operation object
   */
  async fixSyntaxErrors(latexCode, errorMessage, context = {}) {
    const prompt = this.createSyntaxFixPrompt(latexCode, errorMessage, context);

    try {
      const result = await this.generateContentWithRetry(
        prompt,
        {},
        context.userId || 'anonymous',
        'latex-fix'
      );

      return this.parseJSONResponse(result);
    } catch (error) {
      console.error('[LATEX AI] Syntax fix failed:', error);
      throw new Error(`Failed to fix syntax: ${error.message}`);
    }
  }

  /**
   * Solve math problem and format in LaTeX
   * @param {string} description - Problem description or equation
   * @param {Object} context - Optional context
   * @returns {Promise<Object>} Edit operation object
   */
  async solveMathProblem(description, context = {}) {
    const prompt = this.createProblemSolvingPrompt(description, context);

    try {
      const result = await this.generateContentWithRetry(
        prompt,
        {},
        context.userId || 'anonymous',
        'latex-solve'
      );

      return this.parseJSONResponse(result);
    } catch (error) {
      console.error('[LATEX AI] Problem solving failed:', error);
      throw new Error(`Failed to solve problem: ${error.message}`);
    }
  }

  /**
   * Create prompt for natural language to LaTeX conversion
   */
  createConversionPrompt(text, context) {
    const contextInfo = [
      `Document: ${context.documentTitle || 'Math notes'}`,
      context.courseId ? `Course ID: ${context.courseId}` : null,
      context.documentContent ? `\nFull document content:\n${context.documentContent}` : null
    ].filter(Boolean).join('\n');

    return `You are an expert LaTeX converter. Convert the following natural language mathematical expression into proper LaTeX code.

INPUT: "${text}"

CONTEXT:
${contextInfo}

RULES:
1. ONLY wrap MATHEMATICAL expressions in $$ or $
2. DO NOT wrap text formatting or document structure commands in dollar signs
3. Use $$ for display math (equations: integrals, sums, fractions, etc.)
4. Use $ for inline math (short mathematical expressions in text)
5. For text formatting (\\textbf, \\textit, \\begin{center}, etc.) → NO dollar signs
6. Use proper LaTeX commands (\\int, \\frac, \\sum, \\prod, \\lim, etc.)
7. Use curly braces {} for grouped expressions
8. Use subscripts _ and superscripts ^ correctly
9. Add \\, for spacing in integrals/sums where appropriate
10. For Greek letters, use \\alpha, \\beta, \\gamma, etc.
11. For common functions, use \\sin, \\cos, \\log, \\ln, etc.

EXAMPLES - MATH (use $$ or $):
- "integral from 0 to 1 of x squared" → "$$\\\\int_0^1 x^2 \\\\, dx$$"
- "sum from n equals 1 to infinity" → "$$\\\\sum_{n=1}^{\\\\infty}$$"
- "x squared plus y squared" → "$$x^2 + y^2 = z^2$$"
- "limit as x approaches infinity" → "$$\\\\lim_{x \\\\to \\\\infty}$$"

EXAMPLES - TEXT (NO dollar signs):
- "center this text" → "\\\\begin{center}\\\\text{Your text here}\\\\end{center}"
- "bold text" → "\\\\textbf{Your text here}"
- "italic text" → "\\\\textit{Your text here}"
- "underline text" → "\\\\underline{Your text here}"

CRITICAL:
1. In your JSON response, you MUST use double backslashes (\\\\) for all LaTeX commands
2. ONLY use $$ for MATHEMATICAL expressions (equations, formulas)
3. DO NOT use $$ for text formatting commands like \\begin{center}, \\textbf, etc.

Return ONLY a valid JSON object (no markdown code blocks) with this exact structure:
{
  "newText": "<LaTeX code with DOUBLE backslashes (use $$ ONLY for math)>",
  "explanation": "<brief explanation>"
}

Example responses:
- Math: {"newText": "$$\\\\int_0^1 x^2 \\\\, dx$$", "explanation": "Integral from 0 to 1"}
- Text: {"newText": "\\\\begin{center}\\\\text{Thesis of this paper}\\\\end{center}", "explanation": "Centered text"}`;
  }

  /**
   * Create prompt for fixing syntax errors
   */
  createSyntaxFixPrompt(latexCode, errorMessage, context = {}) {
    const contextInfo = context.documentContent
      ? `\nFull document content:\n${context.documentContent}`
      : '';

    return `You are a LaTeX syntax expert. Fix the syntax error in this LaTeX code.

CODE:
${latexCode}

ERROR: ${errorMessage}
${contextInfo}

RULES:
1. Fix ONLY the syntax error, preserve the mathematical content exactly
2. Ensure LaTeX math is wrapped in $$ for display math or $ for inline math
3. Add missing braces, backslashes, or commands
4. Don't change the semantic meaning
5. Make minimal changes - only what's necessary to fix the error
6. If multiple errors exist, fix all of them

COMMON ERRORS TO FIX:
- Missing closing braces: \\frac{x}{y → \\frac{x}{y}
- Missing backslashes: frac{x}{y} → \\frac{x}{y}
- Unmatched delimiters: \\begin{equation} ... (missing \\end{equation})
- Invalid commands: \\inte → \\int
- Missing $ for math mode: x^2 in text → $x^2$ in text OR $$x^2$$ for display
- Raw LaTeX without delimiters: \\int x dx → $$\\int x dx$$

CRITICAL: Use double backslashes (\\\\) in JSON and ensure all math is in $ or $$ delimiters

Return ONLY a valid JSON object with this exact structure:
{
  "originalText": "<exact text to replace>",
  "newText": "<fixed text with dollar signs and double backslashes>",
  "explanation": "<what was fixed>"
}`;
  }

  /**
   * Create prompt for solving math problems
   */
  createProblemSolvingPrompt(description, context) {
    const contextInfo = [
      `Document: ${context.documentTitle || 'Math notes'}`,
      context.courseId ? `Course ID: ${context.courseId}` : null,
      context.documentContent ? `\nFull document content:\n${context.documentContent}` : null
    ].filter(Boolean).join('\n');

    return `You are an expert mathematics tutor. Solve this math problem and format the complete solution in LaTeX.

PROBLEM: ${description}

CONTEXT:
${contextInfo}

RULES:
1. Provide a complete, step-by-step solution
2. Format everything in proper LaTeX wrapped in $$ for display math
3. Show all intermediate steps
4. Explain each major step briefly
5. Use proper mathematical notation and conventions
6. For derivatives, use \\frac{d}{dx} notation
7. For integrals, include the differential (dx, dy, etc.)

FORMAT YOUR SOLUTION LIKE THIS:
$$
\\text{Solution:}
$$

[Step-by-step work in LaTeX with $$ delimiters]

$$
\\text{Final Answer: } [answer]
$$

CRITICAL:
1. ALL math expressions must be wrapped in $$ (display math)
2. Use double backslashes (\\\\) in JSON responses
3. Each equation should be in its own $$ block

Return ONLY a valid JSON object with this exact structure:
{
  "newText": "<complete LaTeX solution with dollar signs and double backslashes>",
  "explanation": "<brief summary of the solution approach>"
}`;
  }

  /**
   * Parse JSON response from Gemini
   * Handles both raw JSON and JSON wrapped in markdown code blocks
   * Fixes LaTeX backslashes which aren't properly escaped in AI responses
   */
  parseJSONResponse(text) {
    try {
      let jsonString = null;

      // Try to extract JSON from markdown code block first
      const codeBlockMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        jsonString = codeBlockMatch[1].trim();
      } else {
        // Try to find raw JSON object
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          jsonString = jsonMatch[0].trim();
        }
      }

      if (!jsonString) {
        throw new Error('No valid JSON found in response');
      }

      // Parse the JSON
      // Note: We don't need to fix backslashes - Gemini should return properly escaped JSON
      const parsed = JSON.parse(jsonString);

      return {
        operation: 'replace',
        ...parsed
      };
    } catch (error) {
      console.error('[LATEX AI] JSON parsing failed:', error);
      console.error('[LATEX AI] Raw response:', text);

      // If JSON parsing failed, try to extract the data manually as fallback
      try {
        const newTextMatch = text.match(/"newText"\s*:\s*"([^"]+)"/);
        const explanationMatch = text.match(/"explanation"\s*:\s*"([^"]+)"/);

        if (newTextMatch) {
          console.log('[LATEX AI] Using fallback extraction');
          return {
            operation: 'replace',
            newText: newTextMatch[1],
            explanation: explanationMatch ? explanationMatch[1] : 'Converted to LaTeX'
          };
        }
      } catch (fallbackError) {
        console.error('[LATEX AI] Fallback extraction failed:', fallbackError);
      }

      throw new Error('Invalid AI response format - expected JSON');
    }
  }

  /**
   * Validate LaTeX syntax (basic check)
   * Returns true if LaTeX appears valid
   */
  validateLatexSyntax(latex) {
    // Check for balanced braces
    let braceCount = 0;
    for (const char of latex) {
      if (char === '{') braceCount++;
      if (char === '}') braceCount--;
      if (braceCount < 0) return false; // More closing than opening
    }
    if (braceCount !== 0) return false; // Unbalanced braces

    // Check for common invalid patterns
    const invalidPatterns = [
      /\\\s*$/,  // Backslash at end
      /\{\s*$/,  // Opening brace at end
    ];

    for (const pattern of invalidPatterns) {
      if (pattern.test(latex)) return false;
    }

    return true;
  }
}

module.exports = new LatexAIService();
