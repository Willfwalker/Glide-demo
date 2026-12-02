'use client';

import React, { useState } from 'react';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { extractMetadata, generateCitation, saveBibliography, getSavedBibliographies } from '@/services/api';
import {
  BookOpen,
  Link,
  Copy,
  Save,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Loader2,
  FileText,
  Globe,
  Book,
  History,
  CheckCircle2,
  AlertCircle,
  ExternalLink
} from 'lucide-react';

interface CitationMetadata {
  title: string;
  author: string;
  publishDate: string;
  publisher: string;
  url?: string;
  accessDate?: string;
  description?: string;
  city?: string;
  edition?: string;
}

interface Citation {
  id: string;
  metadata: CitationMetadata;
  citation: string;
  format: string;
  type: 'website' | 'book';
}

interface Bibliography {
  id?: string;
  title: string;
  format: string;
  citations: Citation[];
  createdAt?: string;
  updatedAt?: string;
}

const getHostname = (url: string) => {
  try { return new URL(url).hostname; } catch { return url; }
};

export default function CitationGeneratorPage() {
  const [currentUrl, setCurrentUrl] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('mla');
  const [citationType, setCitationType] = useState<'website' | 'book'>('website');
  const [bibliography, setBibliography] = useState<Bibliography>({
    title: 'New Bibliography',
    format: 'mla',
    citations: []
  });
  const [editingMetadata, setEditingMetadata] = useState<CitationMetadata | null>(null);
  const [editingCitationType, setEditingCitationType] = useState<'website' | 'book'>('website');
  const [editingCitationId, setEditingCitationId] = useState<string | null>(null);
  const [editingBibTitle, setEditingBibTitle] = useState(false);
  const [tempBibTitle, setTempBibTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [showBookForm, setShowBookForm] = useState(false);
  const [showPastCitations, setShowPastCitations] = useState(false);
  const [pastBibliographies, setPastBibliographies] = useState<Bibliography[]>([]);
  const [loadingPast, setLoadingPast] = useState(false);
  const [bookMetadata, setBookMetadata] = useState<CitationMetadata>({
    title: '',
    author: '',
    publishDate: '',
    publisher: '',
    city: '',
    edition: ''
  });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error'; id: number } | null>(null);
  const [copied, setCopied] = useState(false);

  const citationFormats = [
    { value: 'mla', label: 'MLA', description: 'Modern Language Association' },
    { value: 'apa', label: 'APA', description: 'American Psychological Association' },
    { value: 'chicago', label: 'Chicago', description: 'Chicago Manual of Style' }
  ];

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ message, type, id });
    setTimeout(() => setToast(prev => prev?.id === id ? null : prev), 3000);
  };

  const handleExtractMetadata = async () => {
    if (!currentUrl.trim()) return;

    try {
      setExtracting(true);
      const response = await extractMetadata(currentUrl.trim()) as any;

      if (response.success) {
        const citationResponse = await generateCitation(response.metadata, selectedFormat, 'website') as any;

        if (citationResponse.success) {
          const newCitation: Citation = {
            id: Date.now().toString(),
            metadata: response.metadata,
            citation: citationResponse.citation,
            format: selectedFormat,
            type: 'website'
          };

          setBibliography(prev => ({
            ...prev,
            format: selectedFormat,
            citations: [...prev.citations, newCitation]
          }));

          setCurrentUrl('');
          showToast('Citation added successfully');
        }
      }
    } catch (error) {
      console.error('Error extracting metadata:', error);
      showToast('Failed to extract metadata. Check the URL and try again.', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleAddBook = async () => {
    if (!bookMetadata.title.trim() || !bookMetadata.author.trim()) {
      showToast('Please fill in the title and author fields', 'error');
      return;
    }

    try {
      setLoading(true);
      const citationResponse = await generateCitation(bookMetadata, selectedFormat, 'book') as any;

      if (citationResponse.success) {
        const newCitation: Citation = {
          id: Date.now().toString(),
          metadata: bookMetadata,
          citation: citationResponse.citation,
          format: selectedFormat,
          type: 'book'
        };

        setBibliography(prev => ({
          ...prev,
          format: selectedFormat,
          citations: [...prev.citations, newCitation]
        }));

        setBookMetadata({
          title: '',
          author: '',
          publishDate: '',
          publisher: '',
          city: '',
          edition: ''
        });
        setShowBookForm(false);
        showToast('Book citation added');
      }
    } catch (error) {
      console.error('Error adding book citation:', error);
      showToast('Failed to add book citation', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEditMetadata = (citation: Citation) => {
    setEditingMetadata({ ...citation.metadata });
    setEditingCitationType(citation.type);
    setEditingCitationId(citation.id);
  };

  const handleSaveMetadata = async (citationId: string) => {
    if (!editingMetadata) return;

    try {
      setLoading(true);
      const response = await generateCitation(editingMetadata, selectedFormat, editingCitationType) as any;

      if (response.success) {
        setBibliography(prev => ({
          ...prev,
          citations: prev.citations.map(citation =>
            citation.id === citationId
              ? {
                  ...citation,
                  metadata: editingMetadata,
                  citation: response.citation,
                  format: selectedFormat,
                  type: editingCitationType
                }
              : citation
          )
        }));

        setEditingMetadata(null);
        setEditingCitationId(null);
        showToast('Citation updated');
      }
    } catch (error) {
      console.error('Error updating citation:', error);
      showToast('Failed to update citation', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCitation = (citationId: string) => {
    setBibliography(prev => ({
      ...prev,
      citations: prev.citations.filter(citation => citation.id !== citationId)
    }));
    showToast('Citation removed');
  };

  const handleFormatChange = async (newFormat: string) => {
    if (bibliography.citations.length === 0) {
      setSelectedFormat(newFormat);
      setBibliography(prev => ({ ...prev, format: newFormat }));
      return;
    }

    try {
      setLoading(true);

      const updatedCitations = await Promise.all(
        bibliography.citations.map(async (citation) => {
          const response = await generateCitation(citation.metadata, newFormat, citation.type) as any;
          return {
            ...citation,
            citation: response.citation,
            format: newFormat
          };
        })
      );

      setSelectedFormat(newFormat);
      setBibliography(prev => ({
        ...prev,
        format: newFormat,
        citations: updatedCitations
      }));
      showToast(`Switched to ${newFormat.toUpperCase()} format`);
    } catch (error) {
      console.error('Error changing format:', error);
      showToast('Failed to change citation format', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyBibliography = () => {
    const bibliographyText = bibliography.citations
      .map(citation => citation.citation)
      .join('\n\n');

    navigator.clipboard.writeText(bibliographyText).then(() => {
      setCopied(true);
      showToast('Bibliography copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      showToast('Failed to copy to clipboard', 'error');
    });
  };

  const handleSaveBibliography = async () => {
    if (bibliography.citations.length === 0) {
      showToast('Add at least one citation before saving', 'error');
      return;
    }

    try {
      setLoading(true);

      const bibliographyToSave = {
        ...bibliography,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const response = await saveBibliography(bibliographyToSave) as any;

      if (response.success) {
        showToast('Bibliography saved');
        setBibliography({
          title: 'New Bibliography',
          format: selectedFormat,
          citations: []
        });
      }
    } catch (error) {
      console.error('Error saving bibliography:', error);
      showToast('Failed to save bibliography', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEditBibTitle = () => {
    setTempBibTitle(bibliography.title);
    setEditingBibTitle(true);
  };

  const handleSaveBibTitle = () => {
    setBibliography(prev => ({ ...prev, title: tempBibTitle }));
    setEditingBibTitle(false);
  };

  const handleCancelBibTitle = () => {
    setTempBibTitle('');
    setEditingBibTitle(false);
  };

  const handleViewPastCitations = async () => {
    try {
      setLoadingPast(true);
      setShowPastCitations(true);

      const response = await getSavedBibliographies() as any;
      if (response.success) {
        setPastBibliographies(response.bibliographies || []);
      }
    } catch (error) {
      console.error('Error loading past bibliographies:', error);
      showToast('Failed to load past citations', 'error');
    } finally {
      setLoadingPast(false);
    }
  };

  const handleAddCitationFromPast = (citation: Citation) => {
    const newCitation: Citation = {
      ...citation,
      id: Date.now().toString()
    };

    setBibliography(prev => ({
      ...prev,
      citations: [...prev.citations, newCitation]
    }));

    showToast('Citation added to bibliography');
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Citation Generator" />
      <Breadcrumb />

      <style>{`
        @keyframes citationFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes toastSlideUp {
          from { opacity: 0; transform: translateY(12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes modalFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <main className="p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">

          {/* Page Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-1.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--glide-blue)] flex items-center justify-center shadow-sm">
                <FileText className="w-[18px] h-[18px] text-white" />
              </div>
              <h1 className="text-2xl font-semibold text-[var(--primary-color)] tracking-tight">
                Citation Generator
              </h1>
            </div>
            <p className="text-[var(--secondary-color)] text-sm ml-12">
              Build formatted bibliographies from websites and books
            </p>
          </div>

          {/* Main Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

            {/* ── Left Panel: Add Source ── */}
            <div className="lg:col-span-2 space-y-4">

              {/* Format Selector */}
              <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-[var(--secondary-color)] mb-3">
                  Citation Format
                </label>
                <div className="flex bg-[var(--muted)] rounded-lg p-1 gap-0.5">
                  {citationFormats.map(format => (
                    <button
                      key={format.value}
                      onClick={() => handleFormatChange(format.value)}
                      disabled={loading}
                      className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                        selectedFormat === format.value
                          ? 'bg-[var(--card)] text-[var(--primary-color)] shadow-sm'
                          : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
                      } disabled:opacity-50`}
                    >
                      {format.label}
                    </button>
                  ))}
                </div>
                {loading && (
                  <div className="flex items-center gap-2 mt-3 text-xs text-[var(--secondary-color)]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Reformatting citations...
                  </div>
                )}
              </div>

              {/* Source Input */}
              <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-[var(--secondary-color)] mb-3">
                  Source Type
                </label>
                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  <button
                    onClick={() => { setCitationType('website'); setShowBookForm(false); }}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-lg border-2 transition-all duration-200 ${
                      citationType === 'website'
                        ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                        : 'border-[var(--border)] hover:border-[var(--glide-blue-50)]'
                    }`}
                  >
                    <Globe className={`w-[18px] h-[18px] ${citationType === 'website' ? 'text-[var(--glide-blue)]' : 'text-[var(--secondary-color)]'}`} />
                    <span className={`text-sm font-medium ${citationType === 'website' ? 'text-[var(--glide-blue)]' : 'text-[var(--primary-color)]'}`}>
                      Website
                    </span>
                  </button>
                  <button
                    onClick={() => { setCitationType('book'); setShowBookForm(true); }}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-lg border-2 transition-all duration-200 ${
                      citationType === 'book'
                        ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)]'
                        : 'border-[var(--border)] hover:border-[var(--glide-blue-50)]'
                    }`}
                  >
                    <Book className={`w-[18px] h-[18px] ${citationType === 'book' ? 'text-[var(--glide-blue)]' : 'text-[var(--secondary-color)]'}`} />
                    <span className={`text-sm font-medium ${citationType === 'book' ? 'text-[var(--glide-blue)]' : 'text-[var(--primary-color)]'}`}>
                      Book
                    </span>
                  </button>
                </div>

                <div className="border-t border-[var(--border)] pt-5">
                  {/* Website Form */}
                  {!showBookForm && (
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        Website URL
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)]" />
                          <input
                            type="url"
                            value={currentUrl}
                            onChange={(e) => setCurrentUrl(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleExtractMetadata()}
                            placeholder="https://example.com/article"
                            disabled={extracting}
                            className="w-full pl-10 pr-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent disabled:opacity-50 transition-all text-sm"
                          />
                        </div>
                        <button
                          onClick={handleExtractMetadata}
                          disabled={!currentUrl.trim() || extracting}
                          className="px-4 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 text-sm font-medium shrink-0"
                        >
                          {extracting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <Plus className="w-4 h-4" />
                              <span className="hidden sm:inline">Add</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[var(--text-tertiary)] mt-2.5 leading-relaxed">
                        Paste a URL and we&apos;ll extract the citation details automatically. Press Enter or click Add.
                      </p>
                    </div>
                  )}

                  {/* Book Form */}
                  {showBookForm && (
                    <div className="space-y-3.5">
                      <div>
                        <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                          Title <span className="text-red-400 text-xs">*</span>
                        </label>
                        <input
                          type="text"
                          value={bookMetadata.title}
                          onChange={(e) => setBookMetadata(prev => ({ ...prev, title: e.target.value }))}
                          placeholder="The Great Gatsby"
                          className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                          Author <span className="text-red-400 text-xs">*</span>
                        </label>
                        <input
                          type="text"
                          value={bookMetadata.author}
                          onChange={(e) => setBookMetadata(prev => ({ ...prev, author: e.target.value }))}
                          placeholder="F. Scott Fitzgerald"
                          className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                            Publisher
                          </label>
                          <input
                            type="text"
                            value={bookMetadata.publisher}
                            onChange={(e) => setBookMetadata(prev => ({ ...prev, publisher: e.target.value }))}
                            placeholder="Scribner"
                            className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                            Year
                          </label>
                          <input
                            type="number"
                            value={bookMetadata.publishDate}
                            onChange={(e) => setBookMetadata(prev => ({ ...prev, publishDate: e.target.value }))}
                            placeholder="1925"
                            className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                            City
                          </label>
                          <input
                            type="text"
                            value={bookMetadata.city}
                            onChange={(e) => setBookMetadata(prev => ({ ...prev, city: e.target.value }))}
                            placeholder="New York"
                            className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                            Edition
                          </label>
                          <input
                            type="text"
                            value={bookMetadata.edition}
                            onChange={(e) => setBookMetadata(prev => ({ ...prev, edition: e.target.value }))}
                            placeholder="2nd"
                            className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] placeholder:text-[var(--text-tertiary)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                          />
                        </div>
                      </div>

                      <button
                        onClick={handleAddBook}
                        disabled={!bookMetadata.title.trim() || !bookMetadata.author.trim() || loading}
                        className="w-full px-4 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 text-sm font-medium mt-1"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        Add Book Citation
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Right Panel: Bibliography ── */}
            <div className="lg:col-span-3">
              <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">

                {/* Bibliography Header */}
                <div className="px-6 py-4 border-b border-[var(--border)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {editingBibTitle ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={tempBibTitle}
                            onChange={(e) => setTempBibTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveBibTitle();
                              if (e.key === 'Escape') handleCancelBibTitle();
                            }}
                            className="text-lg font-semibold text-[var(--primary-color)] border-b-2 border-[var(--glide-blue)] bg-transparent outline-none px-0 py-0.5"
                            autoFocus
                          />
                          <button onClick={handleSaveBibTitle} className="p-1 rounded-md hover:bg-emerald-50 text-emerald-600 transition-colors">
                            <Check className="w-4 h-4" />
                          </button>
                          <button onClick={handleCancelBibTitle} className="p-1 rounded-md hover:bg-red-50 text-red-400 transition-colors">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 group/title">
                          <h2 className="text-lg font-semibold text-[var(--primary-color)]">
                            {bibliography.title}
                          </h2>
                          <button
                            onClick={handleEditBibTitle}
                            className="p-1 rounded-md hover:bg-[var(--muted)] text-[var(--text-tertiary)] hover:text-[var(--secondary-color)] transition-all opacity-0 group-hover/title:opacity-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <span className="text-xs font-medium text-[var(--secondary-color)] bg-[var(--muted)] px-2.5 py-1 rounded-full">
                      {selectedFormat.toUpperCase()} · {bibliography.citations.length} {bibliography.citations.length === 1 ? 'source' : 'sources'}
                    </span>
                  </div>
                </div>

                {/* Actions Toolbar */}
                <div className="px-6 py-2 border-b border-[var(--border)] flex items-center gap-1">
                  <button
                    onClick={handleViewPastCitations}
                    className="px-2.5 py-1.5 text-xs font-medium text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-md transition-colors flex items-center gap-1.5"
                  >
                    <History className="w-3.5 h-3.5" />
                    Past Citations
                  </button>

                  {bibliography.citations.length > 0 && (
                    <>
                      <div className="w-px h-4 bg-[var(--border)]" />
                      <button
                        onClick={handleCopyBibliography}
                        className="px-2.5 py-1.5 text-xs font-medium text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-md transition-colors flex items-center gap-1.5"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy All'}
                      </button>
                      <button
                        onClick={handleSaveBibliography}
                        disabled={loading}
                        className="px-2.5 py-1.5 text-xs font-medium bg-[var(--glide-blue)] text-white rounded-md hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-1.5 ml-auto"
                      >
                        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        Save
                      </button>
                    </>
                  )}
                </div>

                {/* Citations Content */}
                <div className="px-6 py-5">
                  {bibliography.citations.length === 0 ? (
                    <div className="py-14 flex flex-col items-center text-center">
                      <div className="w-14 h-14 rounded-2xl bg-[var(--muted)] flex items-center justify-center mb-4">
                        <BookOpen className="w-6 h-6 text-[var(--text-tertiary)]" />
                      </div>
                      <h3 className="text-base font-semibold text-[var(--primary-color)] mb-1.5">
                        Works Cited
                      </h3>
                      <p className="text-sm text-[var(--secondary-color)] max-w-[280px] leading-relaxed">
                        Add your first source to begin building your bibliography. Paste a website URL or add a book manually.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {bibliography.citations.map((citation, index) => (
                        <div
                          key={citation.id}
                          className="group relative py-4 first:pt-0 last:pb-0"
                          style={{ animation: 'citationFadeIn 0.3s ease-out' }}
                        >
                          <div className="flex gap-3">
                            <span className="text-xs font-mono font-medium text-[var(--text-tertiary)] mt-1 shrink-0 w-5 text-right select-none">
                              {index + 1}.
                            </span>

                            <div className="flex-1 min-w-0">
                              <p
                                className="text-sm text-[var(--primary-color)] leading-relaxed"
                                style={{ textIndent: '-2em', paddingLeft: '2em' }}
                              >
                                {citation.citation}
                              </p>

                              <div className="mt-2 flex items-center gap-2">
                                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                                  citation.type === 'book'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                    : 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400'
                                }`}>
                                  {citation.type === 'book' ? <Book className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                                  {citation.type === 'book' ? 'Book' : 'Web'}
                                </span>

                                {citation.type === 'website' && citation.metadata.url && (
                                  <a
                                    href={citation.metadata.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] text-[var(--text-tertiary)] hover:text-[var(--glide-blue)] truncate max-w-[220px] flex items-center gap-0.5 transition-colors"
                                  >
                                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                    {getHostname(citation.metadata.url)}
                                  </a>
                                )}
                              </div>
                            </div>

                            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-start gap-0.5 shrink-0">
                              <button
                                onClick={() => handleEditMetadata(citation)}
                                className="p-1.5 rounded-md hover:bg-[var(--muted)] text-[var(--text-tertiary)] hover:text-[var(--secondary-color)] transition-colors"
                                title="Edit citation"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCitation(citation.id)}
                                className="p-1.5 rounded-md hover:bg-red-50 text-[var(--text-tertiary)] hover:text-red-500 transition-colors dark:hover:bg-red-950/30"
                                title="Remove citation"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Toast Notification ── */}
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50"
          style={{ animation: 'toastSlideUp 0.25s ease-out' }}
        >
          <div className={`px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium backdrop-blur-sm ${
            toast.type === 'success'
              ? 'bg-emerald-600/95 text-white'
              : 'bg-red-600/95 text-white'
          }`}>
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            {toast.message}
          </div>
        </div>
      )}

      {/* ── Past Citations Modal ── */}
      {showPastCitations && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ animation: 'modalFadeIn 0.2s ease-out' }}
        >
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowPastCitations(false)}
          />
          <div
            className="relative bg-[var(--card)] rounded-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden shadow-xl border border-[var(--border)]"
            style={{ animation: 'modalSlideUp 0.25s ease-out' }}
          >
            <div className="px-6 py-5 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[var(--primary-color)]">
                  Past Citations
                </h2>
                <p className="text-sm text-[var(--secondary-color)] mt-0.5">
                  Reuse citations from your saved bibliographies
                </p>
              </div>
              <button
                onClick={() => setShowPastCitations(false)}
                className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(85vh-88px)]">
              {loadingPast ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--glide-blue)]" />
                  <span className="ml-3 text-sm text-[var(--secondary-color)]">Loading past citations...</span>
                </div>
              ) : pastBibliographies.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--muted)] flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-6 h-6 text-[var(--text-tertiary)]" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--primary-color)] mb-1.5">
                    No saved bibliographies yet
                  </h3>
                  <p className="text-sm text-[var(--secondary-color)] max-w-xs mx-auto">
                    Save a bibliography to reuse its citations later
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {pastBibliographies.map((bib) => (
                    <div key={bib.id} className="rounded-xl border border-[var(--border)] overflow-hidden">
                      <div className="px-5 py-3.5 bg-[var(--muted)]/40 border-b border-[var(--border)]">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-[var(--primary-color)]">
                            {bib.title}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-[var(--secondary-color)]">
                            <span className="font-medium bg-[var(--muted)] px-2 py-0.5 rounded-full">
                              {bib.format.toUpperCase()}
                            </span>
                            <span>{bib.citations.length} sources</span>
                            <span className="text-[var(--text-tertiary)]">·</span>
                            <span className="text-[var(--text-tertiary)]">
                              {new Date((bib as any).savedAt || (bib as any).createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="divide-y divide-[var(--border)]">
                        {bib.citations.map((citation) => (
                          <div key={citation.id} className="px-5 py-3.5 flex items-start gap-3 group hover:bg-[var(--muted)]/20 transition-colors">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-[var(--primary-color)] leading-relaxed">
                                {citation.citation}
                              </p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                                  citation.type === 'book'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                    : 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400'
                                }`}>
                                  {citation.type === 'book' ? <Book className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                                  {citation.type === 'book' ? 'Book' : 'Web'}
                                </span>
                                {citation.type === 'website' && citation.metadata.url && (
                                  <span className="text-[11px] text-[var(--text-tertiary)] truncate max-w-[200px]">
                                    {getHostname(citation.metadata.url)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => navigator.clipboard.writeText(citation.citation).then(() => showToast('Citation copied'))}
                                className="p-1.5 rounded-md hover:bg-[var(--muted)] text-[var(--secondary-color)] transition-colors"
                                title="Copy citation"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleAddCitationFromPast(citation)}
                                className="px-2.5 py-1 bg-[var(--glide-blue)] text-white rounded-md text-xs font-medium hover:opacity-90 transition-all flex items-center gap-1"
                                title="Add to current bibliography"
                              >
                                <Plus className="w-3 h-3" />
                                Add
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Metadata Modal ── */}
      {editingMetadata && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ animation: 'modalFadeIn 0.2s ease-out' }}
        >
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => { setEditingMetadata(null); setEditingCitationId(null); }}
          />
          <div
            className="relative bg-[var(--card)] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl border border-[var(--border)]"
            style={{ animation: 'modalSlideUp 0.25s ease-out' }}
          >
            <div className="px-6 py-5 border-b border-[var(--border)]">
              <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                Edit Citation Details
              </h3>
              <p className="text-sm text-[var(--secondary-color)] mt-0.5">
                Update the source information and regenerate the citation
              </p>
            </div>

            <div className="p-6 space-y-4">
              {/* Citation Type Toggle */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-[var(--secondary-color)] mb-2.5">
                  Citation Type
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setEditingCitationType('website')}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border-2 transition-all text-sm font-medium ${
                      editingCitationType === 'website'
                        ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)] text-[var(--glide-blue)]'
                        : 'border-[var(--border)] text-[var(--primary-color)] hover:border-[var(--glide-blue-50)]'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                    Website
                  </button>
                  <button
                    onClick={() => setEditingCitationType('book')}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border-2 transition-all text-sm font-medium ${
                      editingCitationType === 'book'
                        ? 'border-[var(--glide-blue)] bg-[var(--glide-blue-10)] text-[var(--glide-blue)]'
                        : 'border-[var(--border)] text-[var(--primary-color)] hover:border-[var(--glide-blue-50)]'
                    }`}
                  >
                    <Book className="w-4 h-4" />
                    Book
                  </button>
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-4 space-y-3.5">
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">Title</label>
                  <input
                    type="text"
                    value={editingMetadata.title}
                    onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, title: e.target.value } : null)}
                    className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">Author</label>
                  <input
                    type="text"
                    value={editingMetadata.author}
                    onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, author: e.target.value } : null)}
                    className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">Publisher</label>
                  <input
                    type="text"
                    value={editingMetadata.publisher}
                    onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, publisher: e.target.value } : null)}
                    className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                      {editingCitationType === 'book' ? 'Publication Year' : 'Publish Date'}
                    </label>
                    {editingCitationType === 'book' ? (
                      <input
                        type="number"
                        value={editingMetadata.publishDate}
                        onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, publishDate: e.target.value } : null)}
                        placeholder="2024"
                        className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                      />
                    ) : (
                      <input
                        type="date"
                        value={editingMetadata.publishDate}
                        onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, publishDate: e.target.value } : null)}
                        className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                      />
                    )}
                  </div>

                  {editingCitationType === 'website' ? (
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">Access Date</label>
                      <input
                        type="date"
                        value={editingMetadata.accessDate || ''}
                        onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, accessDate: e.target.value } : null)}
                        className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">Edition</label>
                      <input
                        type="text"
                        value={editingMetadata.edition || ''}
                        onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, edition: e.target.value } : null)}
                        placeholder="2nd, 3rd, etc."
                        className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                      />
                    </div>
                  )}
                </div>

                {editingCitationType === 'book' && (
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">City</label>
                    <input
                      type="text"
                      value={editingMetadata.city || ''}
                      onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, city: e.target.value } : null)}
                      placeholder="Publication city"
                      className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                    />
                  </div>
                )}

                {editingCitationType === 'website' && (
                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">URL</label>
                    <input
                      type="url"
                      value={editingMetadata.url || ''}
                      onChange={(e) => setEditingMetadata(prev => prev ? { ...prev, url: e.target.value } : null)}
                      className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--primary-color)] focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border)] flex justify-end gap-2.5">
              <button
                onClick={() => { setEditingMetadata(null); setEditingCitationId(null); }}
                className="px-4 py-2 text-sm font-medium text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (editingCitationId) handleSaveMetadata(editingCitationId);
                }}
                disabled={loading}
                className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-2 text-sm font-medium"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
