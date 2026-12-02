import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface LatexSymbolToolbarProps {
  onInsertSymbol: (symbol: string) => void;
  compact?: boolean;
}

// Common LaTeX symbols organized by category
const mathSymbols = [
  { symbol: '^{}', display: 'x²', description: 'Superscript', category: 'Basic' },
  { symbol: '_{}', display: 'x₁', description: 'Subscript', category: 'Basic' },
  { symbol: '\\frac{}{}', display: '½', description: 'Fraction', category: 'Basic' },
  { symbol: '\\sqrt{}', display: '√', description: 'Square root', category: 'Basic' },
  { symbol: '\\int_{}^{} ', display: '∫', description: 'Integral', category: 'Calculus' },
  { symbol: '\\sum_{i=1}^{n} ', display: '∑', description: 'Summation', category: 'Calculus' },
  { symbol: '\\prod_{i=1}^{n} ', display: '∏', description: 'Product', category: 'Calculus' },
  { symbol: '\\lim_{x \\to a} ', display: 'lim', description: 'Limit', category: 'Calculus' },
  { symbol: '\\partial', display: '∂', description: 'Partial derivative', category: 'Calculus' },
  { symbol: '\\nabla', display: '∇', description: 'Nabla/Del', category: 'Calculus' },
  { symbol: '\\oint_{}^{} ', display: '∮', description: 'Contour integral', category: 'Calculus' },
  { symbol: '\\iint_{}^{} ', display: '∬', description: 'Double integral', category: 'Calculus' },
  { symbol: '\\iiint_{}^{} ', display: '∭', description: 'Triple integral', category: 'Calculus' },
  { symbol: '\\log_{}()', display: 'log', description: 'Logarithm', category: 'Functions' },
  { symbol: '\\ln()', display: 'ln', description: 'Natural log', category: 'Functions' },
  { symbol: '\\sin()', display: 'sin', description: 'Sine', category: 'Functions' },
  { symbol: '\\cos()', display: 'cos', description: 'Cosine', category: 'Functions' },
  { symbol: '\\tan()', display: 'tan', description: 'Tangent', category: 'Functions' },
  { symbol: '\\alpha', display: 'α', description: 'Alpha', category: 'Greek' },
  { symbol: '\\beta', display: 'β', description: 'Beta', category: 'Greek' },
  { symbol: '\\gamma', display: 'γ', description: 'Gamma', category: 'Greek' },
  { symbol: '\\delta', display: 'δ', description: 'Delta', category: 'Greek' },
  { symbol: '\\theta', display: 'θ', description: 'Theta', category: 'Greek' },
  { symbol: '\\pi', display: 'π', description: 'Pi', category: 'Greek' },
  { symbol: '\\lambda', display: 'λ', description: 'Lambda', category: 'Greek' },
  { symbol: '\\mu', display: 'μ', description: 'Mu', category: 'Greek' },
  { symbol: '\\sigma', display: 'σ', description: 'Sigma', category: 'Greek' },
  { symbol: '\\infty', display: '∞', description: 'Infinity', category: 'Symbols' },
  { symbol: '\\leq', display: '≤', description: 'Less than or equal', category: 'Symbols' },
  { symbol: '\\geq', display: '≥', description: 'Greater than or equal', category: 'Symbols' },
  { symbol: '\\neq', display: '≠', description: 'Not equal', category: 'Symbols' },
  { symbol: '\\approx', display: '≈', description: 'Approximately equal', category: 'Symbols' },
  { symbol: '\\pm', display: '±', description: 'Plus minus', category: 'Symbols' },
  { symbol: '\\times', display: '×', description: 'Multiplication', category: 'Operators' },
  { symbol: '\\div', display: '÷', description: 'Division', category: 'Operators' },
  { symbol: '\\cdot', display: '·', description: 'Dot product', category: 'Operators' },
  { symbol: '\\in', display: '∈', description: 'Element of', category: 'Sets' },
  { symbol: '\\subset', display: '⊂', description: 'Subset', category: 'Sets' },
  { symbol: '\\cup', display: '∪', description: 'Union', category: 'Sets' },
  { symbol: '\\cap', display: '∩', description: 'Intersection', category: 'Sets' },
  { symbol: '\\rightarrow', display: '→', description: 'Right arrow', category: 'Arrows' },
  { symbol: '\\Rightarrow', display: '⇒', description: 'Implies', category: 'Arrows' },
  { symbol: '\\leftrightarrow', display: '↔', description: 'Left-right arrow', category: 'Arrows' },
  { symbol: '\\binom{}{}', display: 'C', description: 'Binomial coefficient', category: 'Advanced' },
  { symbol: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', display: '(⬜)', description: 'Matrix (parentheses)', category: 'Matrices' },
  { symbol: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', display: '[⬜]', description: 'Matrix (brackets)', category: 'Matrices' },
  { symbol: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', display: '|⬜|', description: 'Determinant', category: 'Matrices' },
];

export function LatexSymbolToolbar({ onInsertSymbol, compact = false }: LatexSymbolToolbarProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  // Get unique categories
  const categories = ['All', ...Array.from(new Set(mathSymbols.map(s => s.category)))];

  // Filter symbols by category
  const filteredSymbols = activeCategory === 'All'
    ? mathSymbols
    : mathSymbols.filter(s => s.category === activeCategory);

  if (!isExpanded) {
    return (
      <div className="border-t border-[var(--border)] bg-[var(--background)]">
        <button
          onClick={() => setIsExpanded(true)}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] transition-colors"
        >
          Symbols
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="border-t border-[var(--border)] bg-[var(--background)]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border)]">
        <div className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wide">
          Symbols
        </div>
        <button
          onClick={() => setIsExpanded(false)}
          className="p-0.5 hover:bg-[var(--muted)] rounded transition-colors"
          title="Hide"
        >
          <ChevronUp className="w-3 h-3 text-[var(--text-tertiary)]" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1 px-3 py-2 overflow-x-auto scrollbar-hide border-b border-[var(--border)]">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveCategory(category)}
            className={`px-2 py-1 text-[11px] rounded-md whitespace-nowrap transition-colors ${
              activeCategory === category
                ? 'bg-[var(--muted)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Symbols Grid */}
      <div className="px-3 py-2">
        <div className="grid grid-cols-8 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-14 xl:grid-cols-16 gap-1 max-h-32 overflow-y-auto">
          {filteredSymbols.map((item, index) => (
            <button
              key={index}
              onClick={() => onInsertSymbol(item.symbol)}
              title={item.description}
              className="aspect-square p-1 text-base hover:bg-[var(--muted)] rounded transition-colors flex items-center justify-center"
            >
              {item.display}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
