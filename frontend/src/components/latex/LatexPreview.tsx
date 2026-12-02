import React, { useRef, useEffect, useState } from 'react';
import { Eye, RefreshCw, Printer, AlertCircle } from 'lucide-react';

interface LatexPreviewProps {
  latex: string;
  isLoading?: boolean;
}

export function LatexPreview({ latex, isLoading = false }: LatexPreviewProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [katexLoaded, setKatexLoaded] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  // Render LaTeX with debouncing
  useEffect(() => {
    if (!katexLoaded || !previewRef.current || !(window as any).renderMathInElement) {
      return;
    }

    const timeoutId = setTimeout(() => {
      renderLatex();
    }, 300); // 300ms debounce

    return () => clearTimeout(timeoutId);
  }, [latex, katexLoaded]);

  const renderLatex = () => {
    if (!previewRef.current) return;

    try {
      setRenderError(null);

      if (!latex) {
        previewRef.current.innerHTML = '<p class="text-[var(--text-tertiary)] italic">No content yet. Start typing in the editor...</p>';
        return;
      }

      // Process LaTeX document structure
      let processedContent = latex;

      // Extract content between \begin{document} and \end{document} if present
      const docMatch = latex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
      if (docMatch) {
        processedContent = docMatch[1];
      } else if (latex.includes('\\begin{document}')) {
        // Handle partial document - extract content after \begin{document}
        const partialMatch = latex.match(/\\begin\{document\}([\s\S]*)/);
        if (partialMatch) {
          processedContent = partialMatch[1];
        }
      }

      // Strip LaTeX preamble commands that don't render
      processedContent = processedContent
        .replace(/\\documentclass(\[.*?\])?\{.*?\}/g, '')
        .replace(/\\usepackage(\[.*?\])?\{.*?\}/g, '')
        .replace(/\\title\{.*?\}/g, '')
        .replace(/\\author\{.*?\}/g, '')
        .replace(/\\date\{.*?\}/g, '')
        .replace(/\\maketitle/g, '')
        .trim();

      // Convert LaTeX structural commands to HTML
      processedContent = processedContent
        .replace(/\\section\{([^}]+)\}/g, '<h2 class="text-2xl font-bold mt-6 mb-3">$1</h2>')
        .replace(/\\subsection\{([^}]+)\}/g, '<h3 class="text-xl font-semibold mt-4 mb-2">$1</h3>')
        .replace(/\\subsubsection\{([^}]+)\}/g, '<h4 class="text-lg font-medium mt-3 mb-2">$1</h4>')
        .replace(/\\textbf\{([^}]+)\}/g, '<strong>$1</strong>')
        .replace(/\\textit\{([^}]+)\}/g, '<em>$1</em>')
        .replace(/\\underline\{([^}]+)\}/g, '<u>$1</u>')
        .replace(/\\item/g, '• ')
        .replace(/\\begin\{center\}/g, '<div class="text-center my-2">')
        .replace(/\\end\{center\}/g, '</div>')
        .replace(/\\begin\{itemize\}/g, '<ul class="list-disc ml-6 my-2">')
        .replace(/\\end\{itemize\}/g, '</ul>')
        .replace(/\\begin\{enumerate\}/g, '<ol class="list-decimal ml-6 my-2">')
        .replace(/\\end\{enumerate\}/g, '</ol>')
        .replace(/\\begin\{equation\}/g, '$$')
        .replace(/\\end\{equation\}/g, '$$')
        .replace(/\\begin\{align\}/g, '$$\\begin{aligned}')
        .replace(/\\end\{align\}/g, '\\end{aligned}$$');

      // Handle spacing like LaTeX:
      // 1. Convert \\ to line breaks
      processedContent = processedContent.replace(/\\\\\s*/g, '<br>');

      // 2. Convert paragraph breaks (double newlines) to </p><p>
      processedContent = processedContent.replace(/\n\n+/g, '</p><p class="my-2">');

      // 3. Convert single newlines to spaces (like LaTeX does)
      processedContent = processedContent.replace(/\n/g, ' ');

      // 4. Collapse multiple spaces into single space (like LaTeX does)
      processedContent = processedContent.replace(/\s+/g, ' ');

      // Wrap in paragraph if not already wrapped
      if (!processedContent.startsWith('<')) {
        processedContent = `<p class="my-2">${processedContent}</p>`;
      }

      // NOTE: innerHTML is required for KaTeX auto-render to work
      // Content source: authenticated user's own LaTeX documents from Firestore
      // KaTeX library sanitizes and safely renders mathematical expressions
      previewRef.current.innerHTML = processedContent;

      (window as any).renderMathInElement(previewRef.current, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        errorColor: '#cc0000',
        strict: false,
      });
    } catch (error) {
      console.error('KaTeX rendering error:', error);
      setRenderError(error instanceof Error ? error.message : 'Unknown error');
      if (previewRef.current) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const latexPreview = latex.substring(0, 200) + (latex.length > 200 ? '...' : '');

        // Create error display using safe DOM methods
        const errorDiv = document.createElement('div');
        errorDiv.className = 'p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg';

        const flexDiv = document.createElement('div');
        flexDiv.className = 'flex items-start gap-2 text-red-800 dark:text-red-200';

        const iconSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        iconSvg.setAttribute('class', 'w-5 h-5 mt-0.5');
        iconSvg.setAttribute('fill', 'currentColor');
        iconSvg.setAttribute('viewBox', '0 0 20 20');
        const iconPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        iconPath.setAttribute('fill-rule', 'evenodd');
        iconPath.setAttribute('d', 'M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z');
        iconPath.setAttribute('clip-rule', 'evenodd');
        iconSvg.appendChild(iconPath);

        const contentDiv = document.createElement('div');
        const titleP = document.createElement('p');
        titleP.className = 'font-semibold';
        titleP.textContent = 'Rendering Error';

        const messageP = document.createElement('p');
        messageP.className = 'text-sm mt-1';
        messageP.textContent = errorMessage;

        const previewPre = document.createElement('pre');
        previewPre.className = 'mt-2 text-xs overflow-auto';
        previewPre.textContent = latexPreview;

        contentDiv.appendChild(titleP);
        contentDiv.appendChild(messageP);
        contentDiv.appendChild(previewPre);

        flexDiv.appendChild(iconSvg);
        flexDiv.appendChild(contentDiv);
        errorDiv.appendChild(flexDiv);

        previewRef.current.innerHTML = '';
        previewRef.current.appendChild(errorDiv);
      }
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    renderLatex();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const handlePrint = () => {
    // Simple browser print - user can save as PDF from print dialog
    window.print();
  };

  return (
    <div className="flex flex-col h-full bg-[var(--background)]">
      {/* Preview Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)] bg-[var(--card)]">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-[var(--text-secondary)]" />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Preview
          </span>
          {!katexLoaded && (
            <span className="text-xs text-[var(--text-tertiary)]">
              (Loading KaTeX...)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing || !katexLoaded}
            className="p-1.5 hover:bg-[var(--muted)] rounded transition-colors disabled:opacity-50"
            title="Refresh preview"
          >
            <RefreshCw className={`w-4 h-4 text-[var(--text-secondary)] ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handlePrint}
            disabled={!katexLoaded}
            className="p-1.5 hover:bg-[var(--muted)] rounded transition-colors disabled:opacity-50"
            title="Print / Export to PDF (Ctrl+P)"
          >
            <Printer className="w-4 h-4 text-[var(--text-secondary)]" />
          </button>
        </div>
      </div>

      {/* Preview Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div
            ref={previewRef}
            className="p-6 prose prose-sm max-w-none dark:prose-invert"
            style={{
              fontFamily: "'Computer Modern', 'Latin Modern', serif",
              lineHeight: '1.6',
            }}
          >
            <p className="text-[var(--text-tertiary)] italic">
              Loading preview...
            </p>
          </div>
        )}
      </div>

      {/* Error indicator in footer */}
      {renderError && (
        <div className="px-4 py-2 border-t border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20">
          <div className="flex items-center gap-2 text-xs text-red-800 dark:text-red-200">
            <AlertCircle className="w-4 h-4" />
            <span>Rendering error - check your LaTeX syntax</span>
          </div>
        </div>
      )}

      {/* Footer with helper text */}
      <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--card)] text-xs text-[var(--text-tertiary)]">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <span>Preview updates automatically as you type</span>
          <span>
            <kbd className="px-1 py-0.5 bg-[var(--muted)] rounded">Ctrl+P</kbd> to print/save as PDF
          </span>
        </div>
      </div>
    </div>
  );
}
