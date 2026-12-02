/**
 * Type definitions for LaTeX AI editing operations
 */

export type EditOperationType = 'replace' | 'insert_after' | 'insert_before';

export interface EditOperation {
  operation: EditOperationType;
  originalText?: string;      // For 'replace' operations - the text to be replaced
  newText: string;            // The text to insert or replace with
  explanation: string;        // Human-readable explanation of what was changed
}

export type LatexAIAction = 'convert' | 'fix_syntax' | 'solve_problem';

export interface LatexAIRequest {
  action: LatexAIAction;
  text: string;               // Selected text or full document
  context?: {
    documentTitle?: string;
    courseId?: string;
    documentContent?: string; // Full document content for context
    errorMessage?: string;    // For syntax fixing
  };
}

export interface LatexAIResponse {
  success: boolean;
  edit: EditOperation;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: string;
}

export interface LatexAISuggestion {
  id: string;
  label: string;              // Display text (e.g., "Convert to LaTeX")
  description: string;        // Explanation of what this does
  action: LatexAIAction;
  icon?: string;             // Icon name (e.g., "Sparkles", "Wrench")
}

// Predefined suggestions for the command palette
export const DEFAULT_SUGGESTIONS: LatexAISuggestion[] = [
  {
    id: 'convert',
    label: 'Convert to LaTeX',
    description: 'Transform natural language into LaTeX notation',
    action: 'convert',
    icon: 'Sparkles'
  },
  {
    id: 'fix_syntax',
    label: 'Fix Syntax Errors',
    description: 'Automatically fix LaTeX syntax errors',
    action: 'fix_syntax',
    icon: 'Wrench'
  },
  {
    id: 'solve',
    label: 'Solve this Problem',
    description: 'Solve the math problem and format solution in LaTeX',
    action: 'solve_problem',
    icon: 'Calculator'
  }
];
