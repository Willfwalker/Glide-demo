import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { FileCode } from 'lucide-react';
import type { EditOperation } from '@/types/latexAI';

interface LatexEditorProps {
  value: string;
  onChange: (value: string) => void;
  onSave?: () => void;
  autoSave?: boolean;
  readOnly?: boolean;
  onOpenAICommandPalette?: () => void;
}

export interface LatexEditorRef {
  insertTextAtCursor: (text: string) => void;
  getSelectedText: () => string;
  replaceSelection: (newText: string) => void;
  applyEdit: (edit: EditOperation) => void;
}

export const LatexEditor = forwardRef<LatexEditorRef, LatexEditorProps>(({
  value,
  onChange,
  onSave,
  autoSave = true,
  readOnly = false,
  onOpenAICommandPalette,
}, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [autocompletePos, setAutocompletePos] = useState({ top: 0, left: 0 });
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState(0);
  const [lineCount, setLineCount] = useState(1);
  const [charCount, setCharCount] = useState(0);

  // Common LaTeX commands for autocomplete
  const latexCommands = [
    '\\documentclass{article}',
    '\\usepackage{}',
    '\\begin{document}',
    '\\end{document}',
    '\\section{}',
    '\\subsection{}',
    '\\subsubsection{}',
    '\\textbf{}',
    '\\textit{}',
    '\\underline{}',
    '\\frac{}{}',
    '\\sqrt{}',
    '\\sum',
    '\\int',
    '\\lim',
    '\\alpha',
    '\\beta',
    '\\gamma',
    '\\delta',
    '\\theta',
    '\\lambda',
    '\\mu',
    '\\sigma',
    '\\begin{equation}',
    '\\end{equation}',
    '\\begin{align}',
    '\\end{align}',
    '\\begin{itemize}',
    '\\end{itemize}',
    '\\begin{enumerate}',
    '\\end{enumerate}',
    '\\item',
    '\\label{}',
    '\\ref{}',
    '\\cite{}',
  ];

  // Removed auto-resize - let container handle scrolling instead

  // Update stats
  useEffect(() => {
    setLineCount(value.split('\n').length);
    setCharCount(value.length);
  }, [value]);

  // Insert text at cursor position
  const insertTextAtCursor = (text: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const newValue =
      value.substring(0, start) +
      text +
      value.substring(end);

    onChange(newValue);

    // Move cursor to appropriate position
    setTimeout(() => {
      // If the inserted text has {}, move cursor inside
      const cursorOffset = text.includes('{}') ? text.indexOf('{}') + 1 : text.length;
      textarea.selectionStart = textarea.selectionEnd = start + cursorOffset;
      textarea.focus();
    }, 0);
  };

  // Get currently selected text
  const getSelectedText = () => {
    const textarea = textareaRef.current;
    if (!textarea) return '';

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    return value.substring(start, end);
  };

  // Replace currently selected text
  const replaceSelection = (newText: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    // Use setRangeText to preserve undo stack
    textarea.focus();
    textarea.setRangeText(newText, start, end, 'end');

    // Update React state
    onChange(textarea.value);
  };

  // Apply an AI edit operation
  const applyEdit = (edit: EditOperation) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    switch (edit.operation) {
      case 'replace':
        // Replace selected text or text at cursor
        replaceSelection(edit.newText);
        break;

      case 'insert_after':
        // Insert after current selection/cursor
        textarea.selectionStart = textarea.selectionEnd = end;
        replaceSelection(edit.newText);
        break;

      case 'insert_before':
        // Insert before current selection/cursor
        textarea.selectionStart = textarea.selectionEnd = start;
        replaceSelection(edit.newText);
        break;
    }
  };

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    insertTextAtCursor,
    getSelectedText,
    replaceSelection,
    applyEdit,
  }));

  // Autocomplete logic
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    // Check for backslash to trigger autocomplete
    const textarea = e.target;
    const cursorPos = textarea.selectionStart;
    const textBeforeCursor = newValue.substring(0, cursorPos);
    const lastBackslashIndex = textBeforeCursor.lastIndexOf('\\');

    if (lastBackslashIndex !== -1) {
      const commandFragment = textBeforeCursor.substring(lastBackslashIndex);

      // Only show autocomplete if we're still typing a command (no spaces after \)
      if (!commandFragment.includes(' ') && commandFragment.length > 1) {
        const matches = latexCommands.filter(cmd =>
          cmd.toLowerCase().startsWith(commandFragment.toLowerCase())
        );

        if (matches.length > 0) {
          setSuggestions(matches.slice(0, 10)); // Limit to 10 suggestions
          setSelectedSuggestion(0);
          setShowAutocomplete(true);

          // Calculate autocomplete position
          const coords = getCaretCoordinates(textarea, cursorPos);
          setAutocompletePos({ top: coords.top + 20, left: coords.left });
        } else {
          setShowAutocomplete(false);
        }
      } else {
        setShowAutocomplete(false);
      }
    } else {
      setShowAutocomplete(false);
    }
  };

  // Simple caret position calculator
  const getCaretCoordinates = (element: HTMLTextAreaElement, position: number) => {
    const lines = element.value.substring(0, position).split('\n');
    const currentLine = lines.length;
    const currentColumn = lines[lines.length - 1].length;

    return {
      top: currentLine * 20, // Approximate line height
      left: currentColumn * 8, // Approximate char width
    };
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Autocomplete navigation
    if (showAutocomplete) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSuggestion(prev =>
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSuggestion(prev => prev > 0 ? prev - 1 : prev);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applyAutocomplete(suggestions[selectedSuggestion]);
        return;
      }
      if (e.key === 'Escape') {
        setShowAutocomplete(false);
        return;
      }
    }

    // Ctrl/Cmd + S to save
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (onSave) {
        onSave();
      }
    }

    // Ctrl/Cmd+B to open AI command palette
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
      e.preventDefault();
      e.stopPropagation();
      if (onOpenAICommandPalette) {
        onOpenAICommandPalette();
      }
      return; // Stop processing other handlers
    }

    // Tab key inserts spaces instead of changing focus (when autocomplete not shown)
    if (e.key === 'Tab' && !showAutocomplete) {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      // Insert 2 spaces
      const newValue =
        value.substring(0, start) +
        '  ' +
        value.substring(end);

      onChange(newValue);

      // Move cursor after inserted spaces
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  // Apply autocomplete suggestion
  const applyAutocomplete = (suggestion: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursorPos = textarea.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPos);
    const lastBackslashIndex = textBeforeCursor.lastIndexOf('\\');

    const newValue =
      value.substring(0, lastBackslashIndex) +
      suggestion +
      value.substring(cursorPos);

    onChange(newValue);
    setShowAutocomplete(false);

    // Move cursor after suggestion
    setTimeout(() => {
      const offset = suggestion.includes('{}') ? suggestion.indexOf('{}') + 1 : suggestion.length;
      textarea.selectionStart = textarea.selectionEnd = lastBackslashIndex + offset;
      textarea.focus();
    }, 0);
  };


  return (
    <div className="flex flex-col h-full bg-[var(--background)]">
      {/* Textarea */}
      <div className="flex-1 overflow-y-auto relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          readOnly={readOnly}
          placeholder="Write LaTeX here..."
          className="w-full h-full px-4 py-3 font-mono text-[13px] text-[var(--text-primary)] bg-[var(--background)] resize-none focus:outline-none border-0 placeholder:text-[var(--text-tertiary)]"
          style={{
            lineHeight: '1.6',
            tabSize: 2,
          }}
        />

        {/* Autocomplete Dropdown */}
        {showAutocomplete && (
          <div
            className="absolute bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-xl z-10 max-h-48 overflow-y-auto py-1"
            style={{
              top: `${autocompletePos.top}px`,
              left: `${autocompletePos.left}px`,
              minWidth: '180px',
            }}
          >
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => applyAutocomplete(suggestion)}
                className={`w-full text-left px-2.5 py-1.5 text-[13px] font-mono hover:bg-[var(--muted)] transition-colors ${
                  index === selectedSuggestion ? 'bg-[var(--muted)]' : ''
                }`}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer - Minimal status bar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-t border-[var(--border)] bg-[var(--background)]">
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-tertiary)]">
          <span>{lineCount} lines</span>
          <span>·</span>
          <span>{charCount} chars</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-tertiary)]">
          <span>
            <kbd className="px-1 py-0.5 text-[10px] bg-[var(--muted)] rounded">⌘B</kbd> AI
          </span>
          <span>·</span>
          <span>\ autocomplete</span>
        </div>
      </div>
    </div>
  );
});

LatexEditor.displayName = 'LatexEditor';
