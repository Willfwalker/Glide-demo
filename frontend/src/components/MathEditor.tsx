'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Calculator, Copy, Check, Download } from 'lucide-react';

interface MathEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  showPreview?: boolean;
  type?: 'text' | 'math' | 'mixed';
}

// Common LaTeX symbols and their descriptions
const mathSymbols = [
  { symbol: '^{}', display: 'x²', description: 'Superscript', example: 'x^{2}' },
  { symbol: '_{}', display: 'x₁', description: 'Subscript', example: 'x_{1}' },
  { symbol: '\\frac{}{}', display: '½', description: 'Fraction', example: '\\frac{a}{b}' },
  { symbol: '\\sqrt{}', display: '√', description: 'Square root', example: '\\sqrt{x}' },
  { symbol: '\\int_{}^{} ', display: '∫', description: 'Integral', example: '\\int_{0}^{1} x dx' },
  { symbol: '\\sum_{i=1}^{n} ', display: '∑', description: 'Summation', example: '\\sum_{i=1}^{n} x_i' },
  { symbol: '\\prod_{i=1}^{n} ', display: '∏', description: 'Product', example: '\\prod_{i=1}^{n} x_i' },
  { symbol: '\\lim_{x \\to a} ', display: 'lim', description: 'Limit', example: '\\lim_{x \\to 0} f(x)' },
  { symbol: '\\log_{}()', display: 'log', description: 'Logarithm', example: '\\log_{10}(x)' },
  { symbol: '\\ln()', display: 'ln', description: 'Natural log', example: '\\ln(x)' },
  { symbol: '\\sin()', display: 'sin', description: 'Sine', example: '\\sin(x)' },
  { symbol: '\\cos()', display: 'cos', description: 'Cosine', example: '\\cos(x)' },
  { symbol: '\\tan()', display: 'tan', description: 'Tangent', example: '\\tan(x)' },
  { symbol: '\\alpha', display: 'α', description: 'Alpha', example: '\\alpha' },
  { symbol: '\\beta', display: 'β', description: 'Beta', example: '\\beta' },
  { symbol: '\\gamma', display: 'γ', description: 'Gamma', example: '\\gamma' },
  { symbol: '\\delta', display: 'δ', description: 'Delta', example: '\\delta' },
  { symbol: '\\theta', display: 'θ', description: 'Theta', example: '\\theta' },
  { symbol: '\\pi', display: 'π', description: 'Pi', example: '\\pi' },
  { symbol: '\\infty', display: '∞', description: 'Infinity', example: '\\infty' },
  { symbol: '\\leq', display: '≤', description: 'Less than or equal', example: 'x \\leq y' },
  { symbol: '\\geq', display: '≥', description: 'Greater than or equal', example: 'x \\geq y' },
  { symbol: '\\neq', display: '≠', description: 'Not equal', example: 'x \\neq y' },
  { symbol: '\\approx', display: '≈', description: 'Approximately equal', example: 'x \\approx y' },
  { symbol: '\\pm', display: '±', description: 'Plus minus', example: 'x \\pm y' },
  { symbol: '\\times', display: '×', description: 'Multiplication', example: 'a \\times b' },
  { symbol: '\\div', display: '÷', description: 'Division', example: 'a \\div b' },
  { symbol: '\\cdot', display: '·', description: 'Dot product', example: 'a \\cdot b' },
  { symbol: '\\in', display: '∈', description: 'Element of', example: 'x \\in A' },
  { symbol: '\\subset', display: '⊂', description: 'Subset', example: 'A \\subset B' },
  { symbol: '\\cup', display: '∪', description: 'Union', example: 'A \\cup B' },
  { symbol: '\\cap', display: '∩', description: 'Intersection', example: 'A \\cap B' },
  { symbol: '\\rightarrow', display: '→', description: 'Right arrow', example: 'f: A \\rightarrow B' },
  { symbol: '\\Rightarrow', display: '⇒', description: 'Implies', example: 'P \\Rightarrow Q' },
  { symbol: '\\binom{}{}', display: 'C', description: 'Binomial coefficient', example: '\\binom{n}{k}' },
  { symbol: '\\partial', display: '∂', description: 'Partial derivative', example: '\\frac{\\partial f}{\\partial x}' },
  { symbol: '\\nabla', display: '∇', description: 'Nabla/Del', example: '\\nabla f' },
  { symbol: '\\oint_{}^{} ', display: '∮', description: 'Contour integral', example: '\\oint_{C} f(z) dz' },
  { symbol: '\\iint_{}^{} ', display: '∬', description: 'Double integral', example: '\\iint_{D} f(x,y) dx dy' },
  { symbol: '\\iiint_{}^{} ', display: '∭', description: 'Triple integral', example: '\\iiint_{V} f(x,y,z) dx dy dz' },
  { symbol: '\\begin{matrix} a & b \\\\ c & d \\end{matrix}', display: '⬜', description: 'Basic matrix', example: '\\begin{matrix} a & b \\\\ c & d \\end{matrix}' },
  { symbol: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', display: '(⬜)', description: 'Parentheses matrix', example: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { symbol: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', display: '[⬜]', description: 'Brackets matrix', example: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}' },
  { symbol: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', display: '|⬜|', description: 'Determinant matrix', example: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}' },
  { symbol: '\\left[\\begin{array}{cc|c} a & b & c \\\\ d & e & f \\end{array}\\right]', display: '[⬜|⬜]', description: 'Augmented matrix', example: '\\left[\\begin{array}{cc|c} 1 & 2 & 3 \\\\ 4 & 5 & 6 \\end{array}\\right]' },
  { symbol: '\\left[\\begin{array}{ccc|c} a & b & c & d \\\\ e & f & g & h \\\\ i & j & k & l \\end{array}\\right]', display: '[⬜|⬜]₃', description: '3x3 Augmented matrix', example: '\\left[\\begin{array}{ccc|c} 1 & 2 & 3 & 4 \\\\ 5 & 6 & 7 & 8 \\\\ 9 & 10 & 11 & 12 \\end{array}\\right]' }
];

export function MathEditor({
  value,
  onChange,
  placeholder = 'Enter mathematical content...',
  rows = 6,
  showPreview: initialShowPreview = true,
  type = 'mixed'
}: MathEditorProps) {
  const [showPreview, setShowPreview] = useState(initialShowPreview);
  const [showSymbols, setShowSymbols] = useState(false);
  const [katexLoaded, setKatexLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Auto-resize textarea based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Reset height to auto to get the correct scrollHeight
      textarea.style.height = 'auto';
      // Set height to scrollHeight to fit content
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [value]);

  // Load KaTeX
  useEffect(() => {
    const loadKaTeX = () => {
      if (typeof window !== 'undefined' && !(window as any).katex) {
        // Load KaTeX CSS
        const cssLink = document.createElement('link');
        cssLink.rel = 'stylesheet';
        cssLink.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css';
        cssLink.integrity = 'sha384-GvrOXuhMATgEsSwCs4smul74iXGOixntILdUW9XmUC6+HX0sLNAK3q71HotJqlAn';
        cssLink.crossOrigin = 'anonymous';
        document.head.appendChild(cssLink);

        // Load KaTeX JS
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js';
        script.integrity = 'sha384-cpW21h6RZv/phavutF+AuVYrr+dA8xD9zs6FwLpaCct6O9ctzYFfFr4dgmgccOTx';
        script.crossOrigin = 'anonymous';
        script.onload = () => {
          // Load auto-render extension
          const autoRenderScript = document.createElement('script');
          autoRenderScript.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js';
          autoRenderScript.integrity = 'sha384-+VBxd3r6XgURycqtZ117nYw44OOcIax56Z4dCRWbxyPt0Koah1uHoK0o4+/RRE05';
          autoRenderScript.crossOrigin = 'anonymous';
          autoRenderScript.onload = () => {
            setKatexLoaded(true);
          };
          document.head.appendChild(autoRenderScript);
        };
        document.head.appendChild(script);
      } else if ((window as any).katex) {
        setKatexLoaded(true);
      }
    };

    loadKaTeX();
  }, []);

  // Render math preview
  useEffect(() => {
    if (katexLoaded && showPreview && previewRef.current && (window as any).renderMathInElement) {
      const content = value || placeholder;
      const htmlContent = content.replace(/\n/g, '<br>');
      previewRef.current.innerHTML = htmlContent;

      try {
        (window as any).renderMathInElement(previewRef.current, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false }
          ],
          throwOnError: false,
          errorColor: '#cc0000',
          strict: false
        });
      } catch (error) {
        console.warn('KaTeX rendering error:', error);
        // Fallback: show the raw content if rendering fails
        previewRef.current.innerHTML = `<div class="text-red-600 text-sm">Math rendering error. Raw content:</div><pre class="mt-2 text-sm">${content}</pre>`;
      }
    }
  }, [value, placeholder, katexLoaded, showPreview]);

  const insertSymbol = (symbol: string) => {
    if (textareaRef.current) {
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = value.substring(0, start) + symbol + value.substring(end);

      onChange(newValue);

      // Set cursor position - for templates with braces, parentheses, or matrix placeholders
      setTimeout(() => {
        let cursorPos = start + symbol.length;

        // For matrix templates (including augmented matrices), position cursor at the first 'a' placeholder
        if ((symbol.includes('\\begin{') && symbol.includes('matrix}')) || symbol.includes('\\begin{array}')) {
          const firstPlaceholderIndex = symbol.indexOf(' a ');
          if (firstPlaceholderIndex !== -1) {
            cursorPos = start + firstPlaceholderIndex + 1; // Position at the 'a'
            // Select the 'a' so user can immediately type to replace it
            setTimeout(() => {
              textarea.setSelectionRange(cursorPos, cursorPos + 1);
              textarea.focus();
            }, 0);
            return;
          }
        }

        // Find the first empty braces {} to position cursor inside
        const firstBraceIndex = symbol.indexOf('{}');
        if (firstBraceIndex !== -1) {
          cursorPos = start + firstBraceIndex + 1; // Position inside the braces
        } else {
          // Find the first empty parentheses () to position cursor inside
          const firstParenIndex = symbol.indexOf('()');
          if (firstParenIndex !== -1) {
            cursorPos = start + firstParenIndex + 1; // Position inside the parentheses
          }
        }

        textarea.setSelectionRange(cursorPos, cursorPos);
        textarea.focus();
      }, 0);
    }
  };

  const insertInlineEquation = () => {
    insertSymbol('$  $');
    // Move cursor between the dollar signs
    setTimeout(() => {
      if (textareaRef.current) {
        const pos = textareaRef.current.selectionStart - 2;
        textareaRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  };

  const insertBlockEquation = () => {
    insertSymbol('$$\n\n$$');
    // Move cursor between the dollar signs
    setTimeout(() => {
      if (textareaRef.current) {
        const pos = textareaRef.current.selectionStart - 4;
        textareaRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  };

  const copyToClipboard = async () => {
    if (!previewRef.current) return;

    try {
      // Get the rendered math content from the preview
      const previewContent = previewRef.current.textContent || previewRef.current.innerText || '';

      if (previewContent.trim()) {
        await navigator.clipboard.writeText(previewContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        // Fallback to LaTeX if no rendered content
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      const contentToCopy = previewRef.current?.textContent || previewRef.current?.innerText || value;
      textArea.value = contentToCopy;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError);
      }
      document.body.removeChild(textArea);
    }
  };

  const saveAsPdf = async () => {
    if (!previewRef.current || !value.trim()) return;

    setGeneratingPdf(true);

    try {
      // Create a new window for PDF generation
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        throw new Error('Popup blocked. Please allow popups for this site.');
      }

      // Create HTML content for PDF
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Math Content</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
          <style>
            body {
              font-family: 'Times New Roman', serif;
              margin: 40px;
              line-height: 1.6;
              color: #000;
            }
            .math-content {
              font-size: 16px;
              text-align: center;
              margin: 20px 0;
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
              border-bottom: 1px solid #ccc;
              padding-bottom: 20px;
            }
            @media print {
              body { margin: 20px; }
              .no-print { display: none; }
            }
          </style>
          <script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>
          <script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js"></script>
        </head>
        <body>
          <div class="header">
            <h2>Mathematical Content</h2>
            <p>Generated on ${new Date().toLocaleDateString()}</p>
          </div>
          <div class="math-content">
            ${value.replace(/\n/g, '<br>')}
          </div>
          <script>
            document.addEventListener('DOMContentLoaded', function() {
              renderMathInElement(document.body, {
                delimiters: [
                  { left: '$$', right: '$$', display: true },
                  { left: '$', right: '$', display: false },
                  { left: '\\\\[', right: '\\\\]', display: true },
                  { left: '\\\\(', right: '\\\\)', display: false }
                ],
                throwOnError: false
              });

              // Auto-print after rendering
              setTimeout(() => {
                window.print();
                window.close();
              }, 1000);
            });
          </script>
        </body>
        </html>
      `;

      printWindow.document.write(htmlContent);
      printWindow.document.close();

    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again or check if popups are blocked.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      {(type === 'math' || type === 'mixed') && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-[var(--white-grey)] rounded-lg border border-[var(--border)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-[var(--card)] border border-[var(--border)] rounded hover:bg-[var(--lighter-grey)] transition-colors"
              title={showPreview ? 'Hide Preview' : 'Show Preview'}
            >
              {showPreview ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              Preview
            </button>

            <button
              type="button"
              onClick={() => setShowSymbols(!showSymbols)}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-[var(--card)] border border-[var(--border)] rounded hover:bg-[var(--lighter-grey)] transition-colors"
              title="Toggle Symbol Toolbar"
            >
              <Calculator className="w-3 h-3" />
              Symbols
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={insertInlineEquation}
              className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
              title="Insert inline equation"
            >
              $...$
            </button>

            <button
              type="button"
              onClick={insertBlockEquation}
              className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
              title="Insert block equation"
            >
              $$...$$
            </button>
          </div>
        </div>
      )}

      {/* Symbol Toolbar */}
      {showSymbols && (type === 'math' || type === 'mixed') && (
        <div className="p-3 bg-[var(--white-grey)] rounded-lg border border-[var(--border)]">
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
            {mathSymbols.map((item, index) => (
              <button
                key={index}
                type="button"
                onClick={() => insertSymbol(item.symbol)}
                className="flex flex-col items-center p-2 bg-[var(--card)] border border-[var(--border)] rounded hover:bg-blue-50 hover:border-blue-300 transition-colors group"
                title={`${item.description}: ${item.example}`}
              >
                <span className="text-lg font-mono">{item.display}</span>
                <span className="text-xs text-[var(--text-secondary)] group-hover:text-blue-600">{item.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Editor and Preview */}
      <div className={`grid gap-4 ${showPreview && (type === 'math' || type === 'mixed') ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Text Editor */}
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
            {type === 'math' ? 'LaTeX Input' : type === 'mixed' ? 'Text & Math Input' : 'Text Input'}
          </label>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={rows}
            className={`w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none overflow-hidden bg-[var(--card)] text-[var(--text-primary)] ${
              type === 'math' ? 'font-mono text-sm' : ''
            }`}
            style={{ minHeight: `${rows * 1.5}rem` }}
          />
        </div>

        {/* Preview */}
        {showPreview && (type === 'math' || type === 'mixed') && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-[var(--text-primary)]">
                Math Preview
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyToClipboard}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-[var(--card)] border border-[var(--border)] rounded hover:bg-[var(--lighter-grey)] transition-colors"
                  title="Copy rendered math content to clipboard"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-green-600" />
                      <span className="text-green-600">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy Math
                    </>
                  )}
                </button>
                <button
                  onClick={saveAsPdf}
                  disabled={!value.trim() || generatingPdf}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-600 text-white border border-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Save math content as PDF"
                >
                  {generatingPdf ? (
                    <>
                      <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3" />
                      Save PDF
                    </>
                  )}
                </button>
              </div>
            </div>
            <div
              ref={previewRef}
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--white-grey)] min-h-[150px] overflow-auto text-[var(--text-primary)]"
              style={{ minHeight: `${rows * 1.5}rem` }}
            />
          </div>
        )}
      </div>

      {/* Help Text */}
      {(type === 'math' || type === 'mixed') && (
        <div className="text-xs text-[var(--text-secondary)] space-y-1">
          <p><strong>LaTeX Examples:</strong></p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            <div><code>$x^2 + y^2 = r^2$</code> → Inline equation</div>
            <div><code>$$\int_0^1 x^2 dx$$</code> → Block equation</div>
            <div><code>{'\\frac{a}{b}'}</code> → Fraction</div>
            <div><code>{'\\sqrt{x}'}</code> → Square root</div>
            <div><code>{'\\sum_{i=1}^n x_i'}</code> → Summation</div>
            <div><code>{'\\alpha, \\beta, \\gamma'}</code> → Greek letters</div>
          </div>
        </div>
      )}
    </div>
  );
}
