import React, { useState, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import type { LatexAIAction } from '@/types/latexAI';

interface LatexAICommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onExecute: (action: LatexAIAction, prompt?: string) => void;
  selectedText?: string;
  isLoading?: boolean;
  error?: string | null;
}

export function LatexAICommandPalette({
  isOpen,
  onClose,
  onExecute,
  selectedText,
  isLoading = false,
  error = null
}: LatexAICommandPaletteProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);

  // Auto-fill with selected text if available
  useEffect(() => {
    if (isOpen && selectedText) {
      setInput(selectedText);
      setTimeout(() => inputRef.current?.select(), 0);
    } else if (isOpen) {
      setInput('');
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen, selectedText]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Enter' && !isLoading) {
        e.preventDefault();
        e.stopPropagation();
        handleExecute();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isLoading, input]);

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        paletteRef.current &&
        !paletteRef.current.contains(e.target as Node) &&
        !isLoading
      ) {
        onClose();
      }
    };

    if (isOpen) {
      setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside);
      }, 0);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, isLoading, onClose]);

  const handleExecute = () => {
    if (!input.trim() || isLoading) return;
    onExecute('convert', input);
  };

  if (!isOpen) return null;

  return (
    <div
      ref={paletteRef}
      className="absolute top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-xl px-4"
      style={{ pointerEvents: 'auto' }}
    >
      <div className="bg-[var(--card)] rounded-lg shadow-2xl border border-[var(--border)] overflow-hidden">
        {/* Main Input */}
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          {isLoading && (
            <Loader2 className="h-3.5 w-3.5 text-[var(--text-tertiary)] animate-spin flex-shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Describe math or formatting..."
            disabled={isLoading}
            className="flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none text-[13px] disabled:opacity-50"
          />
          {!isLoading && (
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] bg-[var(--muted)] text-[var(--text-tertiary)] rounded">
              ↵
            </kbd>
          )}
        </div>

        {/* Status/Error */}
        {error && !isLoading && (
          <div className="px-3 py-2 bg-red-50 dark:bg-red-900/10 border-t border-[var(--border)]">
            <p className="text-[13px] text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {isLoading && (
          <div className="px-3 py-2 bg-[var(--muted)] border-t border-[var(--border)]">
            <p className="text-[13px] text-[var(--text-secondary)]">
              Converting to LaTeX...
            </p>
          </div>
        )}

        {/* Quick Tips */}
        {!isLoading && !error && (
          <div className="px-3 py-2.5 border-t border-[var(--border)]">
            <div className="space-y-1 text-[12px] text-[var(--text-tertiary)]">
              <div>integral from 0 to infinity of x squared</div>
              <div>sum from n equals 1 to 100</div>
              <div>center this text · bold important note</div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-3 py-1.5 bg-[var(--muted)] border-t border-[var(--border)]">
          <div className="flex items-center justify-end text-[11px] text-[var(--text-tertiary)]">
            <kbd className="px-1 py-0.5 bg-[var(--background)] border border-[var(--border)] rounded text-[10px]">
              Esc
            </kbd>
            <span className="ml-1.5">to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LatexAICommandPalette;
