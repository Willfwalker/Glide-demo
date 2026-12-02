'use client';

import React, { useState } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { resourceFinderService } from '../../../services/resourceFinderService';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import {
  Search,
  Sparkles,
  ExternalLink,
  BookOpen,
  GraduationCap,
  FileText,
  Globe,
  Star,
  Filter,
  Loader2,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

interface SearchQuery {
  query: string;
  focus: string;
  academicTerms: string[];
}

interface AuthorCredentials {
  hasPhD: boolean;
  isProfessor: boolean;
  institution: string | null;
  authorNames: string[];
}

interface SearchResult {
  id: string;
  title: string;
  url: string;
  snippet: string;
  academicScore: number;
  sourceType: string;
  authorCredentials: AuthorCredentials;
  domain: string;
  isHighQuality: boolean;
  sourceQuery?: string;
  queryFocus?: string;
}

interface SearchMetadata {
  originalPrompt: string;
  queriesGenerated: number;
  totalSearchResults: number;
  academicResultsFound: number;
  finalResultsReturned: number;
  searchedAt: string;
}

export default function ResourceFinderPage() {
  const { user } = useTypedAuth();
  const [searchPrompt, setSearchPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [queries, setQueries] = useState<SearchQuery[]>([]);
  const [metadata, setMetadata] = useState<SearchMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showQueries, setShowQueries] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) return;

    // Validate search prompt
    const validation = resourceFinderService.validateSearchPrompt(searchPrompt);
    if (!(validation as any)?.isValid) {
      setError((validation as any)?.errors[0]);
      return;
    }

    setIsLoading(true);
    setError(null);
    setResults([]);
    setQueries([]);
    setMetadata(null);

    try {
      const data = await resourceFinderService.searchResources((validation as any)?.prompt, 20);

      const formattedResults = resourceFinderService.formatResultsForDisplay((data as any)?.results || []);
      setResults(formattedResults);
      setQueries((data as any)?.queries || []);
      setMetadata((data as any)?.searchMetadata || null);

    } catch (error) {
      console.error('Resource search error:', error);
      setError(error instanceof Error ? error.message : 'Search failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getSourceIcon = (sourceType: string) => {
    switch (sourceType.toLowerCase()) {
      case 'medical research':
      case 'pubmed':
        return <FileText className="w-4 h-4 text-green-600" />;
      case 'academic institution':
        return <GraduationCap className="w-4 h-4 text-blue-600" />;
      case 'google scholar':
        return <Search className="w-4 h-4 text-purple-600" />;
      case 'journal article':
      case 'academic journal':
        return <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />;
      case 'academic publisher':
        return <FileText className="w-4 h-4 text-orange-600 dark:text-orange-300" />;
      default:
        return <Globe className="w-4 h-4 text-[var(--text-secondary)]" />;
    }
  };

  const getQualityBadge = (result: SearchResult) => {
    if (result.isHighQuality) {
      return (
        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-green-100 to-emerald-100 dark:from-green-900/20 dark:to-emerald-900/20 text-green-800 border border-green-200">
          <Star className="w-3 h-3 mr-1.5 fill-current" />
          High Quality
        </span>
      );
    } else if (result.academicScore >= 0.6) {
      return (
        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-blue-100 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20 text-blue-800 border border-blue-200">
          <CheckCircle className="w-3 h-3 mr-1.5" />
          Academic
        </span>
      );
    } else if (result.academicScore >= 0.3) {
      return (
        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-900/20 dark:to-yellow-900/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
          <FileText className="w-3 h-3 mr-1.5" />
          Scholarly
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--muted)] text-[var(--text-secondary)] border border-[var(--border)]">
        <Globe className="w-3 h-3 mr-1.5" />
        General
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Resource Finder" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-6xl mx-auto">

          {/* Description */}
          <div className="mb-10">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] rounded-xl p-8 border border-blue-100 dark:border-[var(--border)]">
              <div className="flex items-start gap-4">
                <div className="bg-[var(--glide-blue)] p-3 rounded-xl">
                  <Search className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-3">
                    AI-Powered Academic Resource Finder
                  </h2>
                  <p className="text-[var(--text-primary)] text-lg leading-relaxed">
                    Discover high-quality academic resources including research papers, studies, and scholarly articles.
                    Our AI system generates targeted search queries and automatically filters results for academic quality.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="mb-8">
            <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
              <div className="p-6">
                <div className="flex gap-4 mb-6">
                  <div className="flex-1">
                    <label htmlFor="search-prompt" className="block text-sm font-semibold text-[var(--primary-color)] mb-3">
                      What academic resources are you looking for?
                    </label>
                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" />
                      <input
                        id="search-prompt"
                        type="text"
                        value={searchPrompt}
                        onChange={(e) => setSearchPrompt(e.target.value)}
                        placeholder="e.g., quantum physics research papers, cognitive psychology studies, machine learning algorithms..."
                        className="w-full pl-12 pr-4 py-4 border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent text-base placeholder-gray-400 transition-all duration-200"
                        disabled={isLoading}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={!searchPrompt.trim() || isLoading}
                    className="px-8 py-4 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 self-end font-semibold shadow-sm hover:shadow-md transition-all duration-200"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Find Resources
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border-t border-[var(--border)]">
                <div className="grid md:grid-cols-2 gap-4 text-sm">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-semibold text-blue-900 dark:text-[var(--text-primary)]">AI-Powered Search:</span>
                      <span className="text-blue-700 dark:text-[var(--text-secondary)] ml-1">Generates targeted academic queries automatically</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Filter className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-semibold text-blue-900 dark:text-[var(--text-primary)]">Quality Filtering:</span>
                      <span className="text-blue-700 dark:text-[var(--text-secondary)] ml-1">Prioritizes peer-reviewed and scholarly sources</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>

          {/* Error Display */}
          {error && (
            <div className="mb-8 bg-gradient-to-r from-red-50 to-pink-50 dark:from-red-900/20 dark:to-rose-900/20 border border-red-200 rounded-xl p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-red-900 dark:text-red-300 mb-1">Search Error</h4>
                  <p className="text-red-700">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Search Metadata */}
          {metadata && (
            <div className="mb-8 bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-[var(--primary-color)]">Search Summary</h3>
                  <button
                    onClick={() => setShowQueries(!showQueries)}
                    className="text-[var(--glide-blue)] hover:text-blue-600 text-sm flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    <Filter className="w-4 h-4" />
                    {showQueries ? 'Hide' : 'Show'} Search Queries
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[var(--glide-blue)] mb-1">{metadata.queriesGenerated}</div>
                    <div className="text-sm text-[var(--text-secondary)]">Queries Generated</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600 mb-1">{metadata.totalSearchResults}</div>
                    <div className="text-sm text-[var(--text-secondary)]">Total Results</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600 mb-1">{metadata.academicResultsFound}</div>
                    <div className="text-sm text-[var(--text-secondary)]">Academic Results</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600 dark:text-orange-300 mb-1">{metadata.finalResultsReturned}</div>
                    <div className="text-sm text-[var(--text-secondary)]">Displayed</div>
                  </div>
                </div>

                {/* Generated Queries */}
                {showQueries && queries.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-[var(--border)]">
                    <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-4">Generated Search Queries</h4>
                    <div className="grid gap-4">
                      {queries.map((query, index) => (
                        <div key={index} className="bg-gradient-to-r from-gray-50 to-blue-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] rounded-xl p-4 border border-[var(--border)]">
                          <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-6 h-6 bg-[var(--glide-blue)] text-white rounded-full flex items-center justify-center text-xs font-bold">
                              {index + 1}
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-[var(--text-primary)] mb-2">{query.query}</p>
                              <p className="text-sm text-[var(--text-secondary)] mb-3">{query.focus}</p>
                              {query.academicTerms.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {query.academicTerms.map((term, termIndex) => (
                                    <span
                                      key={termIndex}
                                      className="px-2.5 py-1 bg-blue-100 text-blue-800 text-xs rounded-full font-medium"
                                    >
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold text-[var(--primary-color)]">
                  Academic Resources
                </h3>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-[var(--secondary-color)]">
                    {results.length} result{results.length !== 1 ? 's' : ''} found
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">•</span>
                  <span className="text-sm text-[var(--secondary-color)]">
                    Sorted by quality
                  </span>
                </div>
              </div>

              <div className="grid gap-6">
                {results.map((result) => (
                  <div key={result.id} className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden hover:shadow-lg hover:border-[var(--border)] transition-all duration-200">
                    {/* Header with source info and quality badge */}
                    <div className="px-6 py-4 bg-[var(--muted)]/50 border-b border-[var(--border)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2">
                            {getSourceIcon(result.sourceType)}
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                              {result.sourceType}
                            </span>
                          </div>
                          <span className="text-[var(--text-tertiary)]">•</span>
                          <span className="text-sm text-[var(--text-secondary)] font-mono">
                            {result.domain}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {getQualityBadge(result)}
                          <div className="text-right">
                            <div className="text-xs text-[var(--text-secondary)]">Quality Score</div>
                            <div className="text-sm font-semibold text-[var(--text-primary)]">
                              {(result.academicScore * 100).toFixed(0)}%
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Main content */}
                    <div className="p-6">
                      <h4 className="text-xl font-bold text-[var(--primary-color)] mb-3 leading-tight">
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[var(--glide-blue)] transition-colors cursor-pointer"
                        >
                          {result.title}
                        </a>
                      </h4>

                      <p className="text-[var(--text-secondary)] mb-6 leading-relaxed text-base">
                        {result.snippet}
                      </p>

                      {/* Footer with credentials and action button */}
                      <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
                        <div className="flex items-center gap-4">
                          {result.authorCredentials.hasPhD && (
                            <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                              <GraduationCap className="w-4 h-4 text-blue-600" />
                              <span>PhD Author</span>
                            </div>
                          )}
                          {result.authorCredentials.isProfessor && (
                            <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                              <BookOpen className="w-4 h-4 text-green-600" />
                              <span>Professor</span>
                            </div>
                          )}
                          {result.authorCredentials.institution && (
                            <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                              <Globe className="w-4 h-4 text-purple-600" />
                              <span className="truncate max-w-[200px]">{result.authorCredentials.institution}</span>
                            </div>
                          )}
                        </div>

                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-5 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-all duration-200 font-medium shadow-sm hover:shadow-md"
                        >
                          <ExternalLink className="w-4 h-4" />
                          View Resource
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {!isLoading && results.length === 0 && searchPrompt && !error && (
            <div className="text-center py-16">
              <div className="bg-gradient-to-br from-gray-100 to-blue-100 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
                <Search className="w-12 h-12 text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-2xl font-bold text-[var(--primary-color)] mb-3">
                No academic resources found
              </h3>
              <p className="text-[var(--text-secondary)] mb-8 text-lg max-w-md mx-auto">
                Try refining your search with different keywords or broader terms.
              </p>
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border border-blue-200 dark:border-[var(--border)] rounded-xl p-6 max-w-lg mx-auto">
                <h4 className="font-bold text-blue-900 dark:text-[var(--text-primary)] mb-4 flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Search Tips
                </h4>
                <ul className="text-sm text-blue-800 dark:text-[var(--text-secondary)] space-y-2 text-left">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 flex-shrink-0"></span>
                    Use specific academic terms and concepts
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 flex-shrink-0"></span>
                    Include field of study (e.g., &quot;psychology&quot;, &quot;physics&quot;)
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 flex-shrink-0"></span>
                    Try broader or more specific keywords
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 flex-shrink-0"></span>
                    Include methodology terms (e.g., &quot;study&quot;, &quot;research&quot;)
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="text-center py-16">
              <div className="bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
                <Loader2 className="w-12 h-12 text-[var(--glide-blue)] animate-spin" />
              </div>
              <h3 className="text-2xl font-bold text-[var(--primary-color)] mb-3">
                Searching for Academic Resources
              </h3>
              <p className="text-[var(--text-secondary)] text-lg">
                Generating search queries and filtering for quality sources...
              </p>
              <div className="mt-6 max-w-md mx-auto">
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center justify-center gap-2 text-sm text-blue-700">
                    <Sparkles className="w-4 h-4" />
                    <span>AI is analyzing your request and searching academic databases</span>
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
