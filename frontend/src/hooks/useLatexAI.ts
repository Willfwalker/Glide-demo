import { useState, useCallback } from 'react';
import { latexAIService } from '@/services/latexAIService';
import type { EditOperation, LatexAIAction } from '@/types/latexAI';

interface UseLatexAIState {
  isLoading: boolean;
  error: string | null;
  result: EditOperation | null;
}

interface UseLatexAIReturn extends UseLatexAIState {
  convertToLatex: (
    text: string,
    context?: { documentTitle?: string; courseId?: string }
  ) => Promise<EditOperation | null>;
  fixSyntaxErrors: (
    latexCode: string,
    errorMessage: string,
    context?: { documentTitle?: string }
  ) => Promise<EditOperation | null>;
  solveMathProblem: (
    description: string,
    context?: { documentTitle?: string }
  ) => Promise<EditOperation | null>;
  performOperation: (
    action: LatexAIAction,
    text: string,
    context?: { documentTitle?: string; courseId?: string; errorMessage?: string }
  ) => Promise<EditOperation | null>;
  clearError: () => void;
  clearResult: () => void;
}

/**
 * Custom hook for LaTeX AI operations
 * Manages loading, error, and result states
 */
export function useLatexAI(): UseLatexAIReturn {
  const [state, setState] = useState<UseLatexAIState>({
    isLoading: false,
    error: null,
    result: null
  });

  /**
   * Convert natural language to LaTeX
   */
  const convertToLatex = useCallback(
    async (
      text: string,
      context?: { documentTitle?: string; courseId?: string }
    ): Promise<EditOperation | null> => {
      setState({ isLoading: true, error: null, result: null });

      try {
        const result = await latexAIService.aiConvertToLatex(text, context);
        setState({ isLoading: false, error: null, result });
        return result;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        setState({ isLoading: false, error: errorMessage, result: null });
        return null;
      }
    },
    []
  );

  /**
   * Fix LaTeX syntax errors
   */
  const fixSyntaxErrors = useCallback(
    async (
      latexCode: string,
      errorMessage: string,
      context?: { documentTitle?: string }
    ): Promise<EditOperation | null> => {
      setState({ isLoading: true, error: null, result: null });

      try {
        const result = await latexAIService.aiFixSyntaxErrors(
          latexCode,
          errorMessage,
          context
        );
        setState({ isLoading: false, error: null, result });
        return result;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        setState({ isLoading: false, error: errorMsg, result: null });
        return null;
      }
    },
    []
  );

  /**
   * Solve math problem
   */
  const solveMathProblem = useCallback(
    async (
      description: string,
      context?: { documentTitle?: string }
    ): Promise<EditOperation | null> => {
      setState({ isLoading: true, error: null, result: null });

      try {
        const result = await latexAIService.aiSolveMathProblem(description, context);
        setState({ isLoading: false, error: null, result });
        return result;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        setState({ isLoading: false, error: errorMessage, result: null });
        return null;
      }
    },
    []
  );

  /**
   * Perform AI operation based on action type
   */
  const performOperation = useCallback(
    async (
      action: LatexAIAction,
      text: string,
      context?: { documentTitle?: string; courseId?: string; documentContent?: string; errorMessage?: string }
    ): Promise<EditOperation | null> => {
      setState({ isLoading: true, error: null, result: null });

      try {
        const result = await latexAIService.performAIOperation(action, text, context);
        setState({ isLoading: false, error: null, result });
        return result;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        setState({ isLoading: false, error: errorMessage, result: null });
        return null;
      }
    },
    []
  );

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  /**
   * Clear result state
   */
  const clearResult = useCallback(() => {
    setState((prev) => ({ ...prev, result: null }));
  }, []);

  return {
    ...state,
    convertToLatex,
    fixSyntaxErrors,
    solveMathProblem,
    performOperation,
    clearError,
    clearResult
  };
}

export default useLatexAI;
