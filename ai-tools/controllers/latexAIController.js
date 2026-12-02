const latexAIService = require('../services/latexAIService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Controller for LaTeX AI operations
 */
class LatexAIController {
  /**
   * Convert natural language to LaTeX
   * POST /api/latex-ai/convert
   */
  async convert(req, res) {
    const startTime = Date.now();

    try {
      const { text, context } = req.body;

      // Validation
      if (!text || typeof text !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Text is required and must be a string'
        });
      }

      if (text.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Text cannot be empty'
        });
      }

      if (text.length > 5000) {
        return res.status(400).json({
          success: false,
          error: 'Text is too long (max 5000 characters)'
        });
      }

      // Add user ID to context for logging
      const enrichedContext = {
        ...context,
        userId: req.user?.uid || 'anonymous'
      };

      // Call service
      const edit = await latexAIService.convertToLatex(text, enrichedContext);

      // Validate the generated LaTeX
      if (!latexAIService.validateLatexSyntax(edit.newText)) {
        console.warn('[LATEX AI] Generated invalid LaTeX:', edit.newText);

        // Track failure
        const uid = req.user?.uid || enrichedContext.userId;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LATEX_AI,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: 'Invalid LaTeX generated'
            }
          }
        ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

        return res.status(500).json({
          success: false,
          error: 'AI generated invalid LaTeX. Please try again.'
        });
      }

      // Track successful conversion
      const uid = req.user?.uid || enrichedContext.userId;
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: true,
          duration,
          metadata: {
            textLength: text.length,
            actionType: 'convert'
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(200).json({
        success: true,
        edit
      });
    } catch (error) {
      console.error('[LATEX AI CONTROLLER] Convert error:', error);

      // Track failure
      const uid = req.user?.uid || 'anonymous';
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to convert to LaTeX'
      });
    }
  }

  /**
   * Fix LaTeX syntax errors
   * POST /api/latex-ai/fix-syntax
   */
  async fixSyntax(req, res) {
    const startTime = Date.now();

    try {
      const { code, error: errorMessage, context } = req.body;

      // Validation
      if (!code || typeof code !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Code is required and must be a string'
        });
      }

      if (!errorMessage || typeof errorMessage !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Error message is required and must be a string'
        });
      }

      if (code.length > 10000) {
        return res.status(400).json({
          success: false,
          error: 'Code is too long (max 10000 characters)'
        });
      }

      // Add user ID to context
      const enrichedContext = {
        ...context,
        userId: req.user?.uid || 'anonymous'
      };

      // Call service
      const edit = await latexAIService.fixSyntaxErrors(code, errorMessage, enrichedContext);

      // Validate the fixed LaTeX
      if (!latexAIService.validateLatexSyntax(edit.newText)) {
        console.warn('[LATEX AI] Fixed LaTeX is still invalid:', edit.newText);

        // Track failure
        const uid = req.user?.uid || enrichedContext.userId;
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LATEX_AI,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: 'Could not fix syntax error',
              actionType: 'fix_syntax'
            }
          }
        ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

        return res.status(500).json({
          success: false,
          error: 'AI could not fix the syntax error. Please fix manually.'
        });
      }

      // Track successful fix
      const uid = req.user?.uid || enrichedContext.userId;
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: true,
          duration,
          metadata: {
            codeLength: code.length,
            actionType: 'fix_syntax'
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(200).json({
        success: true,
        edit
      });
    } catch (error) {
      console.error('[LATEX AI CONTROLLER] Fix syntax error:', error);

      // Track failure
      const uid = req.user?.uid || 'anonymous';
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message,
            actionType: 'fix_syntax'
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to fix syntax errors'
      });
    }
  }

  /**
   * Solve math problem
   * POST /api/latex-ai/solve-problem
   */
  async solveProblem(req, res) {
    const startTime = Date.now();

    try {
      const { description, context } = req.body;

      // Validation
      if (!description || typeof description !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Description is required and must be a string'
        });
      }

      if (description.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Description cannot be empty'
        });
      }

      if (description.length > 2000) {
        return res.status(400).json({
          success: false,
          error: 'Description is too long (max 2000 characters)'
        });
      }

      // Add user ID to context
      const enrichedContext = {
        ...context,
        userId: req.user?.uid || 'anonymous'
      };

      // Call service
      const edit = await latexAIService.solveMathProblem(description, enrichedContext);

      // Track successful solve
      const uid = req.user?.uid || enrichedContext.userId;
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: true,
          duration,
          metadata: {
            descriptionLength: description.length,
            actionType: 'solve_problem'
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(200).json({
        success: true,
        edit
      });
    } catch (error) {
      console.error('[LATEX AI CONTROLLER] Solve problem error:', error);

      // Track failure
      const uid = req.user?.uid || 'anonymous';
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LATEX_AI,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message,
            actionType: 'solve_problem'
          }
        }
      ).catch(err => console.error('[LatexAIController] Analytics tracking error:', err));

      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to solve problem'
      });
    }
  }
}

module.exports = new LatexAIController();
