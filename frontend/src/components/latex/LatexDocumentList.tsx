import React, { useState, useMemo } from 'react';
import { LatexDocument } from '../../types/latex';
import { FileText, Plus, Search, Trash2, Copy } from 'lucide-react';

// Simple time formatting utility
const formatDistanceToNow = (date: Date): string => {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks}w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  const years = Math.floor(days / 365);
  return `${years}y`;
};

interface LatexDocumentListProps {
  documents: LatexDocument[];
  selectedDocId: string | null;
  onSelectDocument: (docId: string) => void;
  onCreateDocument: () => void;
  onDeleteDocument: (docId: string) => void;
  onDuplicateDocument: (docId: string) => void;
}

export function LatexDocumentList({
  documents,
  selectedDocId,
  onSelectDocument,
  onCreateDocument,
  onDeleteDocument,
  onDuplicateDocument,
}: LatexDocumentListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  // Group documents by course
  const groupedDocuments = useMemo(() => {
    const filtered = documents.filter((doc) =>
      doc.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const groups: Record<string, LatexDocument[]> = {};

    filtered.forEach((doc) => {
      const courseKey = doc.courseName || 'Uncategorized';
      if (!groups[courseKey]) {
        groups[courseKey] = [];
      }
      groups[courseKey].push(doc);
    });

    return groups;
  }, [documents, searchTerm]);

  const handleDeleteClick = (docId: string, title: string) => {
    if (window.confirm(`Delete "${title}"? This cannot be undone.`)) {
      onDeleteDocument(docId);
      setActiveMenu(null);
    }
  };

  const formatLastEdited = (date: any) => {
    if (!date) return 'Never';
    const timestamp = date.toDate ? date.toDate() : new Date(date);
    return formatDistanceToNow(timestamp);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--background)]">
      {/* Header */}
      <div className="px-3 py-3 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wide">
            Documents
          </h2>
          <button
            onClick={onCreateDocument}
            className="p-1.5 hover:bg-[var(--muted)] rounded-md transition-colors"
            title="New Document"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-tertiary)]" />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1.5 text-[13px] bg-[var(--muted)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] rounded-md border-0 focus:outline-none focus:ring-1 focus:ring-[var(--border)]"
          />
        </div>
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto px-2 py-1.5">
        {Object.keys(groupedDocuments).length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <FileText className="w-8 h-8 mb-2 text-[var(--text-tertiary)] opacity-40" />
            <p className="text-[13px] text-[var(--text-tertiary)] mb-3">
              {searchTerm ? 'No documents found' : 'No documents yet'}
            </p>
            {!searchTerm && (
              <button
                onClick={onCreateDocument}
                className="text-[13px] text-[var(--glide-blue)] hover:underline"
              >
                Create your first document
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedDocuments).map(([courseName, docs]) => (
              <div key={courseName}>
                {/* Course Header */}
                <div className="px-2 pb-1.5">
                  <h3 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider">
                    {courseName}
                  </h3>
                </div>

                {/* Documents */}
                <div className="space-y-0.5">
                  {docs.map((doc) => (
                    <div
                      key={doc.id}
                      className={`group relative flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                        selectedDocId === doc.id
                          ? 'bg-[var(--muted)] text-[var(--text-primary)]'
                          : 'hover:bg-[var(--muted)] text-[var(--text-secondary)]'
                      }`}
                      onClick={() => onSelectDocument(doc.id)}
                    >
                      <FileText className="w-3.5 h-3.5 flex-shrink-0" />

                      <div className="flex-1 min-w-0 mr-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="text-[13px] font-normal truncate">
                            {doc.title}
                          </h4>
                          <span className="text-[11px] text-[var(--text-tertiary)] flex-shrink-0">
                            {formatLastEdited(doc.lastEditedAt)}
                          </span>
                        </div>
                      </div>

                      {/* Menu Button */}
                      <div className="relative opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenu(activeMenu === doc.id ? null : doc.id);
                          }}
                          className="p-0.5 hover:bg-[var(--background)] rounded transition-colors"
                        >
                          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16">
                            <circle cx="8" cy="3" r="1.5" />
                            <circle cx="8" cy="8" r="1.5" />
                            <circle cx="8" cy="13" r="1.5" />
                          </svg>
                        </button>

                        {/* Dropdown Menu */}
                        {activeMenu === doc.id && (
                          <div className="absolute right-0 mt-1 w-36 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-xl z-10 py-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateDocument(doc.id);
                                setActiveMenu(null);
                              }}
                              className="flex items-center gap-2 w-full px-3 py-1.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--muted)] transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Duplicate
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClick(doc.id, doc.title);
                              }}
                              className="flex items-center gap-2 w-full px-3 py-1.5 text-[13px] text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Close menu when clicking outside */}
      {activeMenu && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setActiveMenu(null)}
        />
      )}
    </div>
  );
}
