'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getSavedBibliographies } from '@/services/api';
import {
  BookOpen,
  FileText,
  Calendar,
  Search,
  Eye,
  Copy,
  Loader2,
  Plus,
  Link,
  Globe,
  Book
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Citation {
  id: string;
  metadata: {
    title: string;
    author: string;
    publishDate: string;
    publisher: string;
    url?: string;
    accessDate?: string;
    description?: string;
    city?: string;
    edition?: string;
  };
  citation: string;
  format: string;
  type: 'website' | 'book';
}

interface Bibliography {
  id: string;
  title: string;
  format: string;
  citations: Citation[];
  createdAt: string;
  updatedAt: string;
  savedAt: string;
}

export default function SavedBibliographiesPage() {
  const { user } = useTypedAuth();
  const router = useRouter();
  
  const [bibliographies, setBibliographies] = useState<Bibliography[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBibliography, setSelectedBibliography] = useState<Bibliography | null>(null);

  useEffect(() => {
    if (user) {
      loadBibliographies();
    }
  }, [user]);

  const loadBibliographies = async () => {
    try {
      setLoading(true);
      const response = await getSavedBibliographies();
      
      if ((response as any)?.success) {
        setBibliographies((response as any)?.bibliographies || []);
      }
    } catch (error) {
      console.error('Error loading bibliographies:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredBibliographies = bibliographies.filter(bib =>
    bib.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bib.format.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCopyBibliography = (bibliography: Bibliography) => {
    const bibliographyText = bibliography.citations
      .map(citation => citation.citation)
      .join('\n\n');
    
    navigator.clipboard.writeText(bibliographyText).then(() => {
      alert('Bibliography copied to clipboard!');
    }).catch(() => {
      alert('Failed to copy bibliography to clipboard.');
    });
  };

  const handleViewBibliography = (bibliography: Bibliography) => {
    setSelectedBibliography(bibliography);
  };

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  const getFormatLabel = (format: string) => {
    switch (format.toLowerCase()) {
      case 'mla': return 'MLA';
      case 'apa': return 'APA';
      case 'chicago': return 'Chicago';
      default: return format.toUpperCase();
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Saved Bibliographies" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">

          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-normal text-[var(--primary-color)] mb-2">
                Saved Bibliographies
              </h1>
              <p className="text-[var(--secondary-color)] text-lg">
                View and manage your saved citation bibliographies
              </p>
            </div>
            
            <button
              onClick={() => router.push('/study-center/citation-generator')}
              className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              New Bibliography
            </button>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative max-w-md">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-[var(--text-secondary)]" />
              </div>
              <input
                type="text"
                placeholder="Search bibliographies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent outline-none"
              />
            </div>
          </div>

          {/* Content */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--glide-blue)]" />
              <span className="ml-2 text-[var(--secondary-color)]">Loading bibliographies...</span>
            </div>
          ) : filteredBibliographies.length === 0 ? (
            <div className="text-center py-12">
              <BookOpen className="w-16 h-16 mx-auto text-[var(--text-tertiary)] mb-4" />
              <h3 className="text-xl font-medium text-[var(--primary-color)] mb-2">
                {searchTerm ? 'No bibliographies found' : 'No saved bibliographies'}
              </h3>
              <p className="text-[var(--secondary-color)] mb-6">
                {searchTerm 
                  ? 'Try adjusting your search terms'
                  : 'Create your first bibliography to get started'
                }
              </p>
              {!searchTerm && (
                <button
                  onClick={() => router.push('/study-center/citation-generator')}
                  className="flex items-center mx-auto px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Create Bibliography
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBibliographies.map((bibliography) => (
                <div
                  key={bibliography.id}
                  className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-6 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2 line-clamp-2">
                        {bibliography.title}
                      </h3>
                      <div className="flex items-center text-sm text-[var(--secondary-color)] mb-2">
                        <FileText className="w-4 h-4 mr-1" />
                        <span className="font-medium">{getFormatLabel(bibliography.format)}</span>
                        <span className="mx-2">•</span>
                        <span>{bibliography.citations.length} citations</span>
                      </div>
                      <div className="flex items-center text-sm text-[var(--secondary-color)]">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>Saved {formatDate(bibliography.savedAt || bibliography.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Preview of first few citations */}
                  <div className="mb-4">
                    <div className="text-sm text-[var(--secondary-color)] mb-2">Preview:</div>
                    <div className="space-y-2 max-h-24 overflow-hidden">
                      {bibliography.citations.slice(0, 2).map((citation, index) => (
                        <div key={index} className="text-xs text-[var(--primary-color)] line-clamp-2 leading-relaxed">
                          {citation.citation}
                        </div>
                      ))}
                      {bibliography.citations.length > 2 && (
                        <div className="text-xs text-[var(--secondary-color)] italic">
                          +{bibliography.citations.length - 2} more citations...
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleViewBibliography(bibliography)}
                      className="flex-1 flex items-center justify-center px-3 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors text-sm"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View
                    </button>
                    <button
                      onClick={() => handleCopyBibliography(bibliography)}
                      className="flex items-center justify-center px-3 py-2 bg-[var(--muted)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors text-sm"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bibliography Detail Modal */}
      <Dialog open={!!selectedBibliography} onOpenChange={() => setSelectedBibliography(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl font-medium text-[var(--primary-color)]">
                  {selectedBibliography?.title}
                </DialogTitle>
                <div className="flex items-center text-[var(--secondary-color)] mt-1">
                  <span className="font-medium">{selectedBibliography && getFormatLabel(selectedBibliography.format)} Format</span>
                  <span className="mx-2">•</span>
                  <span>{selectedBibliography?.citations.length} citations</span>
                  <span className="mx-2">•</span>
                  <span>Saved {selectedBibliography && formatDate(selectedBibliography.savedAt || selectedBibliography.createdAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => selectedBibliography && handleCopyBibliography(selectedBibliography)}
                  className="flex items-center px-3 py-2 bg-[var(--muted)] text-[var(--primary-color)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy All
                </button>
              </div>
            </div>
          </DialogHeader>

          <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
            <div className="space-y-6">
              {selectedBibliography?.citations.map((citation, index) => (
                <div key={citation.id} className="border border-[var(--border)] rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-sm font-medium text-[var(--glide-blue)]">
                      Citation {index + 1}
                    </span>
                    <button
                      onClick={() => navigator.clipboard.writeText(citation.citation)}
                      className="text-[var(--secondary-color)] hover:text-[var(--primary-color)]"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-[var(--primary-color)] leading-relaxed mb-3">
                    {citation.citation}
                  </div>

                  <div className="pt-3 border-t border-[var(--border)]">
                    <div className="flex items-center justify-between text-sm text-[var(--secondary-color)]">
                      <div className="flex items-center">
                        <span className="px-2 py-1 bg-[var(--muted)] rounded-full flex items-center text-xs">
                          {citation.type === 'book' ? (
                            <><Book className="w-3 h-3 mr-1" /> Book</>
                          ) : (
                            <><Globe className="w-3 h-3 mr-1" /> Website</>
                          )}
                        </span>
                      </div>
                      {citation.type === 'website' && citation.metadata.url && (
                        <div className="flex items-center">
                          <Link className="w-4 h-4 mr-1" />
                          <a
                            href={citation.metadata.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-[var(--glide-blue)] truncate"
                          >
                            {citation.metadata.url}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
