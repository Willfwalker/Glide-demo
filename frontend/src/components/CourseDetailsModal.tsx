'use client';

import React, { useEffect, useState } from 'react';
import { getCourseDetailSection } from '@/services/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Home, Users, Layers, FileText, FolderOpen, BookOpen, RefreshCw, File, Folder, ExternalLink, ChevronRight, ChevronLeft, Lock, MessageSquare, Award, ClipboardList, Bell, Copy, Check } from 'lucide-react';

interface Tab {
  id: string;
  label: string;
  type: string;
  html_url?: string;
  full_url?: string;
  hidden?: boolean;
  position?: number;
}

interface CourseDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: number;
  courseName?: string;
  defaultTab?: string;
}

interface User {
  id: number;
  name: string;
  avatar_url?: string;
  email?: string;
  bio?: string;
  enrollments?: Array<{ type: string; role?: string }>;
  login_id?: string;
  pronouns?: string;
}

// Parse bio text into structured blocks (paragraphs, tables, headings)
function parseBioBlocks(bio: string): Array<{ type: 'text' | 'table' | 'heading'; content: string; rows?: string[][] }> {
  const lines = bio.split('\n');
  const blocks: Array<{ type: 'text' | 'table' | 'heading'; content: string; rows?: string[][] }> = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // Detect heading-like lines: short, no tabs, followed by empty line or tab-content,
    // and ending with a colon or all-caps or underlined pattern
    const isHeadingLike = !line.includes('\t') &&
      trimmed.length < 80 &&
      (trimmed.endsWith(':') || /^[A-Z][A-Za-z\s&]+$/.test(trimmed)) &&
      trimmed.split(/\s{3,}/).length === 1;

    // Detect tab-separated lines (2+ tab-separated columns) or lines with 3+ consecutive spaces acting as column separators
    const hasTabs = line.includes('\t') && line.split('\t').filter(s => s.trim()).length >= 2;
    const hasMultiSpaceCols = !hasTabs && line.split(/\s{3,}/).filter(s => s.trim()).length >= 3;
    const isTabular = hasTabs || hasMultiSpaceCols;

    if (isTabular) {
      // Collect consecutive tabular lines
      const tableRows: string[][] = [];
      while (i < lines.length) {
        const tl = lines[i];
        const ttrimmed = tl.trim();
        if (!ttrimmed) { i++; continue; } // skip empty lines within table region

        const tHasTabs = tl.includes('\t') && tl.split('\t').filter(s => s.trim()).length >= 2;
        const tHasMultiSpace = !tHasTabs && tl.split(/\s{3,}/).filter(s => s.trim()).length >= 3;

        if (tHasTabs || tHasMultiSpace) {
          const cells = tHasTabs
            ? tl.split('\t').map(s => s.trim()).filter(s => s)
            : tl.split(/\s{3,}/).map(s => s.trim()).filter(s => s);
          tableRows.push(cells);
          i++;
        } else {
          break;
        }
      }
      if (tableRows.length > 0) {
        blocks.push({ type: 'table', content: '', rows: tableRows });
      }
    } else if (isHeadingLike) {
      blocks.push({ type: 'heading', content: trimmed.replace(/:$/, '') });
      i++;
    } else {
      // Collect consecutive plain text lines
      const textLines: string[] = [];
      while (i < lines.length) {
        const tl = lines[i];
        const ttrimmed = tl.trim();
        if (!ttrimmed) { textLines.push(''); i++; continue; }

        const tHasTabs = tl.includes('\t') && tl.split('\t').filter(s => s.trim()).length >= 2;
        const tHasMultiSpace = !tHasTabs && tl.split(/\s{3,}/).filter(s => s.trim()).length >= 3;
        const tIsHeading = !tl.includes('\t') &&
          ttrimmed.length < 80 &&
          (ttrimmed.endsWith(':') || /^[A-Z][A-Za-z\s&]+$/.test(ttrimmed)) &&
          ttrimmed.split(/\s{3,}/).length === 1;

        if (tHasTabs || tHasMultiSpace || tIsHeading) break;
        textLines.push(ttrimmed);
        i++;
      }
      // Trim trailing empty lines
      while (textLines.length > 0 && textLines[textLines.length - 1] === '') textLines.pop();
      if (textLines.length > 0) {
        blocks.push({ type: 'text', content: textLines.join('\n') });
      }
    }
  }

  return blocks;
}

// User Profile Inline View Component
function UserProfileView({ user, onBack }: { user: User; onBack: () => void }) {
  const [copied, setCopied] = React.useState(false);

  const copyEmail = async () => {
    if (user.email) {
      await navigator.clipboard.writeText(user.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="animate-fade-slide-up">
      {/* Back navigation */}
      <button
        onClick={onBack}
        className="group flex items-center gap-2 text-sm text-[var(--text-tertiary)] hover:text-[var(--glide-blue)] transition-all mb-8 cursor-pointer"
      >
        <div className="w-7 h-7 rounded-lg bg-[var(--muted)] group-hover:bg-[var(--glide-blue)]/10 flex items-center justify-center transition-all">
          <ChevronLeft className="w-4 h-4" />
        </div>
        <span className="font-medium">People</span>
      </button>

      {/* Profile header — horizontal layout */}
      <div
        className="flex items-start gap-6 mb-8 animate-fade-slide-up"
        style={{ animationDelay: '60ms' }}
      >
        {/* Avatar with decorative backdrop */}
        <div className="relative shrink-0">
          <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-br from-[var(--glide-blue)]/20 to-[var(--glide-blue)]/5 blur-sm" />
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.name}
              className="relative w-20 h-20 rounded-2xl object-cover ring-2 ring-[var(--border)] shadow-md"
            />
          ) : (
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--glide-blue)] to-[var(--glide-blue)]/60 flex items-center justify-center text-white text-2xl font-semibold ring-2 ring-[var(--border)] shadow-md">
              {user.name?.charAt(0)}
            </div>
          )}
        </div>

        {/* Name, pronouns, and email */}
        <div className="flex-1 min-w-0 pt-1">
          <h2 className="text-2xl font-bold text-[var(--text-primary)] leading-tight tracking-tight">
            {user.name}
          </h2>
          {user.pronouns && (
            <span className="text-sm text-[var(--text-tertiary)] mt-0.5 block">{user.pronouns}</span>
          )}
          {user.email && (
            <div className="flex items-center gap-2 mt-3">
              <a
                href={`mailto:${user.email}`}
                className="text-sm text-[var(--glide-blue)] hover:underline transition-colors truncate cursor-pointer"
              >
                {user.email}
              </a>
              <button
                onClick={copyEmail}
                className="w-6 h-6 shrink-0 rounded-md hover:bg-[var(--glide-blue)]/10 flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--glide-blue)] transition-all cursor-pointer"
                title="Copy email"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-submitted)]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bio section */}
      {user.bio && (
        <div
          className="animate-fade-slide-up"
          style={{ animationDelay: '120ms' }}
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <span className="text-[10px] font-semibold text-[var(--text-tertiary)] uppercase tracking-[0.15em]">About</span>
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>
          <div className="space-y-4">
            {parseBioBlocks(user.bio).map((block, idx) => {
              if (block.type === 'heading') {
                return (
                  <h3 key={idx} className="text-sm font-semibold text-[var(--text-primary)] pt-2">
                    {block.content}
                  </h3>
                );
              }
              if (block.type === 'table' && block.rows) {
                const maxCols = Math.max(...block.rows.map(r => r.length));
                return (
                  <div key={idx} className="overflow-x-auto rounded-lg border border-[var(--border)]">
                    <table className="w-full text-sm text-left">
                      <tbody>
                        {block.rows.map((row, ri) => (
                          <tr
                            key={ri}
                            className={ri === 0 && block.rows!.length > 1
                              ? 'bg-[var(--muted)]/60 font-medium text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                            }
                          >
                            {Array.from({ length: maxCols }, (_, ci) => (
                              <td
                                key={ci}
                                className="px-3 py-2 border-b border-[var(--border)] last:border-b-0"
                              >
                                {row[ci] || ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              return (
                <p key={idx} className="text-sm text-[var(--text-secondary)] leading-[1.8]">
                  {block.content}
                </p>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!user.email && !user.bio && (
        <div
          className="py-10 text-center animate-fade-slide-up"
          style={{ animationDelay: '120ms' }}
        >
          <div className="w-12 h-12 rounded-xl bg-[var(--muted)] flex items-center justify-center mx-auto mb-3">
            <Users className="w-5 h-5 text-[var(--text-tertiary)]" />
          </div>
          <p className="text-sm text-[var(--text-tertiary)]">
            No additional info available
          </p>
        </div>
      )}
    </div>
  );
}

// Utility to make all links in HTML open in new tabs
function processHtmlLinks(html: string | null | undefined): string {
  if (!html || typeof html !== 'string') return '';
  // Add target="_blank" and rel="noopener noreferrer" to all anchor tags
  return html.replace(/<a\s+/gi, '<a target="_blank" rel="noopener noreferrer" ');
}

// Section renderers - content comes from trusted Canvas LMS
// Canvas LMS sanitizes HTML content server-side before delivery
function HomeSection({ data }: { data: unknown }) {
  const page = data as { title?: string; body?: string } | null;
  if (!page) return <p className="text-[var(--text-secondary)]">No home page content.</p>;

  return (
    <div className="animate-fade-slide-up">
      {page.title && <h2 className="text-lg font-semibold mb-3 text-[var(--text-primary)]">{page.title}</h2>}
      {page.body && (
        <div
          className="prose prose-sm max-w-none dark:prose-invert
            [&_a]:text-[var(--glide-blue)] [&_a]:no-underline [&_a:hover]:underline [&_a]:cursor-pointer
            [&_p]:text-[var(--text-secondary)] [&_li]:text-[var(--text-secondary)]
            [&_strong]:text-[var(--text-primary)] [&_h1]:text-[var(--text-primary)]
            [&_h2]:text-[var(--text-primary)] [&_h3]:text-[var(--text-primary)]"
          dangerouslySetInnerHTML={{ __html: processHtmlLinks(page.body) }}
        />
      )}
    </div>
  );
}

function ModulesSection({ data }: { data: unknown }) {
  const modules = data as Array<{
    id: number;
    name: string;
    state?: string;
    items?: Array<{
      id: number;
      title: string;
      type: string;
      html_url?: string;
      content_details?: { due_at?: string; locked_for_user?: boolean };
    }>;
  }> | null;

  if (!modules?.length) return <p className="text-[var(--text-secondary)]">No modules available.</p>;

  return (
    <div className="space-y-3">
      {modules.map((module, index) => (
        <div
          key={module.id}
          className="border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--card)] animate-fade-slide-up"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <div className="px-4 py-3 bg-[var(--muted)] font-medium text-sm flex items-center justify-between border-b border-[var(--border)]">
            <span className="text-[var(--text-primary)]">{module.name}</span>
            {module.state === 'completed' && (
              <span className="text-xs bg-[var(--status-submitted)]/15 text-[var(--status-submitted)] px-2.5 py-1 rounded-full font-medium">
                Completed
              </span>
            )}
          </div>
          {module.items?.length ? (
            <div className="divide-y divide-[var(--border)]">
              {module.items.map((item) => (
                <a
                  key={item.id}
                  href={item.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--muted)]/50 transition-colors text-sm group cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-[var(--glide-blue)] transition-colors" />
                  <span className="text-[10px] uppercase tracking-wide text-[var(--text-tertiary)] w-16 font-medium">{item.type}</span>
                  <span className="flex-1 truncate text-[var(--text-primary)] group-hover:text-[var(--glide-blue)] transition-colors">{item.title}</span>
                  {item.content_details?.locked_for_user && <Lock className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />}
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              ))}
            </div>
          ) : (
            <p className="px-4 py-3 text-[var(--text-tertiary)] text-sm">No items</p>
          )}
        </div>
      ))}
    </div>
  );
}

function PagesSection({ data }: { data: unknown }) {
  const pages = data as Array<{ page_id?: number; url: string; title: string; html_url?: string }> | null;
  if (!pages?.length) return <p className="text-[var(--text-secondary)]">No pages available.</p>;

  return (
    <div className="space-y-2">
      {pages.map((page, index) => (
        <a
          key={page.page_id || page.url || index}
          href={page.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 p-3 border border-[var(--border)] rounded-xl bg-[var(--card)] hover:bg-[var(--muted)]/50 hover:border-[var(--glide-blue)]/30 transition-all text-sm group animate-fade-slide-up cursor-pointer"
          style={{ animationDelay: `${index * 30}ms` }}
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--glide-blue)]/10 flex items-center justify-center">
            <FileText className="w-4 h-4 text-[var(--glide-blue)]" />
          </div>
          <span className="flex-1 truncate text-[var(--text-primary)] group-hover:text-[var(--glide-blue)] transition-colors">{page.title}</span>
          <ExternalLink className="w-4 h-4 text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100 transition-opacity" />
        </a>
      ))}
    </div>
  );
}

function FilesSection({ data }: { data: unknown }) {
  const filesData = data as {
    files?: Array<{ id: number; display_name: string; url?: string; size?: number }>;
    folders?: Array<{ id: number; name: string; files_count?: number }>;
  } | null;

  if (!filesData) return <p className="text-[var(--text-secondary)]">No files available.</p>;
  const { files, folders } = filesData;

  return (
    <div className="space-y-4">
      {folders?.length ? (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">Folders</h3>
          {folders.map((folder, index) => (
            <div
              key={folder.id}
              className="flex items-center gap-3 p-3 border border-[var(--border)] rounded-xl bg-[var(--card)] text-sm animate-fade-slide-up"
              style={{ animationDelay: `${index * 30}ms` }}
            >
              <div className="w-8 h-8 rounded-lg bg-[var(--glide-blue)]/10 flex items-center justify-center">
                <Folder className="w-4 h-4 text-[var(--glide-blue)]" />
              </div>
              <span className="flex-1 text-[var(--text-primary)]">{folder.name}</span>
              {folder.files_count !== undefined && (
                <span className="text-xs text-[var(--text-tertiary)] bg-[var(--muted)] px-2 py-1 rounded-full">{folder.files_count} files</span>
              )}
            </div>
          ))}
        </div>
      ) : null}
      {files?.length ? (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">Files</h3>
          {files.map((file, index) => (
            <a
              key={file.id}
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 border border-[var(--border)] rounded-xl bg-[var(--card)] hover:bg-[var(--muted)]/50 hover:border-[var(--glide-blue)]/30 transition-all text-sm group animate-fade-slide-up cursor-pointer"
              style={{ animationDelay: `${(folders?.length || 0) * 30 + index * 30}ms` }}
            >
              <div className="w-8 h-8 rounded-lg bg-[var(--muted)] flex items-center justify-center">
                <File className="w-4 h-4 text-[var(--text-secondary)]" />
              </div>
              <span className="flex-1 truncate text-[var(--text-primary)] group-hover:text-[var(--glide-blue)] transition-colors">{file.display_name}</span>
              <ExternalLink className="w-4 h-4 text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          ))}
        </div>
      ) : null}
      {!files?.length && !folders?.length && <p className="text-[var(--text-secondary)]">No files or folders.</p>}
    </div>
  );
}

// Syllabus content comes from trusted Canvas LMS which sanitizes HTML server-side
function SyllabusSection({ data }: { data: unknown }) {
  const syllabus = data as string | null;
  if (!syllabus) return <p className="text-[var(--text-secondary)]">No syllabus available.</p>;

  return (
    <div
      className="prose prose-sm max-w-none dark:prose-invert animate-fade-slide-up
        [&_a]:text-[var(--glide-blue)] [&_a]:no-underline [&_a:hover]:underline [&_a]:cursor-pointer
        [&_p]:text-[var(--text-secondary)] [&_li]:text-[var(--text-secondary)]
        [&_strong]:text-[var(--text-primary)] [&_h1]:text-[var(--text-primary)]
        [&_h2]:text-[var(--text-primary)] [&_h3]:text-[var(--text-primary)]
        [&_table]:border-[var(--border)] [&_th]:bg-[var(--muted)] [&_th]:text-[var(--text-primary)]
        [&_td]:border-[var(--border)] [&_th]:border-[var(--border)]"
      dangerouslySetInnerHTML={{ __html: processHtmlLinks(syllabus) }}
    />
  );
}

function PeopleSection({ data, onUserClick }: { data: unknown; onUserClick?: (user: User) => void }) {
  // Ensure data is an array
  const users = Array.isArray(data) ? data as User[] : null;

  if (!users?.length) return <p className="text-[var(--text-secondary)]">No people available.</p>;

  const teachers = users.filter(u => u.enrollments?.some(e => e.type === 'TeacherEnrollment'));
  const students = users.filter(u => u.enrollments?.some(e => e.type === 'StudentEnrollment'));

  const renderList = (list: User[] | null, title: string) => {
    if (!list?.length) return null;
    return (
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">{title} ({list.length})</h3>
        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
          {list.map((user, index) => (
            <button
              key={user.id}
              onClick={() => onUserClick?.(user)}
              className="flex items-center gap-3 p-3 border border-[var(--border)] rounded-xl bg-[var(--card)] animate-fade-slide-up hover:bg-[var(--muted)]/50 hover:border-[var(--glide-blue)]/30 transition-all text-left cursor-pointer"
              style={{ animationDelay: `${Math.min(index, 10) * 20}ms` }}
            >
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover ring-2 ring-[var(--border)]" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[var(--glide-blue)] flex items-center justify-center text-white text-sm font-medium">
                  {user.name?.charAt(0)}
                </div>
              )}
              <span className="text-sm truncate text-[var(--text-primary)]">{user.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {renderList(teachers, 'Instructors')}
      {renderList(students, 'Students')}
    </div>
  );
}

const TAB_ICONS: Record<string, React.ReactNode> = {
  home: <Home className="w-4 h-4" />,
  modules: <Layers className="w-4 h-4" />,
  pages: <FileText className="w-4 h-4" />,
  files: <FolderOpen className="w-4 h-4" />,
  syllabus: <BookOpen className="w-4 h-4" />,
  people: <Users className="w-4 h-4" />,
  assignments: <ClipboardList className="w-4 h-4" />,
  quizzes: <ClipboardList className="w-4 h-4" />,
  grades: <Award className="w-4 h-4" />,
  discussions: <MessageSquare className="w-4 h-4" />,
  announcements: <Bell className="w-4 h-4" />,
  collaborations: <Users className="w-4 h-4" />,
};

function getTabDisplayName(tab: Tab): string {
  // External tool tabs — use Canvas-provided label (set by admins, usually English)
  if (tab.id.startsWith('context_external_tool')) {
    return tab.label;
  }
  // Standard tabs — derive English name from ID
  // "collaborations" → "Collaborations", "external_urls" → "External Urls"
  return tab.id
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

const TAB_TO_SECTION: Record<string, string> = {
  home: 'home',
  modules: 'modules',
  pages: 'pages',
  files: 'files',
  syllabus: 'syllabus',
  people: 'people',
};

export function CourseDetailsModal({ isOpen, onClose, courseId, courseName, defaultTab }: CourseDetailsModalProps) {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [tabsLoading, setTabsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [sectionData, setSectionData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const fetchTabs = async () => {
      setTabsLoading(true);
      try {
        const response = await getCourseDetailSection(courseId, 'settings');
        const allTabs = (response?.data?.tabs || []) as Tab[];
        // Exclude tabs already in primary slider
        const excludedTabs = ['assignments', 'announcements', 'files', 'discussions', 'grades'];
        const visibleTabs = allTabs
          .filter((tab: Tab) => !tab.hidden && !excludedTabs.includes(tab.id))
          .sort((a: Tab, b: Tab) => (a.position || 0) - (b.position || 0));
        setTabs(visibleTabs);
        if (visibleTabs.length > 0) {
          if (defaultTab && visibleTabs.some((t) => t.id === defaultTab)) {
            setActiveTab(defaultTab);
          } else {
            setActiveTab(visibleTabs[0].id);
          }
        }
      } catch (err) {
        console.error('Error fetching tabs:', err);
      } finally {
        setTabsLoading(false);
      }
    };

    fetchTabs();
  }, [isOpen, courseId, defaultTab]);

  useEffect(() => {
    if (!isOpen || !activeTab) return;

    // Only fetch data for tabs that have a supported backend section
    const sectionType = TAB_TO_SECTION[activeTab];
    if (!sectionType) {
      // No backend section for this tab, clear data and show redirect
      setSectionData(null);
      setLoading(false);
      return;
    }

    const fetchSection = async () => {
      setLoading(true);
      try {
        const response = await getCourseDetailSection(courseId, sectionType);
        setSectionData(response?.data || null);
      } catch (err) {
        console.error(`Error fetching ${activeTab}:`, err);
        setSectionData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSection();
  }, [isOpen, courseId, activeTab]);

  useEffect(() => {
    if (!isOpen) {
      setTabs([]);
      setActiveTab(null);
      setSectionData(null);
      setTabsLoading(true);
      setSelectedUser(null);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 py-5 border-b border-[var(--border)] bg-[var(--card)]">
          <DialogTitle className="text-xl font-semibold text-[var(--text-primary)]">
            {courseName || 'Course Details'}
          </DialogTitle>
        </DialogHeader>

        {/* Tab Navigation */}
        <div className="flex shrink-0 flex-wrap gap-1.5 px-6 py-3 border-b border-[var(--border)] bg-[var(--muted)]/30">
          {tabsLoading ? (
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 w-24 bg-[var(--muted)] rounded-lg shimmer" />
              ))}
            </div>
          ) : (
            tabs.map((tab, index) => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setSelectedUser(null); }}
                className={`flex shrink-0 items-center gap-2 px-4 py-2 rounded-lg text-sm whitespace-nowrap transition-all font-medium cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--glide-blue)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:text-[var(--text-primary)]'
                }`}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                {TAB_ICONS[tab.id] || <FileText className="w-4 h-4" />}
                {getTabDisplayName(tab)}
              </button>
            ))
          )}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-[var(--background)]">
          {selectedUser ? (
            <UserProfileView
              user={selectedUser}
              onBack={() => setSelectedUser(null)}
            />
          ) : loading ? (
            <div className="flex items-center justify-center gap-3 py-12 text-[var(--text-secondary)]">
              <RefreshCw className="w-5 h-5 animate-spin text-[var(--glide-blue)]" />
              <span>Loading...</span>
            </div>
          ) : (
            (() => {
              const activeTabData = tabs.find(t => t.id === activeTab);
              const tabUrl = activeTabData?.full_url || activeTabData?.html_url;

              // Helper to check if data has content
              const hasContent = (data: unknown): boolean => {
                if (!data) return false;
                if (typeof data === 'string') return data.trim().length > 0;
                if (Array.isArray(data)) return data.length > 0;
                if (typeof data === 'object') {
                  const obj = data as Record<string, unknown>;
                  // For files section
                  if ('files' in obj || 'folders' in obj) {
                    return (Array.isArray(obj.files) && obj.files.length > 0) ||
                           (Array.isArray(obj.folders) && obj.folders.length > 0);
                  }
                  // For home page
                  if ('body' in obj) return !!(obj.body as string)?.trim();
                  return Object.keys(obj).length > 0;
                }
                return false;
              };

              // Render redirect fallback
              const renderRedirect = () => (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--muted)] flex items-center justify-center mx-auto mb-4">
                    <ExternalLink className="w-7 h-7 text-[var(--text-tertiary)]" />
                  </div>
                  <p className="text-[var(--text-secondary)] mb-6">This section is available on Canvas.</p>
                  {tabUrl && (
                    <a
                      href={tabUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--glide-blue)] text-white rounded-xl hover:opacity-90 transition-opacity text-sm font-medium shadow-sm cursor-pointer"
                    >
                      Open in Canvas
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              );

              // Check if we have a specific renderer for this tab with content
              if (activeTab === 'home' && hasContent(sectionData)) return <HomeSection data={sectionData} />;
              if (activeTab === 'modules' && Array.isArray(sectionData) && sectionData.length > 0) return <ModulesSection data={sectionData} />;
              if (activeTab === 'pages' && Array.isArray(sectionData) && sectionData.length > 0) return <PagesSection data={sectionData} />;
              if (activeTab === 'files' && hasContent(sectionData)) return <FilesSection data={sectionData} />;
              if (activeTab === 'syllabus' && hasContent(sectionData)) return <SyllabusSection data={sectionData} />;
              if (activeTab === 'people' && Array.isArray(sectionData) && sectionData.length > 0) return <PeopleSection data={sectionData} onUserClick={(user) => setSelectedUser(user)} />;

              // For other tabs or empty sections, try to render HTML content if available
              if (sectionData && typeof sectionData === 'string' && sectionData.trim()) {
                return (
                  <div
                    className="prose prose-sm max-w-none dark:prose-invert animate-fade-slide-up
                      [&_a]:text-[var(--glide-blue)] [&_a]:no-underline [&_a:hover]:underline [&_a]:cursor-pointer
                      [&_p]:text-[var(--text-secondary)] [&_li]:text-[var(--text-secondary)]
                      [&_strong]:text-[var(--text-primary)] [&_h1]:text-[var(--text-primary)]
                      [&_h2]:text-[var(--text-primary)] [&_h3]:text-[var(--text-primary)]"
                    dangerouslySetInnerHTML={{ __html: processHtmlLinks(sectionData) }}
                  />
                );
              }

              // Fallback: show redirect to Canvas
              return renderRedirect();
            })()
          )}
        </div>
      </DialogContent>

    </Dialog>
  );
}
