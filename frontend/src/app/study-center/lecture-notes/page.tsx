'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { lectureNotesService } from '@/services/lectureNotesService';
import { getCurrentCoursesData } from '@/services/api';
import { getCurrentSemesterCourses, getLastSemesterCourses, getCurrentSemesterInfo } from '@/utils/courseFilters';
import {
  Mic,
  Plus,
  Loader2,
  Search,
  FileText,
  Trash2,
  Share2,
  Copy,
  Check,
  BookOpen,
  X,
  Printer,
  ArrowLeft,
  Sparkles,
  Lightbulb,
  Zap,
  ListChecks,
  AlertCircle,
  TrendingUp,
  BarChart3,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Eye,
  CheckCircle2,
  Headphones
} from 'lucide-react';
import Link from 'next/link';

/**
 * Helper function to render text with markdown-style formatting
 */
function formatMarkdownText(text: string): React.ReactNode {
  if (!text) return text;

  const processText = (input: string, keyPrefix: string = ''): React.ReactNode[] => {
    const result: React.ReactNode[] = [];
    let remaining = input;
    let keyIndex = 0;

    while (remaining.length > 0) {
      const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
      if (boldMatch) {
        const boldContent = boldMatch[1];
        const innerContent = processText(boldContent, `${keyPrefix}b${keyIndex}-`);
        result.push(
          <strong key={`${keyPrefix}bold-${keyIndex}`} className="font-semibold text-[var(--text-primary)]">
            {innerContent}
          </strong>
        );
        remaining = remaining.slice(boldMatch[0].length);
        keyIndex++;
        continue;
      }

      const italicAsteriskMatch = remaining.match(/^\*([^*\n]+)\*/);
      if (italicAsteriskMatch) {
        result.push(
          <em key={`${keyPrefix}italic-${keyIndex}`} className="italic">
            {italicAsteriskMatch[1]}
          </em>
        );
        remaining = remaining.slice(italicAsteriskMatch[0].length);
        keyIndex++;
        continue;
      }

      const italicUnderscoreMatch = remaining.match(/^_([^_\n]+)_/);
      if (italicUnderscoreMatch) {
        result.push(
          <em key={`${keyPrefix}italic-u-${keyIndex}`} className="italic">
            {italicUnderscoreMatch[1]}
          </em>
        );
        remaining = remaining.slice(italicUnderscoreMatch[0].length);
        keyIndex++;
        continue;
      }

      const nextSpecial = remaining.search(/[*_]/);
      if (nextSpecial === -1) {
        result.push(remaining);
        break;
      } else if (nextSpecial === 0) {
        result.push(remaining[0]);
        remaining = remaining.slice(1);
      } else {
        result.push(remaining.slice(0, nextSpecial));
        remaining = remaining.slice(nextSpecial);
      }
      keyIndex++;
    }

    return result;
  };

  return processText(text);
}

interface NoteContent {
  summary?: string;
  keyPoints?: string[];
  tldr?: string;
  title?: string;
  studyQuestions?: string[];
  definitions?: Array<{ term: string; definition: string }>;
  insights?: Array<{ insight: string; significance: string }>;
  quickReview?: string[];
  detailedNotes?: string;
  connections?: Array<{ concepts: string[]; relationship: string }>;
  examples?: Array<{ title: string; description: string; significance: string }>;
  formulas?: Array<{ name: string; formula: string; explanation: string }>;
  timeline?: Array<{ date: string; event: string; significance: string }>;
  causeEffect?: Array<{ cause: string; effect: string; explanation: string }>;
  comparisons?: Array<{ item1: string; item2: string; similarities: string[]; differences: string[] }>;
  stepByStep?: Array<{ title: string; steps: string[] }>;
  contentAnalysis?: {
    subjectArea?: string;
    contentType?: string;
    complexityLevel?: string;
    mainThesis?: string;
  };
}

interface LectureNote {
  id: string;
  title: string;
  courseId: string;
  courseName: string;
  createdAt: string | { _seconds: number; _nanoseconds: number } | { seconds: number; nanoseconds: number };
  status?: string;
  notes?: NoteContent;
  generatedNotes?: NoteContent;
  audioUrls?: string[];
  metadata?: {
    duration?: number;
    wordCount?: number;
  };
}

interface CourseStats {
  courseId: string;
  courseName: string;
  noteCount: number;
  totalDuration: number;
}

interface CurrentCourse {
  id: number;
  name: string;
  code?: string;
  term?: string;
}

function AudioPlayer({ audioUrls }: { audioUrls: string[] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentChunk, setCurrentChunk] = useState(0);
  const totalChunks = audioUrls.length;

  const handleEnded = () => {
    if (currentChunk < totalChunks - 1) {
      setCurrentChunk(prev => prev + 1);
    }
  };

  // Auto-play next chunk when currentChunk changes (except initial load)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    audioRef.current?.play().catch(() => {});
  }, [currentChunk]);

  return (
    <div className="bg-slate-50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-700/50 rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] flex items-center">
          <Headphones className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-slate-500 dark:text-slate-400" />
          Listen to Lecture
        </h4>
        {totalChunks > 1 && (
          <span className="text-xs text-[var(--text-secondary)]">
            Part {currentChunk + 1} of {totalChunks}
          </span>
        )}
      </div>
      <audio
        ref={audioRef}
        key={audioUrls[currentChunk]}
        src={audioUrls[currentChunk]}
        controls
        onEnded={handleEnded}
        className="w-full"
      />
      {totalChunks > 1 && (
        <div className="flex items-center gap-2 mt-3">
          {audioUrls.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentChunk(idx)}
              className={`text-xs px-2.5 py-1 rounded-full transition-colors ${
                idx === currentChunk
                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-medium'
                  : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--border)]'
              }`}
            >
              Part {idx + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function LectureNotesPage() {
  const { user } = useTypedAuth();
  const [allNotes, setAllNotes] = useState<LectureNote[]>([]);
  const [courseStats, setCourseStats] = useState<CourseStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<LectureNote | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [sortBy, setSortBy] = useState<'date' | 'title' | 'course'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isMobileCourseDropdownOpen, setIsMobileCourseDropdownOpen] = useState(false);
  const [currentCourses, setCurrentCourses] = useState<CurrentCourse[]>([]);
  const [collapsedSemesters, setCollapsedSemesters] = useState<Set<string>>(new Set());
  const printRef = useRef<HTMLDivElement>(null);
  const mobileCourseDropdownRef = useRef<HTMLDivElement>(null);
  const primaryActionClasses = 'course-action-primary bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors';
  const accentTextClasses = 'text-[var(--glide-blue)] dark:text-[#93C5FD]';
  const accentSurfaceClasses = 'bg-[var(--glide-blue-10)] dark:bg-[#22314D]';
  const accentSurfaceHoverClasses = 'hover:bg-[var(--glide-blue-20)] dark:hover:bg-[#26385A]';
  const selectedCourseClasses = `${accentSurfaceClasses} ${accentTextClasses}`;

  useEffect(() => {
    if (user) {
      loadLectureNotes();
      loadCurrentCourses();
    }
  }, [user]);

  const loadCurrentCourses = async () => {
    try {
      const response = await getCurrentCoursesData() as { courses?: CurrentCourse[] };
      if (response?.courses) {
        setCurrentCourses(response.courses);
      }
    } catch (error) {
      console.error('Error loading current courses:', error);
    }
  };

  // Lock body scroll when modal is open
  useEffect(() => {
    if (showDetailModal || showShareModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showDetailModal, showShareModal]);

  // Close mobile course dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (mobileCourseDropdownRef.current && !mobileCourseDropdownRef.current.contains(event.target as Node)) {
        setIsMobileCourseDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadLectureNotes = async () => {
    try {
      setLoading(true);
      const response = await lectureNotesService.getHistory(100) as { success: boolean; notes: LectureNote[] };
      if (response.success && response.notes) {
        setAllNotes(response.notes);

        // Calculate course stats
        const statsMap = new Map<string, CourseStats>();
        response.notes.forEach((note: LectureNote) => {
          const courseId = note.courseId || 'uncategorized';
          const existing = statsMap.get(courseId);
          if (existing) {
            existing.noteCount++;
            existing.totalDuration += note.metadata?.duration || 0;
          } else {
            statsMap.set(courseId, {
              courseId,
              courseName: note.courseName || 'Uncategorized',
              noteCount: 1,
              totalDuration: note.metadata?.duration || 0
            });
          }
        });
        setCourseStats(Array.from(statsMap.values()).sort((a, b) => b.noteCount - a.noteCount));
      }
    } catch (error) {
      console.error('Error loading lecture notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNote = async (noteId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to delete this lecture note?')) return;

    // Close modal immediately if open
    if (showDetailModal) {
      setShowDetailModal(false);
      setSelectedNote(null);
    }

    // Optimistically remove from state for instant UI feedback
    const noteToDelete = allNotes.find(n => n.id === noteId);
    setAllNotes(prev => prev.filter(n => n.id !== noteId));

    // Update course stats
    setCourseStats(prev => {
      const updated = prev.map(cs => {
        if (cs.courseId === noteToDelete?.courseId) {
          return {
            ...cs,
            noteCount: cs.noteCount - 1,
            totalDuration: cs.totalDuration - (noteToDelete?.metadata?.duration || 0)
          };
        }
        return cs;
      }).filter(cs => cs.noteCount > 0); // Remove courses with no notes
      return updated;
    });

    try {
      await lectureNotesService.deleteJob(noteId);
    } catch (error) {
      console.error('Error deleting note:', error);
      // Restore the note if delete failed
      if (noteToDelete) {
        setAllNotes(prev => [...prev, noteToDelete]);
      }
      alert('Failed to delete note. Please try again.');
    }
  };

  const handleViewNote = (note: LectureNote) => {
    setSelectedNote(note);
    setShowDetailModal(true);
  };

  const handleShare = (note: LectureNote, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedNote(note);
    const url = `${window.location.origin}/study-center/lecture-notes/shared/${note.id}`;
    setShareUrl(url);
    setShowShareModal(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Error copying link:', error);
    }
  };

  const handleSort = (column: 'date' | 'title' | 'course') => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const handlePrint = () => {
    if (!selectedNote) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const noteData = selectedNote?.generatedNotes || selectedNote?.notes;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${selectedNote?.title || 'Lecture Notes'}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; line-height: 1.6; color: #1a1a1a; }
          h1 { font-size: 24px; margin-bottom: 8px; }
          h2 { font-size: 18px; margin: 24px 0 12px; color: #333; border-bottom: 2px solid #e5e5e5; padding-bottom: 8px; }
          .meta { color: #666; font-size: 14px; margin-bottom: 24px; }
          .tldr { background: #fff8e1; padding: 16px; border-radius: 8px; margin-bottom: 24px; border-left: 4px solid #ff8f00; }
          .tldr-label { font-weight: 600; color: #ff8f00; margin-bottom: 8px; }
          .summary { background: #e3f2fd; padding: 16px; border-radius: 8px; margin-bottom: 24px; }
          .key-point { display: flex; margin-bottom: 12px; }
          .key-point-number { width: 24px; height: 24px; background: #4caf50; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; margin-right: 12px; flex-shrink: 0; }
          .definition { background: #f3e5f5; padding: 12px; border-radius: 8px; margin-bottom: 12px; border-left: 4px solid #9c27b0; }
          .definition-term { font-weight: 600; color: #7b1fa2; margin-bottom: 4px; }
          .question { background: #ffebee; padding: 12px; border-radius: 8px; margin-bottom: 12px; border-left: 4px solid #f44336; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        <h1>${selectedNote?.title || 'Lecture Notes'}</h1>
        <div class="meta">${selectedNote?.courseName || ''} • ${formatDate(selectedNote?.createdAt || '')}</div>
        ${noteData?.tldr ? `<div class="tldr"><div class="tldr-label">TL;DR</div><div>${noteData.tldr}</div></div>` : ''}
        ${noteData?.summary ? `<h2>Summary</h2><div class="summary">${noteData.summary}</div>` : ''}
        ${noteData?.keyPoints?.length ? `<h2>Key Points</h2>${noteData.keyPoints.map((p, i) => `<div class="key-point"><div class="key-point-number">${i + 1}</div><div>${p}</div></div>`).join('')}` : ''}
        ${noteData?.definitions?.length ? `<h2>Vocabulary</h2>${noteData.definitions.map(d => `<div class="definition"><div class="definition-term">${d.term}</div><div>${d.definition}</div></div>`).join('')}` : ''}
        ${noteData?.studyQuestions?.length ? `<h2>Study Questions</h2>${noteData.studyQuestions.map(q => `<div class="question">${q}</div>`).join('')}` : ''}
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
  };

  // Helper to parse Firebase Timestamp or ISO string to Date
  const parseDate = (dateValue: unknown): Date | null => {
    if (!dateValue) return null;

    // Handle Firebase Timestamp object (has _seconds or seconds property)
    if (typeof dateValue === 'object' && dateValue !== null) {
      const timestamp = dateValue as { _seconds?: number; seconds?: number; _nanoseconds?: number; nanoseconds?: number };
      if (timestamp._seconds !== undefined) {
        return new Date(timestamp._seconds * 1000);
      }
      if (timestamp.seconds !== undefined) {
        return new Date(timestamp.seconds * 1000);
      }
      // Handle Date object
      if (dateValue instanceof Date) {
        return dateValue;
      }
    }

    // Handle ISO string
    if (typeof dateValue === 'string') {
      const date = new Date(dateValue);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }

    return null;
  };

  const formatDate = (dateValue: unknown) => {
    const date = parseDate(dateValue);
    if (!date) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getRelativeDate = (dateValue: unknown) => {
    const date = parseDate(dateValue);
    if (!date) return '';
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return formatDate(dateValue);
  };

  const getNoteData = (note: LectureNote) => note.generatedNotes || note.notes || {};

  // Calculate stats
  const totalNotes = allNotes.length;
  const thisWeekNotes = allNotes.filter(n => {
    const noteDate = parseDate(n.createdAt);
    if (!noteDate) return false;
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return noteDate >= weekAgo;
  }).length;
  const mostActiveCourseName = courseStats[0]?.courseName || '-';
  const selectedCourseStats = selectedCourse
    ? courseStats.find(course => course.courseId === selectedCourse)
    : null;

  // Filter courseStats to only show current semester courses (for mobile dropdown)
  const currentCourseIds = new Set(currentCourses.map(c => String(c.id)));
  const currentCourseStats = courseStats.filter(cs => currentCourseIds.has(cs.courseId));

  // Group courses by semester for collapsible sidebar
  // Uses the same filtering logic as the courses page (courseFilters.ts)
  const semesterGroups = (() => {
    const semesterInfo = getCurrentSemesterInfo();
    const currentLabel = `${semesterInfo.term} ${semesterInfo.year}`;
    const lastLabel = semesterInfo.term === 'Fall'
      ? `Spring ${semesterInfo.year}`
      : `Fall ${semesterInfo.year - 1}`;

    // Adapt currentCourses to the format expected by courseFilters
    const adaptedCourses = currentCourses.map(c => ({
      id: c.id,
      name: c.name,
      course_code: c.code || '',
      term: c.term,
    }));

    // Use the same filters as the courses page
    const currentSemesterCourses = getCurrentSemesterCourses(adaptedCourses);
    const lastSemesterCourses = getLastSemesterCourses(adaptedCourses);

    const currentIds = new Set(currentSemesterCourses.map(c => String(c.id)));
    const lastIds = new Set(lastSemesterCourses.map(c => String(c.id)));

    // Categorize each courseStats entry
    const currentGroup: CourseStats[] = [];
    const lastGroup: CourseStats[] = [];
    const pastGroup: CourseStats[] = [];

    courseStats.forEach(cs => {
      if (currentIds.has(cs.courseId)) {
        currentGroup.push(cs);
      } else if (lastIds.has(cs.courseId)) {
        lastGroup.push(cs);
      } else {
        pastGroup.push(cs);
      }
    });

    // Build sorted groups array (current first, then last, then past)
    const groups: [string, CourseStats[]][] = [];
    if (currentGroup.length > 0) groups.push([currentLabel, currentGroup]);
    if (lastGroup.length > 0) groups.push([lastLabel, lastGroup]);
    if (pastGroup.length > 0) groups.push(['Past Courses', pastGroup]);

    return { groups, currentTerm: currentLabel };
  })();

  const toggleSemester = (term: string) => {
    // Always filter to this semester's lectures
    setSelectedSemester(term);
    setSelectedCourse(null);
    // Toggle collapse/expand for the course list inside
    setCollapsedSemesters(prev => {
      const next = new Set(prev);
      if (next.has(term)) next.delete(term);
      else next.add(term);
      return next;
    });
  };

  // Helper: get course IDs for a semester group
  const getSemesterCourseIds = (term: string): Set<string> => {
    const group = semesterGroups.groups.find(([t]) => t === term);
    return new Set(group ? group[1].map(c => c.courseId) : []);
  };

  // Collapse all semester folders on first load
  useEffect(() => {
    if (semesterGroups.groups.length > 0 && collapsedSemesters.size === 0) {
      setCollapsedSemesters(new Set(semesterGroups.groups.map(([term]) => term)));
    }
  }, [semesterGroups.groups.length]);

  // Filter and sort notes
  const activeSemesterCourseIds = selectedSemester ? getSemesterCourseIds(selectedSemester) : null;
  const filteredNotes = allNotes
    .filter(note => {
      if (selectedCourse && note.courseId !== selectedCourse) return false;
      if (!selectedCourse && activeSemesterCourseIds && !activeSemesterCourseIds.has(note.courseId)) return false;
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        return (
          note.title.toLowerCase().includes(search) ||
          note.courseName?.toLowerCase().includes(search) ||
          getNoteData(note).tldr?.toLowerCase().includes(search)
        );
      }
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'date') {
        const dateA = parseDate(a.createdAt)?.getTime() || 0;
        const dateB = parseDate(b.createdAt)?.getTime() || 0;
        comparison = dateB - dateA;
      } else if (sortBy === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (sortBy === 'course') {
        comparison = (a.courseName || '').localeCompare(b.courseName || '');
      }
      return sortOrder === 'asc' ? -comparison : comparison;
    });

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)]">
        <Header title="Lecture Notes" />
        <div className="flex items-center justify-center py-20">
          <Loader2 className={`w-8 h-8 animate-spin ${accentTextClasses}`} />
          <span className="ml-3 text-[var(--text-secondary)]">Loading your lecture notes...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Lecture Notes" />
      <Breadcrumb />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {/* Header with Search and CTA */}
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">Lecture Notes</h1>
              <p className="text-[var(--text-secondary)] mt-1 text-sm sm:text-base">Your AI-generated study materials</p>
            </div>
            <Link
              href="/study-center/lecture-summarizer"
              className={`${primaryActionClasses} flex md:hidden items-center px-3 py-2 font-medium text-sm`}
              title="New Lecture"
            >
              <Plus className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 md:flex-none">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-4 h-4" />
              <input
                type="text"
                placeholder="Search notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 w-full md:w-64 border border-[var(--border)] rounded-lg bg-[var(--card)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
              />
            </div>
            <Link
              href="/study-center/lecture-summarizer"
              className={`${primaryActionClasses} hidden md:flex items-center px-4 py-2 font-medium`}
              title="Create new lecture notes"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Lecture
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6">
          <div className="bg-[var(--card)] rounded-xl p-3 sm:p-4 border border-[var(--border)] shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">Total Notes</p>
                <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-0.5 sm:mt-1">{totalNotes}</p>
              </div>
              <div className={`p-2 sm:p-3 ${accentSurfaceClasses} rounded-lg`}>
                <FileText className={`w-4 h-4 sm:w-5 sm:h-5 ${accentTextClasses}`} />
              </div>
            </div>
          </div>
          <div className="bg-[var(--card)] rounded-xl p-3 sm:p-4 border border-[var(--border)] shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">This Week</p>
                <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-0.5 sm:mt-1">{thisWeekNotes}</p>
              </div>
              <div className="p-2 sm:p-3 bg-green-100 rounded-lg">
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
              </div>
            </div>
          </div>
          <div className="bg-[var(--card)] rounded-xl p-3 sm:p-4 border border-[var(--border)] shadow-sm">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1 mr-2">
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">Most Active</p>
                <p className="text-sm sm:text-lg font-bold text-[var(--text-primary)] mt-0.5 sm:mt-1 truncate" title={mostActiveCourseName}>
                  {mostActiveCourseName.length > 12 ? mostActiveCourseName.slice(0, 12) + '...' : mostActiveCourseName}
                </p>
              </div>
              <div className="p-2 sm:p-3 bg-blue-100 rounded-lg flex-shrink-0">
                <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Course Filter Dropdown */}
        <div className="block md:hidden mb-4">
          <div className="relative" ref={mobileCourseDropdownRef}>
            <button
              type="button"
              onClick={() => setIsMobileCourseDropdownOpen(!isMobileCourseDropdownOpen)}
              className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-[var(--glide-blue)] focus:outline-none cursor-pointer transition-all hover:bg-[var(--muted)] hover:border-[var(--border)]"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <FolderOpen className={`w-5 h-5 ${accentTextClasses} flex-shrink-0`} />
                <div className="text-left flex-1 min-w-0">
                  {selectedCourse ? (
                    <>
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {selectedCourseStats?.courseName || 'Selected Course'}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {selectedCourseStats?.noteCount || 0} notes
                      </p>
                    </>
                  ) : selectedSemester ? (
                    <>
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">{selectedSemester}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {semesterGroups.groups.find(([t]) => t === selectedSemester)?.[1].reduce((sum, c) => sum + c.noteCount, 0) || 0} notes
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-[var(--text-primary)]">All Courses</p>
                      <p className="text-xs text-[var(--text-secondary)]">{courseStats.length} courses</p>
                    </>
                  )}
                </div>
              </div>
              <ChevronDown className={`w-5 h-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform ${isMobileCourseDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {isMobileCourseDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-80 overflow-y-auto">
                {/* All Courses Option */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCourse(null);
                    setSelectedSemester(null);
                    setIsMobileCourseDropdownOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 transition-all cursor-pointer rounded-t-xl ${
                    !selectedCourse && !selectedSemester
                      ? `${selectedCourseClasses} ${accentSurfaceHoverClasses}`
                      : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">All Courses</p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {courseStats.reduce((acc, c) => acc + c.noteCount, 0)} notes in {courseStats.length} courses
                      </p>
                    </div>
                    {!selectedCourse && !selectedSemester && (
                      <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ml-2 ${accentTextClasses}`} />
                    )}
                  </div>
                </button>

                {/* Course Options - Grouped by semester */}
                {semesterGroups.groups.map(([term, courses], groupIdx) => {
                  const isCurrent = term === semesterGroups.currentTerm;
                  const isCollapsed = collapsedSemesters.has(term);
                  const isSemesterSelected = selectedSemester === term && !selectedCourse;
                  return (
                    <div key={term}>
                      <button
                        type="button"
                        onClick={() => { toggleSemester(term); setIsMobileCourseDropdownOpen(false); }}
                        className={`w-full text-left px-4 py-2 flex items-center justify-between border-t border-[var(--border)] ${
                          isSemesterSelected
                            ? `${selectedCourseClasses}`
                            : 'bg-[var(--muted)]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <ChevronRight className={`w-3.5 h-3.5 text-[var(--text-secondary)] transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
                          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                            {isCurrent ? `${term} (Current)` : term}
                          </span>
                        </div>
                      </button>
                      {!isCollapsed && courses.map((course, index) => {
                        const isSelected = selectedCourse === course.courseId;
                        const isLast = groupIdx === semesterGroups.groups.length - 1 && index === courses.length - 1;
                        return (
                          <button
                            key={course.courseId}
                            type="button"
                            onClick={() => {
                              setSelectedCourse(course.courseId);
                              setSelectedSemester(null);
                              setIsMobileCourseDropdownOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 pl-7 transition-all cursor-pointer ${
                              isLast ? 'rounded-b-xl' : ''
                            } ${
                              isSelected
                                ? `${selectedCourseClasses} ${accentSurfaceHoverClasses}`
                                : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {course.courseName}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                  {course.noteCount} {course.noteCount === 1 ? 'note' : 'notes'}
                                </p>
                              </div>
                              {isSelected && (
                                <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ml-2 ${accentTextClasses}`} />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-6">
          {/* Sidebar - Course Filter (Desktop only) */}
          <div className="hidden md:block w-64 flex-shrink-0">
            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] shadow-sm overflow-hidden">
              <div className="p-4 border-b border-[var(--border)]">
                <h3 className="font-semibold text-[var(--text-primary)]">Courses</h3>
              </div>
              <div className="p-2">
                <button
                  onClick={() => { setSelectedCourse(null); setSelectedSemester(null); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                    !selectedCourse && !selectedSemester
                      ? selectedCourseClasses
                      : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <div className="flex items-center">
                    <FolderOpen className="w-4 h-4 mr-2" />
                    All Notes
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${!selectedCourse && !selectedSemester ? accentSurfaceClasses : 'bg-[var(--muted)]'}`}>
                    {totalNotes}
                  </span>
                </button>

                {/* Semester folders */}
                {semesterGroups.groups.map(([term, courses]) => {
                  const isCollapsed = collapsedSemesters.has(term);
                  const isCurrent = term === semesterGroups.currentTerm;
                  const semesterNoteCount = courses.reduce((sum, c) => sum + c.noteCount, 0);
                  const isSemesterSelected = selectedSemester === term && !selectedCourse;

                  return (
                    <div key={term} className="mt-1">
                      <button
                        onClick={() => toggleSemester(term)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide transition-colors ${
                          isSemesterSelected
                            ? selectedCourseClasses
                            : 'text-[var(--text-secondary)] hover:bg-[var(--muted)]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
                          <span className="truncate">{isCurrent ? `${term} (Current)` : term}</span>
                        </div>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full font-normal normal-case ${isSemesterSelected ? accentSurfaceClasses : 'bg-[var(--muted)]'}`}>
                          {semesterNoteCount}
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="ml-2">
                          {courses.map((course) => (
                            <button
                              key={course.courseId}
                              onClick={() => { setSelectedCourse(course.courseId); setSelectedSemester(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                                selectedCourse === course.courseId
                                  ? selectedCourseClasses
                                  : 'text-[var(--text-primary)] hover:bg-[var(--muted)]'
                              }`}
                            >
                              <div className="flex items-center min-w-0">
                                <Mic className="w-4 h-4 mr-2 flex-shrink-0" />
                                <span className="truncate">{course.courseName}</span>
                              </div>
                              <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ml-2 ${selectedCourse === course.courseId ? accentSurfaceClasses : 'bg-[var(--muted)]'}`}>
                                {course.noteCount}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main Content - Notes List */}
          <div className="flex-1 min-w-0">
            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] shadow-sm overflow-hidden">
              {/* Table Header - Desktop Only */}
              <div className="hidden md:grid grid-cols-12 gap-4 px-4 py-3 bg-[var(--muted)] border-b border-[var(--border)] text-sm font-medium text-[var(--text-secondary)]">
                <button
                  onClick={() => handleSort('title')}
                  className="col-span-5 flex items-center hover:text-[var(--text-primary)] transition-colors text-left"
                >
                  Title
                  {sortBy === 'title' && <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${sortOrder === 'asc' ? '-rotate-90' : 'rotate-90'}`} />}
                </button>
                <button
                  onClick={() => handleSort('course')}
                  className="col-span-3 flex items-center hover:text-[var(--text-primary)] transition-colors text-left"
                >
                  Course
                  {sortBy === 'course' && <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${sortOrder === 'asc' ? '-rotate-90' : 'rotate-90'}`} />}
                </button>
                <button
                  onClick={() => handleSort('date')}
                  className="col-span-2 flex items-center hover:text-[var(--text-primary)] transition-colors text-left"
                >
                  Date
                  {sortBy === 'date' && <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${sortOrder === 'asc' ? '-rotate-90' : 'rotate-90'}`} />}
                </button>
                <div className="col-span-2 text-right">Actions</div>
              </div>

              {/* Mobile Sort Options */}
              <div className="flex md:hidden items-center justify-between px-4 py-3 bg-[var(--muted)] border-b border-[var(--border)]">
                <span className="text-sm text-[var(--text-secondary)]">{filteredNotes.length} notes</span>
                <select
                  value={`${sortBy}-${sortOrder}`}
                  onChange={(e) => {
                    const [newSortBy, newSortOrder] = e.target.value.split('-') as ['date' | 'title' | 'course', 'asc' | 'desc'];
                    setSortBy(newSortBy);
                    setSortOrder(newSortOrder);
                  }}
                  className="text-sm bg-[var(--card)] border border-[var(--border)] rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-[var(--glide-blue)]"
                >
                  <option value="date-desc">Newest first</option>
                  <option value="date-asc">Oldest first</option>
                  <option value="title-asc">Title A-Z</option>
                  <option value="title-desc">Title Z-A</option>
                  <option value="course-asc">Course A-Z</option>
                </select>
              </div>

              {/* Empty State */}
              {filteredNotes.length === 0 ? (
                <div className="text-center py-16">
                  <Mic className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                    {totalNotes === 0 ? 'No lecture notes yet' : 'No notes found'}
                  </h3>
                  <p className="text-[var(--text-secondary)] mb-6">
                    {totalNotes === 0
                      ? 'Record or upload your first lecture to get started'
                      : 'Try adjusting your search or filter'}
                  </p>
                  {totalNotes === 0 && (
                    <Link
                      href="/study-center/lecture-summarizer"
                      className={`${primaryActionClasses} inline-flex items-center px-4 py-2`}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Take Lecture Notes
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Card Layout */}
                  <div className="block md:hidden divide-y divide-[var(--border)]">
                    {filteredNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-4 hover:bg-[var(--muted)] transition-colors cursor-pointer"
                        onClick={() => handleViewNote(note)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-[var(--text-primary)] line-clamp-2">{note.title}</h3>
                            {getNoteData(note).tldr && (
                              <p className="text-sm text-[var(--text-secondary)] mt-1 line-clamp-2">
                                {getNoteData(note).tldr}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--muted)] text-[var(--text-primary)]">
                                {note.courseName || 'Uncategorized'}
                              </span>
                              <span className="text-xs text-[var(--text-secondary)]">
                                {getRelativeDate(note.createdAt)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--border)]">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleViewNote(note); }}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            View
                          </button>
                          <button
                            onClick={(e) => handleShare(note, e)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
                          >
                            <Share2 className="w-4 h-4" />
                            Share
                          </button>
                          <button
                            onClick={(e) => handleDeleteNote(note.id, e)}
                            className="flex items-center justify-center p-2 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table Layout */}
                  <div className="hidden md:block divide-y divide-[var(--border)]">
                    {filteredNotes.map((note) => (
                      <div
                        key={note.id}
                        className="grid grid-cols-12 gap-4 px-4 py-3 hover:bg-[var(--muted)] transition-colors cursor-pointer items-center"
                        onClick={() => handleViewNote(note)}
                      >
                        <div className="col-span-5 min-w-0">
                          <p className="font-medium text-[var(--text-primary)] truncate">{note.title}</p>
                          {getNoteData(note).tldr && (
                            <p className="text-sm text-[var(--text-secondary)] truncate mt-0.5">
                              {getNoteData(note).tldr}
                            </p>
                          )}
                        </div>
                        <div className="col-span-3">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--muted)] text-[var(--text-primary)] truncate max-w-full">
                            {note.courseName || 'Uncategorized'}
                          </span>
                        </div>
                        <div className="col-span-2 text-sm text-[var(--text-secondary)]">
                          {getRelativeDate(note.createdAt)}
                        </div>
                        <div className="col-span-2 flex items-center justify-end gap-1">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleViewNote(note); }}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleShare(note, e)}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                            title="Share"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteNote(note.id, e)}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Detail View Modal */}
      {showDetailModal && selectedNote && (
        <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto">
          <div className="min-h-screen py-4 sm:py-8 px-2 sm:px-4">
            <div className="bg-[var(--card)] rounded-2xl w-full max-w-4xl mx-auto shadow-xl">
              {/* Header */}
              <div className="sticky top-0 bg-[var(--card)] border-b border-[var(--border)] rounded-t-2xl z-10">
                <div className="flex items-center justify-between p-3 sm:p-4">
                  <button
                    onClick={() => setShowDetailModal(false)}
                    className="flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5 sm:mr-2" />
                    <span className="hidden sm:inline">Back</span>
                  </button>
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      onClick={handlePrint}
                      className="flex items-center p-2 sm:px-3 sm:py-2 text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-lg transition-colors"
                      title="Print"
                    >
                      <Printer className="w-4 h-4 sm:mr-2" />
                      <span className="hidden sm:inline">Print</span>
                    </button>
                    <button
                      onClick={() => handleShare(selectedNote)}
                      className="flex items-center p-2 sm:px-3 sm:py-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      title="Share"
                    >
                      <Share2 className="w-4 h-4 sm:mr-2" />
                      <span className="hidden sm:inline">Share</span>
                    </button>
                    <button
                      onClick={() => handleDeleteNote(selectedNote.id)}
                      className="flex items-center p-2 sm:px-3 sm:py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 sm:mr-2" />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div ref={printRef} className="p-4 sm:p-6 space-y-4 sm:space-y-6">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">{selectedNote.title}</h1>
                  <p className="text-[var(--text-secondary)] mt-1 text-sm sm:text-base">
                    {selectedNote.courseName} • {formatDate(selectedNote.createdAt)}
                    {getNoteData(selectedNote).contentAnalysis?.subjectArea && (
                      <span className="ml-2 text-xs sm:text-sm bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded">
                        {getNoteData(selectedNote).contentAnalysis?.subjectArea}
                      </span>
                    )}
                  </p>
                </div>

                {/* Audio Playback */}
                {selectedNote.audioUrls && selectedNote.audioUrls.length > 0 && (
                  <AudioPlayer audioUrls={selectedNote.audioUrls} />
                )}

                {/* TL;DR */}
                {getNoteData(selectedNote).tldr && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 sm:p-6">
                    <h4 className="text-base sm:text-lg font-semibold text-amber-900 dark:text-amber-100 mb-2 sm:mb-3 flex items-center">
                      <Zap className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-amber-600 dark:text-amber-400" />
                      TL;DR
                    </h4>
                    <p className="text-amber-900 dark:text-amber-100/90 leading-relaxed text-base sm:text-lg">
                      {formatMarkdownText(getNoteData(selectedNote).tldr!)}
                    </p>
                  </div>
                )}

                {/* Quick Review */}
                {getNoteData(selectedNote).quickReview && getNoteData(selectedNote).quickReview!.length > 0 && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl p-4 sm:p-6">
                    <h4 className="text-base sm:text-lg font-semibold text-emerald-900 dark:text-emerald-100 mb-3 sm:mb-4 flex items-center">
                      <ListChecks className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-emerald-600 dark:text-emerald-400" />
                      Quick Review
                    </h4>
                    <ul className="space-y-2">
                      {getNoteData(selectedNote).quickReview!.map((item, index) => (
                        <li key={index} className="flex items-start">
                          <Check className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600 dark:text-emerald-400 mr-2 flex-shrink-0 mt-0.5" />
                          <span className="text-emerald-900 dark:text-emerald-100/90 text-sm sm:text-base">{formatMarkdownText(item)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Summary */}
                {getNoteData(selectedNote).summary && (
                  <div>
                    <h4 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4 flex items-center">
                      <BookOpen className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-blue-600 dark:text-blue-400" />
                      Summary
                    </h4>
                    <div className="whitespace-pre-wrap text-blue-900 dark:text-blue-100/90 leading-relaxed bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50 p-3 sm:p-4 rounded-lg text-sm sm:text-base">
                      {formatMarkdownText(getNoteData(selectedNote).summary!)}
                    </div>
                  </div>
                )}

                {/* Key Points */}
                {getNoteData(selectedNote).keyPoints && getNoteData(selectedNote).keyPoints!.length > 0 && (
                  <div>
                    <h4 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4 flex items-center">
                      <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-green-600 dark:text-green-400" />
                      Key Points
                    </h4>
                    <ul className="space-y-2 sm:space-y-3">
                      {getNoteData(selectedNote).keyPoints!.map((point, index) => (
                        <li key={index} className="flex items-start bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/50 p-2.5 sm:p-3 rounded-lg">
                          <div className="w-5 h-5 sm:w-6 sm:h-6 bg-green-600 dark:bg-green-500 text-white rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold mr-2 sm:mr-3 flex-shrink-0">
                            {index + 1}
                          </div>
                          <span className="text-green-900 dark:text-green-100/90 text-sm sm:text-base">{formatMarkdownText(point)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Definitions */}
                {getNoteData(selectedNote).definitions && getNoteData(selectedNote).definitions!.length > 0 && (
                  <div>
                    <h4 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4 flex items-center">
                      <BookOpen className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-purple-600 dark:text-purple-400" />
                      Vocabulary
                    </h4>
                    <div className="space-y-2 sm:space-y-3">
                      {getNoteData(selectedNote).definitions!.map((def, index) => (
                        <div key={index} className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 p-3 sm:p-4 rounded-lg border-l-4 border-l-purple-600 dark:border-l-purple-400">
                          <h5 className="font-semibold text-purple-900 dark:text-purple-100 mb-1 text-sm sm:text-base">{formatMarkdownText(def.term)}</h5>
                          <p className="text-purple-800 dark:text-purple-100/90 text-sm sm:text-base">{formatMarkdownText(def.definition)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Insights */}
                {getNoteData(selectedNote).insights && getNoteData(selectedNote).insights!.length > 0 && (
                  <div>
                    <h4 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4 flex items-center">
                      <Lightbulb className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-amber-500 dark:text-amber-400" />
                      Key Insights
                    </h4>
                    <div className="space-y-2 sm:space-y-3">
                      {getNoteData(selectedNote).insights!.map((item, index) => (
                        <div key={index} className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 p-3 sm:p-4 rounded-lg border-l-4 border-l-amber-500 dark:border-l-amber-400">
                          <p className="text-amber-900 dark:text-amber-100 font-medium mb-1 text-sm sm:text-base">{formatMarkdownText(item.insight)}</p>
                          <p className="text-amber-800 dark:text-amber-200/80 text-xs sm:text-sm">
                            <span className="font-medium text-amber-700 dark:text-amber-300">Why it matters:</span> {formatMarkdownText(item.significance)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Study Questions */}
                {getNoteData(selectedNote).studyQuestions && getNoteData(selectedNote).studyQuestions!.length > 0 && (
                  <div>
                    <h4 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-3 sm:mb-4 flex items-center">
                      <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-red-600 dark:text-red-400" />
                      Study Questions
                    </h4>
                    <div className="space-y-2">
                      {getNoteData(selectedNote).studyQuestions!.map((question, index) => (
                        <div key={index} className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 p-3 sm:p-4 rounded-lg border-l-4 border-l-red-500 dark:border-l-red-400">
                          <p className="text-red-900 dark:text-red-100 text-sm sm:text-base">{formatMarkdownText(question)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {!getNoteData(selectedNote).tldr &&
                 !getNoteData(selectedNote).summary &&
                 !getNoteData(selectedNote).keyPoints?.length && (
                  <div className="text-center py-12 text-[var(--text-secondary)]">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-[var(--text-tertiary)]" />
                    <p>No detailed notes available.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && selectedNote && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[var(--card)] rounded-2xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Share Lecture Notes</h2>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1.5 hover:bg-[var(--muted)] rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-[var(--text-secondary)]" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-[var(--muted)] rounded-xl p-3">
                <p className="font-medium text-[var(--text-primary)]">{selectedNote.title}</p>
                <p className="text-sm text-[var(--text-secondary)]">{selectedNote.courseName}</p>
              </div>
              <div className="space-y-3">
                <p className="text-sm font-medium text-[var(--text-primary)]">Share link</p>
                <div className="flex gap-2">
                  <div className="flex-1 bg-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] truncate">
                    {shareUrl}
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className={`${primaryActionClasses} px-3 py-2 flex items-center gap-1.5`}
                  >
                    {copied ? <><Check className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
