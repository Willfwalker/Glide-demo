'use client';

import React, { useState } from 'react';
import { FileText, ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  content?: string;
  type: string;
  courseId?: string;
  courseName?: string;
}

interface DocumentViewerProps {
  documents: Document[];
  title?: string;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export function DocumentViewer({ 
  documents, 
  title = "Selected Documents",
  collapsible = true,
  defaultExpanded = true 
}: DocumentViewerProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set());

  const toggleDocument = (docId: string) => {
    const newExpanded = new Set(expandedDocs);
    if (newExpanded.has(docId)) {
      newExpanded.delete(docId);
    } else {
      newExpanded.add(docId);
    }
    setExpandedDocs(newExpanded);
  };

  const toggleAllDocuments = () => {
    if (expandedDocs.size === documents.length) {
      // All expanded, collapse all
      setExpandedDocs(new Set());
    } else {
      // Some or none expanded, expand all
      setExpandedDocs(new Set(documents.map(doc => doc.id)));
    }
  };

  const truncateContent = (content: string | undefined, maxLength: number = 200) => {
    if (!content) return 'No content available';
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  if (documents.length === 0) {
    return (
      <div className="bg-[var(--muted)] rounded-lg p-6 text-center">
        <FileText className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3" />
        <p className="text-[var(--text-secondary)]">No documents selected</p>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Select some notes to start chatting about them
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] overflow-hidden">
      {/* Header */}
      <div className="border-b border-[var(--border)]">
        <div className="flex items-center justify-between p-4">
          <button
            onClick={() => collapsible && setIsExpanded(!isExpanded)}
            disabled={!collapsible}
            className={`flex items-center gap-2 flex-1 min-w-0 ${
              collapsible ? 'cursor-pointer hover:bg-[var(--muted)] -m-4 p-4 rounded-t-lg transition-colors' : ''
            }`}
          >
            {collapsible && (
              <div className="flex-shrink-0">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                )}
              </div>
            )}
            <h3 className="font-medium text-[var(--text-primary)]">{title}</h3>
            <span className="text-sm text-[var(--text-secondary)]">({documents.length})</span>
          </button>

          {isExpanded && documents.length > 1 && (
            <button
              onClick={toggleAllDocuments}
              className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors ml-2 flex-shrink-0"
              title={expandedDocs.size === documents.length ? "Collapse all" : "Expand all"}
            >
              {expandedDocs.size === documents.length ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  Collapse all
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  Expand all
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="max-h-96 overflow-y-auto">
          {documents.map((doc, index) => {
            const isDocExpanded = expandedDocs.has(doc.id);
            
            return (
              <div key={doc.id} className={`${index > 0 ? 'border-t border-gray-100' : ''}`}>
                {/* Document header */}
                <div className="p-4">
                  <button
                    onClick={() => toggleDocument(doc.id)}
                    className="w-full flex items-start gap-3 text-left hover:bg-[var(--muted)] -m-2 p-2 rounded transition-colors"
                  >
                    <div className="flex-shrink-0 mt-1">
                      {isDocExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                      )}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="w-4 h-4 text-[var(--text-secondary)] flex-shrink-0" />
                        <h4 className="font-medium text-[var(--text-primary)] truncate">{doc.name}</h4>
                      </div>
                      
                      {doc.courseName && (
                        <p className="text-xs text-[var(--text-secondary)] mb-2">{doc.courseName}</p>
                      )}
                      
                      {!isDocExpanded && (
                        <p className="text-sm text-[var(--text-secondary)] line-clamp-2">
                          {truncateContent(doc.content)}
                        </p>
                      )}
                    </div>
                  </button>
                  
                  {/* Expanded content */}
                  {isDocExpanded && (
                    <div className="mt-3 pl-7">
                      <div className="bg-[var(--muted)] rounded-lg p-3">
                        <div className="text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
                          {doc.content || 'No content available'}
                        </div>
                      </div>

                      {/* Document metadata */}
                      <div className="mt-2 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                        <span>Type: {doc.type}</span>
                        <span>Length: {doc.content?.length || 0} characters</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
