import { auth } from '@/config/firebase';
import type {
  LatexAIResponse,
  LatexAIAction,
  EditOperation
} from '@/types/latexAI';

const AI_TOOLS_API_URL = process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api';

/**
 * Get ID token for authenticated requests
 */
async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return user.getIdToken();
}

/**
 * Make authenticated request to AI Tools API
 */
async function makeAuthenticatedRequest<T>(
  endpoint: string,
  body: unknown
): Promise<T> {
  const token = await getIdToken();

  const response = await fetch(`${AI_TOOLS_API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(errorData.error || `Request failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * LaTeX AI Service
 * Frontend service for AI-powered LaTeX editing operations
 */
export const latexAIService = {
  /**
   * Convert natural language to LaTeX
   * @param text - Natural language math expression
   * @param context - Optional context (document title, course ID)
   * @returns Promise<EditOperation>
   */
  async aiConvertToLatex(
    text: string,
    context?: { documentTitle?: string; courseId?: string }
  ): Promise<EditOperation> {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    if (text.length > 5000) {
      throw new Error('Text is too long (maximum 5000 characters)');
    }

    const response = await makeAuthenticatedRequest<LatexAIResponse>(
      '/latex-ai/convert',
      { text, context }
    );

    if (!response.success || !response.edit) {
      throw new Error(response.error || 'Failed to convert to LaTeX');
    }

    return response.edit;
  },

  /**
   * Fix LaTeX syntax errors
   * @param latexCode - LaTeX code with errors
   * @param errorMessage - Error message from compiler/renderer
   * @param context - Optional context
   * @returns Promise<EditOperation>
   */
  async aiFixSyntaxErrors(
    latexCode: string,
    errorMessage: string,
    context?: { documentTitle?: string }
  ): Promise<EditOperation> {
    if (!latexCode || latexCode.trim().length === 0) {
      throw new Error('LaTeX code cannot be empty');
    }

    if (!errorMessage || errorMessage.trim().length === 0) {
      throw new Error('Error message cannot be empty');
    }

    if (latexCode.length > 10000) {
      throw new Error('LaTeX code is too long (maximum 10000 characters)');
    }

    const response = await makeAuthenticatedRequest<LatexAIResponse>(
      '/latex-ai/fix-syntax',
      { code: latexCode, error: errorMessage, context }
    );

    if (!response.success || !response.edit) {
      throw new Error(response.error || 'Failed to fix syntax errors');
    }

    return response.edit;
  },

  /**
   * Solve math problem and format solution in LaTeX
   * @param description - Problem description or equation
   * @param context - Optional context
   * @returns Promise<EditOperation>
   */
  async aiSolveMathProblem(
    description: string,
    context?: { documentTitle?: string }
  ): Promise<EditOperation> {
    if (!description || description.trim().length === 0) {
      throw new Error('Problem description cannot be empty');
    }

    if (description.length > 2000) {
      throw new Error('Problem description is too long (maximum 2000 characters)');
    }

    const response = await makeAuthenticatedRequest<LatexAIResponse>(
      '/latex-ai/solve-problem',
      { description, context }
    );

    if (!response.success || !response.edit) {
      throw new Error(response.error || 'Failed to solve problem');
    }

    return response.edit;
  },

  /**
   * Generic AI operation (routes to appropriate method based on action)
   * @param action - Type of AI operation
   * @param text - Input text
   * @param context - Optional context
   * @returns Promise<EditOperation>
   */
  async performAIOperation(
    action: LatexAIAction,
    text: string,
    context?: { documentTitle?: string; courseId?: string; errorMessage?: string }
  ): Promise<EditOperation> {
    switch (action) {
      case 'convert':
        return this.aiConvertToLatex(text, context);

      case 'fix_syntax':
        if (!context?.errorMessage) {
          throw new Error('Error message is required for syntax fixing');
        }
        return this.aiFixSyntaxErrors(text, context.errorMessage, context);

      case 'solve_problem':
        return this.aiSolveMathProblem(text, context);

      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }
};

export default latexAIService;
