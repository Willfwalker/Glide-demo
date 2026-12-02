'use client';

import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { extractProofReaderText, proofreadEssay } from '@/services/api';
import {
  Upload,
  FileText,
  Loader2,
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  X,
  FileEdit,
  ChevronDown,
  Lightbulb,
  BarChart3,
  MessageSquare,
  BookOpen,
  ClipboardPaste,
  Check,
  Pencil,
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface RubricItem {
  category: string;
  score: number;
  maxScore: number;
  feedback: string;
}

interface Critique {
  id: string;
  text: string;
  type: 'grammar' | 'structure' | 'clarity' | 'style' | 'argument' | 'evidence';
  severity: 'high' | 'medium' | 'low';
  critique: string;
  suggestion: string;
  correctedText: string;
}

interface ProofReaderResult {
  grade: {
    letter: string;
    score: number;
    rubricBreakdown: RubricItem[];
  };
  critiques: Critique[];
  overallFeedback: string;
}

type PageState = 'upload' | 'processing' | 'results';
type ResultTab = 'overview' | 'critiques' | 'summary';
type SeverityFilter = 'all' | 'high' | 'medium' | 'low';
type InputMode = 'upload' | 'paste';

// ============================================================================
// Constants
// ============================================================================

const ACCEPTED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const ACCEPTED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt'];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

const SEVERITY_META: Record<string, { dot: string; text: string; label: string; border: string }> = {
  high: { dot: 'bg-red-400', text: 'text-red-500 dark:text-red-400', label: 'High', border: 'border-l-red-400' },
  medium: { dot: 'bg-amber-400', text: 'text-amber-500 dark:text-amber-400', label: 'Medium', border: 'border-l-amber-400' },
  low: { dot: 'bg-sky-400', text: 'text-sky-500 dark:text-sky-400', label: 'Low', border: 'border-l-sky-400' },
};

const TYPE_LABELS: Record<string, string> = {
  grammar: 'Grammar',
  structure: 'Structure',
  clarity: 'Clarity',
  style: 'Style',
  argument: 'Argument',
  evidence: 'Evidence',
};

const RUBRIC_SEGMENT_COLORS = [
  '#3B82F6', // blue
  '#10B981', // emerald
  '#8B5CF6', // violet
  '#F59E0B', // amber
  '#EC4899', // pink
  '#06B6D4', // cyan
];

const RESULT_TABS: { id: ResultTab; label: string; icon: React.ElementType }[] = [
  { id: 'critiques', label: 'Suggestions', icon: MessageSquare },
  { id: 'overview', label: 'Grade', icon: BarChart3 },
  { id: 'summary', label: 'Summary', icon: BookOpen },
];

// ============================================================================
// Helpers
// ============================================================================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

function buildNormalizedMap(text: string): { normalized: string; toOriginal: number[] } {
  const toOriginal: number[] = [];
  let normalized = '';
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) {
      normalized += ' ';
      toOriginal.push(i);
      while (i < text.length && /\s/.test(text[i])) i++;
    } else {
      normalized += text[i];
      toOriginal.push(i);
      i++;
    }
  }
  return { normalized, toOriginal };
}

/**
 * Builds highlighted HTML from essay text and critiques.
 * Uses whitespace-normalized matching so PDF line breaks don't prevent matches.
 * All text is HTML-escaped first, then sanitized via DOMPurify before rendering.
 * Only <span> and <br/> tags are allowed.
 */
function buildHighlightedHTML(essayText: string, critiques: Critique[]): string {
  const { normalized: normEssay, toOriginal } = buildNormalizedMap(essayText);
  const matches: Array<{ start: number; end: number; critique: Critique }> = [];

  for (const critique of critiques) {
    if (!critique.text) continue;
    const normCritique = critique.text.replace(/\s+/g, ' ').trim();
    const normIndex = normEssay.indexOf(normCritique);
    if (normIndex !== -1) {
      const origStart = toOriginal[normIndex];
      const lastNormIdx = normIndex + normCritique.length - 1;
      let origEnd: number;
      if (lastNormIdx + 1 < toOriginal.length) {
        origEnd = toOriginal[lastNormIdx + 1];
      } else {
        origEnd = essayText.length;
      }
      matches.push({ start: origStart, end: origEnd, critique });
    }
  }

  matches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const nonOverlapping: typeof matches = [];
  let lastEnd = 0;
  for (const match of matches) {
    if (match.start >= lastEnd) {
      nonOverlapping.push(match);
      lastEnd = match.end;
    }
  }

  let html = '';
  let cursor = 0;
  for (const match of nonOverlapping) {
    html += escapeHtml(essayText.slice(cursor, match.start));

    const severityClass = {
      high: 'underline decoration-wavy decoration-2 decoration-red-500 hover:bg-red-500/10',
      medium: 'underline decoration-wavy decoration-[1.5px] decoration-amber-500 hover:bg-amber-500/10',
      low: 'underline decoration-dotted decoration-[1.5px] decoration-sky-500 hover:bg-sky-500/10',
    }[match.critique.severity] || 'underline decoration-wavy decoration-amber-500 hover:bg-amber-500/10';

    html += `<span id="critique-${match.critique.id}" class="cursor-pointer rounded-sm px-0.5 transition-all hover:opacity-80 ${severityClass}" data-critique-id="${match.critique.id}">${escapeHtml(essayText.slice(match.start, match.end))}</span>`;
    cursor = match.end;
  }
  html += escapeHtml(essayText.slice(cursor));

  return html;
}

function getGradeColor(score: number): string {
  if (score >= 90) return 'text-green-600 dark:text-green-400';
  if (score >= 80) return 'text-blue-600 dark:text-blue-400';
  if (score >= 70) return 'text-yellow-600 dark:text-yellow-400';
  if (score >= 60) return 'text-orange-600 dark:text-orange-400';
  return 'text-red-600 dark:text-red-400';
}

function getScoreStrokeColor(score: number): string {
  if (score >= 90) return '#22c55e';
  if (score >= 80) return '#3b82f6';
  if (score >= 70) return '#eab308';
  if (score >= 60) return '#f97316';
  return '#ef4444';
}

function isValidFile(file: File): string | null {
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXTENSIONS.includes(ext)) {
    return 'Invalid file type. Please upload a PDF, DOCX, or TXT file.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'File is too large. Maximum size is 50MB.';
  }
  return null;
}

// ============================================================================
// Component
// ============================================================================

export default function ProofReaderPage() {
  const auth = useAuth();
  const user = (auth as any).user;

  // Core state
  const [pageState, setPageState] = useState<PageState>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [context, setContext] = useState('');
  const [essayText, setEssayText] = useState('');
  const [result, setResult] = useState<ProofReaderResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [proofreading, setProofreading] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [pastedText, setPastedText] = useState('');

  // Interaction state
  const [activeCritiqueId, setActiveCritiqueId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [isEditing, setIsEditing] = useState(false);

  // Split-screen state
  const [activeTab, setActiveTab] = useState<ResultTab>('critiques');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [displayScore, setDisplayScore] = useState(0);
  const [expandedRubricIds, setExpandedRubricIds] = useState<Set<number>>(new Set());
  const [expandedCritiqueId, setExpandedCritiqueId] = useState<string | null>(null);
  const [barAnimated, setBarAnimated] = useState(false);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const essayContainerRef = useRef<HTMLDivElement>(null);

  // Visible critiques (excluding dismissed)
  const visibleCritiques = useMemo(() => {
    if (!result?.critiques) return [];
    return result.critiques.filter(c => !dismissedIds.has(c.id));
  }, [result, dismissedIds]);

  // Filtered critiques for the Critiques tab, sorted by position in essay
  const filteredCritiques = useMemo(() => {
    const { normalized: normEssay } = buildNormalizedMap(essayText);
    const positionOf = (c: Critique): number => {
      if (!c.text) return Infinity;
      const normSnippet = c.text.replace(/\s+/g, ' ').trim();
      const idx = normEssay.indexOf(normSnippet);
      return idx === -1 ? Infinity : idx;
    };
    const sorted = [...visibleCritiques].sort((a, b) => positionOf(a) - positionOf(b));
    if (severityFilter === 'all') return sorted;
    return sorted.filter(c => c.severity === severityFilter);
  }, [visibleCritiques, severityFilter, essayText]);

  // Severity counts for filter pills
  const severityCounts = useMemo(() => {
    const counts: Record<SeverityFilter, number> = { all: visibleCritiques.length, high: 0, medium: 0, low: 0 };
    for (const c of visibleCritiques) {
      if (c.severity in counts) counts[c.severity as SeverityFilter]++;
    }
    return counts;
  }, [visibleCritiques]);

  // Total max score for rubric
  const totalMaxScore = useMemo(() => {
    if (!result?.grade.rubricBreakdown) return 100;
    return result.grade.rubricBreakdown.reduce((sum, item) => sum + item.maxScore, 0);
  }, [result]);

  // Sanitized highlighted HTML
  const sanitizedHTML = useMemo(() => {
    if (!essayText) return '';
    const rawHtml = buildHighlightedHTML(essayText, visibleCritiques);
    return DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: ['span', 'br'],
      ALLOWED_ATTR: ['id', 'class', 'data-critique-id'],
    });
  }, [essayText, visibleCritiques]);

  // Grade count-up animation
  useEffect(() => {
    if (pageState !== 'results' || !result) {
      setDisplayScore(0);
      return;
    }
    const target = result.grade.score;
    const duration = 800;
    const start = performance.now();
    let raf: number;

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplayScore(Math.round(eased * target));
      if (progress < 1) raf = requestAnimationFrame(animate);
    };

    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [pageState, result]);

  // Stacked bar fill animation delay
  useEffect(() => {
    if (pageState === 'results') {
      const timer = setTimeout(() => setBarAnimated(true), 150);
      return () => clearTimeout(timer);
    }
    setBarAnimated(false);
  }, [pageState]);

  // ========== File Handling ==========

  const handleFile = useCallback((selectedFile: File) => {
    const validationError = isValidFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }
    setFile(selectedFile);
    setError(null);
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  }, [handleFile]);

  const removeFile = useCallback(() => {
    setFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // ========== Proofreading Flow ==========

  const handleProofread = async () => {
    if (inputMode === 'upload' && !file) return;
    if (inputMode === 'paste' && !pastedText.trim()) return;

    setError(null);
    setPageState('processing');

    try {
      let textToProofread: string;

      if (inputMode === 'paste') {
        textToProofread = pastedText.trim();
        setEssayText(textToProofread);
      } else {
        setExtracting(true);
        const extractResponse = await extractProofReaderText(file!) as any;
        if (!extractResponse.success) {
          throw new Error(extractResponse.error || 'Failed to extract text from document');
        }
        textToProofread = extractResponse.text;
        setEssayText(textToProofread);
        setExtracting(false);
      }

      setProofreading(true);
      const proofResponse = await proofreadEssay(textToProofread, context) as any;
      if (!proofResponse.success) {
        throw new Error(proofResponse.error || 'Failed to proofread essay');
      }
      setResult(proofResponse.result);
      setPageState('results');
    } catch (err: any) {
      console.error('Proofreading error:', err);
      const message = err?.message || 'An error occurred during proofreading.';
      if (message.includes('overloaded') || message.includes('503')) {
        setError('The AI service is temporarily overloaded. Please try again in a few minutes.');
      } else if (message.includes('tokens') || message.includes('insufficient')) {
        setError('Insufficient tokens. Please upgrade your plan or wait for your monthly reset.');
      } else {
        setError(message);
      }
      setPageState('upload');
    } finally {
      setExtracting(false);
      setProofreading(false);
    }
  };

  // ========== Highlight Interaction ==========

  const handleEssayClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const critiqueId = target.getAttribute('data-critique-id');
    if (critiqueId) {
      setActiveCritiqueId(critiqueId);
      setActiveTab('critiques');
      setExpandedCritiqueId(critiqueId);
      setTimeout(() => {
        document.getElementById(`critique-row-${critiqueId}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 100);
    }
  }, []);

  const handleCritiqueSelect = useCallback((critiqueId: string) => {
    setActiveCritiqueId(critiqueId);
    setExpandedCritiqueId(prev => prev === critiqueId ? null : critiqueId);
    const el = document.getElementById(`critique-${critiqueId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.outline = '2px solid var(--glide-blue)';
      el.style.outlineOffset = '2px';
      setTimeout(() => {
        el.style.outline = '';
        el.style.outlineOffset = '';
      }, 1500);
    }
  }, []);

  // ========== Dismiss & Rubric ==========

  const dismissCritique = useCallback((critiqueId: string) => {
    setDismissedIds(prev => new Set(prev).add(critiqueId));
    if (activeCritiqueId === critiqueId) setActiveCritiqueId(null);
    if (expandedCritiqueId === critiqueId) setExpandedCritiqueId(null);
  }, [activeCritiqueId, expandedCritiqueId]);

  const applyCritique = useCallback((critique: Critique) => {
    if (!critique.correctedText || !critique.text) return;
    // Use normalized matching to find and replace the text
    const { normalized: normEssay, toOriginal } = buildNormalizedMap(essayText);
    const normCritique = critique.text.replace(/\s+/g, ' ').trim();
    const normIndex = normEssay.indexOf(normCritique);
    if (normIndex === -1) return;
    const origStart = toOriginal[normIndex];
    const lastNormIdx = normIndex + normCritique.length - 1;
    const origEnd = lastNormIdx + 1 < toOriginal.length ? toOriginal[lastNormIdx + 1] : essayText.length;
    const newText = essayText.slice(0, origStart) + critique.correctedText + essayText.slice(origEnd);
    setEssayText(newText);
    dismissCritique(critique.id);
  }, [essayText, dismissCritique]);

  const handleEssayEdit = useCallback(() => {
    if (!essayContainerRef.current) return;
    // Extract plain text from contentEditable, preserving line breaks
    const el = essayContainerRef.current;
    const text = el.innerText;
    setEssayText(text);
  }, []);

  const toggleRubricItem = useCallback((index: number) => {
    setExpandedRubricIds(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }, []);

  // ========== Reset ==========

  const resetAll = useCallback(() => {
    setPageState('upload');
    setFile(null);
    setContext('');
    setEssayText('');
    setResult(null);
    setError(null);
    setActiveCritiqueId(null);
    setDismissedIds(new Set());
    setActiveTab('critiques');
    setSeverityFilter('all');
    setDisplayScore(0);
    setExpandedRubricIds(new Set());
    setExpandedCritiqueId(null);
    setBarAnimated(false);
    setPastedText('');
    setIsEditing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // ========== Render ==========

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Proof Reader" />
      <Breadcrumb />
      <div className="p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">

          {/* ==================== UPLOAD STATE ==================== */}
          {pageState === 'upload' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  Proof Reader
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Upload your essay for AI-powered grading, inline critiques, and rubric breakdown.
                </p>
              </div>

              {/* Error Banner */}
              {error && (
                <div className="bg-red-500/10 dark:bg-red-400/10 border border-red-200 dark:border-red-500/20 rounded-lg p-3 flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
                  <p className="flex-1 text-red-700 dark:text-red-300 text-sm">{error}</p>
                  <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 dark:hover:text-red-300">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Input Mode Toggle */}
              <div className="flex rounded-lg border border-[var(--border)] overflow-hidden bg-[var(--card)]">
                <button
                  onClick={() => setInputMode('upload')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                    inputMode === 'upload'
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  Upload File
                </button>
                <button
                  onClick={() => setInputMode('paste')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                    inputMode === 'paste'
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <ClipboardPaste className="w-4 h-4" />
                  Paste Text
                </button>
              </div>

              {/* Upload Card */}
              <div className="bg-[var(--card)] rounded-lg border border-[var(--border)]">
                {/* Input Zone */}
                <div className="p-5">
                  {inputMode === 'upload' ? (
                    <div
                      onDragEnter={handleDragEnter}
                      onDragLeave={handleDragLeave}
                      onDragOver={handleDragOver}
                      onDrop={handleDrop}
                      onClick={() => !file && fileInputRef.current?.click()}
                      className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer ${
                        dragActive
                          ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                          : file
                            ? 'border-green-400 dark:border-green-500/50 bg-green-500/5'
                            : 'border-[var(--border)] hover:border-[var(--glide-blue)] hover:bg-[var(--muted)]'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.txt"
                        onChange={handleFileInputChange}
                        className="hidden"
                      />

                      {file ? (
                        <div className="flex flex-col items-center gap-2">
                          <CheckCircle className="w-8 h-8 text-green-500 dark:text-green-400" />
                          <div>
                            <p className="text-[var(--text-primary)] font-medium text-sm">{file.name}</p>
                            <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                              {(file.size / 1024).toFixed(1)} KB
                            </p>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); removeFile(); }}
                            className="text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 flex items-center gap-1"
                          >
                            <X className="w-3 h-3" />
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Upload className="w-8 h-8 text-[var(--text-tertiary)]" />
                          <div>
                            <p className="text-sm text-[var(--text-primary)] font-medium">
                              {dragActive ? 'Drop your file here' : 'Drop your essay here, or click to browse'}
                            </p>
                            <p className="text-xs text-[var(--text-tertiary)] mt-1">
                              PDF, DOCX, or TXT &middot; Max 50MB
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <textarea
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="Paste or type your essay text here..."
                      className="w-full h-56 p-4 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text-primary)] resize-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent placeholder:text-[var(--text-tertiary)] text-sm leading-relaxed"
                    />
                  )}
                </div>

                {/* Context Input */}
                <div className="px-5 pb-5 border-t border-[var(--border)] pt-4">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-2">
                    <Lightbulb className="w-3.5 h-3.5" />
                    Additional Context
                    <span className="text-[var(--text-tertiary)]">(optional)</span>
                  </label>
                  <textarea
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder="Paste your essay prompt, rubric, or special instructions..."
                    className="w-full h-24 p-3 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text-primary)] resize-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent placeholder:text-[var(--text-tertiary)] text-sm"
                  />
                </div>

                {/* Submit */}
                <div className="px-5 pb-5">
                  <button
                    onClick={handleProofread}
                    disabled={inputMode === 'upload' ? !file : !pastedText.trim()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity text-sm font-medium touch-manipulation"
                  >
                    <FileEdit className="w-4 h-4" />
                    Proofread My Essay
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PROCESSING STATE ==================== */}
          {pageState === 'processing' && (
            <div className="max-w-lg mx-auto space-y-5">
              <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] overflow-hidden">
                {/* Thin progress bar */}
                <div className="h-1 bg-[var(--muted)]">
                  <div
                    className="h-full bg-[var(--glide-blue)] transition-all duration-1000 ease-out"
                    style={{ width: extracting ? '35%' : proofreading ? '75%' : '100%' }}
                  />
                </div>

                <div className="p-8 flex flex-col items-center text-center space-y-4">
                  <Loader2 className="w-10 h-10 animate-spin text-[var(--glide-blue)]" />
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {extracting ? 'Reading Document' : 'Proofreading'}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-sm">
                      {extracting
                        ? 'Extracting text from your document...'
                        : 'Analyzing grammar, structure, clarity, and arguments. Generating your grade and critiques.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Extracted text preview */}
              {essayText && !extracting && (
                <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4">
                  <h3 className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-2">Extracted Text</h3>
                  <div className="whitespace-pre-wrap text-xs text-[var(--text-secondary)] leading-relaxed max-h-48 overflow-y-auto rounded bg-[var(--muted)] p-3">
                    {essayText.slice(0, 800)}{essayText.length > 800 ? '...' : ''}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== RESULTS STATE ==================== */}
          {pageState === 'results' && result && (
            <div className="space-y-4">
              {/* Split Screen */}
              <div className="flex flex-col lg:flex-row gap-4">

                {/* ===== LEFT: Essay Panel ===== */}
                <div className="flex-1 min-w-0">
                  <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] flex flex-col overflow-hidden max-h-[70vh] lg:max-h-none lg:h-[calc(100vh-11rem)]">
                    {/* Essay Header */}
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)] shrink-0">
                      <div className="flex items-center gap-2 text-sm">
                        <FileText className="w-4 h-4 text-[var(--text-tertiary)]" />
                        <span className="font-medium text-[var(--text-primary)]">Essay</span>
                        <span className="text-[var(--text-tertiary)]">&middot;</span>
                        <span className="text-[var(--text-tertiary)]">{visibleCritiques.length} annotations</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (isEditing) handleEssayEdit();
                            setIsEditing(!isEditing);
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                            isEditing
                              ? 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20'
                              : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isEditing ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
                          {isEditing ? 'Done' : 'Edit'}
                        </button>
                        <div className="flex items-center gap-3 text-xs text-[var(--text-tertiary)]">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> High
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Med
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> Low
                          </span>
                        </div>
                      </div>
                    </div>
                    {isEditing ? (
                      <textarea
                        value={essayText}
                        onChange={(e) => setEssayText(e.target.value)}
                        className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap bg-[var(--card)] resize-none focus:outline-none border-none"
                      />
                    ) : (
                      /*
                        Essay HTML is built from user-uploaded text that is fully HTML-escaped,
                        then sanitized through DOMPurify with only span/br tags allowed.
                      */
                      <div
                        ref={essayContainerRef}
                        className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap"
                        dangerouslySetInnerHTML={{ __html: sanitizedHTML }}
                        onClick={handleEssayClick}
                      />
                    )}
                  </div>
                </div>

                {/* ===== RIGHT: Tabbed Panel ===== */}
                <div className="w-full lg:w-[420px] shrink-0">
                  <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] flex flex-col overflow-hidden max-h-[70vh] lg:max-h-none lg:h-[calc(100vh-11rem)]">
                    {/* Score Strip */}
                    <div className="flex items-center gap-3 px-4 py-2.5 border-b border-[var(--border)] shrink-0 bg-[var(--muted)]/30">
                      <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0 -rotate-90">
                        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--border)" strokeWidth="4" />
                        <circle
                          cx="24" cy="24" r="20" fill="none"
                          stroke={getScoreStrokeColor(result.grade.score)}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 20}
                          strokeDashoffset={2 * Math.PI * 20 * (1 - displayScore / totalMaxScore)}
                          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}
                        />
                      </svg>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className={`text-lg font-bold font-mono tabular-nums ${getGradeColor(result.grade.score)}`}>{displayScore}</span>
                          <span className="text-xs text-[var(--text-tertiary)] font-mono">/ {totalMaxScore}</span>
                          <span className="ml-1 text-sm font-semibold text-[var(--text-primary)]">{result.grade.letter}</span>
                        </div>
                        <p className="text-xs text-[var(--text-tertiary)]">{visibleCritiques.length} suggestions</p>
                      </div>
                    </div>

                    {/* Tab Bar */}
                    <div className="flex border-b border-[var(--border)] shrink-0">
                      {RESULT_TABS.map(tab => {
                        const Icon = tab.icon;
                        return (
                          <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                              activeTab === tab.id
                                ? 'text-[var(--glide-blue)] border-b-2 border-[var(--glide-blue)] -mb-px'
                                : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-y-auto">

                      {/* ---- OVERVIEW TAB ---- */}
                      {activeTab === 'overview' && (
                        <div className="p-5 space-y-6">
                          {/* Circular Score */}
                          <div className="flex flex-col items-center py-4">
                            <div className="relative">
                              <svg width="136" height="136" viewBox="0 0 136 136" className="-rotate-90">
                                <circle cx="68" cy="68" r="58" fill="none" stroke="var(--border)" strokeWidth="8" />
                                <circle
                                  cx="68" cy="68" r="58" fill="none"
                                  stroke={getScoreStrokeColor(result.grade.score)}
                                  strokeWidth="8"
                                  strokeLinecap="round"
                                  strokeDasharray={2 * Math.PI * 58}
                                  strokeDashoffset={2 * Math.PI * 58 * (1 - displayScore / totalMaxScore)}
                                  style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}
                                />
                              </svg>
                              <div className="absolute inset-0 flex flex-col items-center justify-center rotate-0">
                                <span className={`font-mono text-3xl font-bold tabular-nums ${getGradeColor(result.grade.score)}`}>
                                  {displayScore}
                                </span>
                                <span className="text-xs text-[var(--text-tertiary)] font-mono">/ {totalMaxScore}</span>
                              </div>
                            </div>
                            <span className="mt-2 text-2xl font-bold text-[var(--text-primary)]">{result.grade.letter}</span>
                          </div>

                          {/* Stacked Rubric Bar */}
                          <div className="space-y-3">
                            <div className="flex h-3 rounded-full overflow-hidden bg-[var(--muted)]">
                              {result.grade.rubricBreakdown.map((item, i) => (
                                <div
                                  key={i}
                                  className="first:rounded-l-full last:rounded-r-full"
                                  style={{
                                    width: barAnimated ? `${(item.score / totalMaxScore) * 100}%` : '0%',
                                    backgroundColor: RUBRIC_SEGMENT_COLORS[i % RUBRIC_SEGMENT_COLORS.length],
                                    transition: `width 0.8s cubic-bezier(0.4, 0, 0.2, 1) ${i * 80}ms`,
                                  }}
                                  title={`${item.category}: ${item.score}/${item.maxScore}`}
                                />
                              ))}
                            </div>

                            {/* Rubric Items */}
                            <div className="space-y-0.5">
                              {result.grade.rubricBreakdown.map((item, i) => {
                                const isExpanded = expandedRubricIds.has(i);
                                const color = RUBRIC_SEGMENT_COLORS[i % RUBRIC_SEGMENT_COLORS.length];
                                return (
                                  <div key={i}>
                                    <button
                                      onClick={() => toggleRubricItem(i)}
                                      className="w-full flex items-center gap-2.5 px-2 py-2 rounded-md hover:bg-[var(--muted)] transition-colors text-left group"
                                    >
                                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: color }} />
                                      <span className="flex-1 text-sm text-[var(--text-primary)] truncate">{item.category}</span>
                                      <span className={`text-sm font-mono font-medium tabular-nums ${getGradeColor((item.score / item.maxScore) * 100)}`}>
                                        {item.score}/{item.maxScore}
                                      </span>
                                      <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-tertiary)] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isExpanded && item.feedback && (
                                      <div
                                        className="ml-5 mr-2 mb-2 pl-3 text-xs text-[var(--text-secondary)] leading-relaxed border-l-2"
                                        style={{ borderColor: color }}
                                      >
                                        {item.feedback}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* ---- CRITIQUES TAB ---- */}
                      {activeTab === 'critiques' && (
                        <div>
                          {/* Filter Pills */}
                          <div className="flex items-center gap-1.5 px-4 py-3 border-b border-[var(--border)]">
                            {(['all', 'high', 'medium', 'low'] as SeverityFilter[]).map(filter => {
                              const meta = filter !== 'all' ? SEVERITY_META[filter] : null;
                              return (
                                <button
                                  key={filter}
                                  onClick={() => setSeverityFilter(filter)}
                                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                    severityFilter === filter
                                      ? 'bg-[var(--glide-blue)] text-white'
                                      : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {meta && (
                                    <span className={`w-1.5 h-1.5 rounded-full ${severityFilter === filter ? 'bg-white/70' : meta.dot}`} />
                                  )}
                                  <span className="capitalize">{filter}</span>
                                  <span className={severityFilter === filter ? 'opacity-70' : 'opacity-50'}>
                                    {severityCounts[filter]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Critique List */}
                          <div className="divide-y divide-[var(--border)]">
                            {filteredCritiques.map((critique) => {
                              const meta = SEVERITY_META[critique.severity] || SEVERITY_META.medium;
                              const isActive = activeCritiqueId === critique.id;
                              const isExpanded = expandedCritiqueId === critique.id;

                              return (
                                <div
                                  key={critique.id}
                                  id={`critique-row-${critique.id}`}
                                  className={`border-l-4 ${meta.border} transition-colors ${
                                    isActive ? 'bg-[var(--glide-blue-10)]' : 'hover:bg-[var(--muted)]'
                                  }`}
                                >
                                  {/* Critique Header */}
                                  <div className="flex items-center justify-between px-4 pt-3 pb-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-[var(--muted)] text-[var(--text-secondary)]">
                                        {TYPE_LABELS[critique.type] || critique.type}
                                      </span>
                                      <span className={`text-xs font-medium ${meta.text}`}>
                                        {meta.label}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      {critique.correctedText && critique.text && (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); applyCritique(critique); }}
                                          className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-green-600 dark:text-green-400 hover:bg-green-500/10 transition-colors"
                                          title="Apply correction"
                                        >
                                          <Check className="w-3 h-3" />
                                          Apply
                                        </button>
                                      )}
                                      <button
                                        onClick={(e) => { e.stopPropagation(); dismissCritique(critique.id); }}
                                        className="p-1 rounded text-[var(--text-tertiary)] hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                        title="Dismiss"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Critique Body */}
                                  <div
                                    className="px-4 pb-3 cursor-pointer"
                                    onClick={() => handleCritiqueSelect(critique.id)}
                                  >
                                    <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                                      {critique.critique}
                                    </p>
                                  </div>

                                  {/* Expanded Detail */}
                                  {isExpanded && (
                                    <div className="px-4 pb-4 space-y-3 border-t border-[var(--border)] pt-3">
                                      {critique.text && (
                                        <div>
                                          <span className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Original</span>
                                          <p className="mt-1.5 text-xs text-[var(--text-secondary)] font-mono leading-relaxed bg-[var(--muted)] rounded-md p-3">
                                            &ldquo;{critique.text.length > 250 ? critique.text.slice(0, 250) + '...' : critique.text}&rdquo;
                                          </p>
                                        </div>
                                      )}
                                      {critique.correctedText && critique.text && (
                                        <div>
                                          <span className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Correction</span>
                                          <div className="mt-1.5 flex items-center gap-2 p-3 rounded-md bg-[var(--muted)] text-sm font-mono">
                                            <span className="line-through text-red-500 dark:text-red-400">{critique.text.length > 150 ? critique.text.slice(0, 150) + '...' : critique.text}</span>
                                            <span className="text-[var(--text-tertiary)]">&rarr;</span>
                                            <span className="text-green-600 dark:text-green-400">{critique.correctedText}</span>
                                          </div>
                                        </div>
                                      )}
                                      {critique.suggestion && (
                                        <div>
                                          <span className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Suggestion</span>
                                          <div className="mt-1.5 flex items-start gap-2 p-3 rounded-md bg-amber-500/5 dark:bg-amber-400/5 border border-amber-300/30 dark:border-amber-500/15">
                                            <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                                            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                                              {critique.suggestion}
                                            </p>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {filteredCritiques.length === 0 && (
                              <div className="text-center py-12">
                                <CheckCircle className="w-8 h-8 mx-auto mb-2 text-green-500 dark:text-green-400" />
                                <p className="text-sm text-[var(--text-tertiary)]">
                                  {dismissedIds.size > 0 ? 'All critiques dismissed.' : severityFilter !== 'all' ? 'No critiques at this severity.' : 'No critiques found.'}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* ---- SUMMARY TAB ---- */}
                      {activeTab === 'summary' && (
                        <div className="p-5 space-y-5">
                          <div>
                            <h3 className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-3">Overall Assessment</h3>
                            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                              {result.overallFeedback}
                            </p>
                          </div>

                          {/* Quick severity stats */}
                          <div className="grid grid-cols-3 gap-3 pt-2">
                            {(['high', 'medium', 'low'] as const).map(severity => {
                              const meta = SEVERITY_META[severity];
                              const count = severityCounts[severity];
                              return (
                                <button
                                  key={severity}
                                  onClick={() => { setActiveTab('critiques'); setSeverityFilter(severity); }}
                                  className="flex flex-col items-center gap-1 p-3 rounded-lg bg-[var(--muted)] hover:bg-[var(--border)] transition-colors cursor-pointer"
                                >
                                  <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                                  <span className="text-lg font-mono font-semibold text-[var(--text-primary)] tabular-nums">{count}</span>
                                  <span className="text-xs text-[var(--text-tertiary)]">{meta.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Score breakdown */}
                          <div className="pt-2">
                            <h3 className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-3">Score Breakdown</h3>
                            <div className="space-y-2">
                              {result.grade.rubricBreakdown.map((item, i) => {
                                const pct = Math.round((item.score / item.maxScore) * 100);
                                const color = RUBRIC_SEGMENT_COLORS[i % RUBRIC_SEGMENT_COLORS.length];
                                return (
                                  <div key={i} className="flex items-center gap-3">
                                    <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: color }} />
                                    <span className="flex-1 text-xs text-[var(--text-secondary)] truncate">{item.category}</span>
                                    <span className="text-xs font-mono text-[var(--text-tertiary)] tabular-nums">{pct}%</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
