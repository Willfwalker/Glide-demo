'use client';

import React, { useState, useEffect } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { getVideoRecommendations, getPopularTopics, getVideoSearchSuggestions } from '@/services/api';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import {
  Search,
  Video,
  ExternalLink,
  Play,
  Filter,
  Loader2,
  AlertCircle,
  CheckCircle,
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface VideoResult {
  id: string;
  title: string;
  description: string;
  thumbnail: {
    default?: string;
    medium?: string;
    high?: string;
    maxres?: string;
  };
  channelTitle: string;
  channelId: string;
  publishedAt: string;
  url: string;
  embedUrl: string;
  searchQuery: string;
  educationalScore?: number;
  tags?: string[];
  estimatedDuration?: string;
  difficultyLevel?: string;
  isMock?: boolean;
}

// Removed unused interface VideoRecommendations

interface PopularTopics {
  success: boolean;
  categories: {
    [category: string]: string[];
  };
}

export default function VideoRecommenderPage() {
  const { user } = useTypedAuth();
  const [searchTopic, setSearchTopic] = useState('');
  const [academicLevel, setAcademicLevel] = useState('undergraduate');
  const [videoType, setVideoType] = useState('educational');
  const [maxResults, setMaxResults] = useState(10);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<VideoResult[]>([]);
  const [searchMetadata, setSearchMetadata] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [popularTopics, setPopularTopics] = useState<PopularTopics | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Load popular topics on component mount
  useEffect(() => {
    const loadPopularTopics = async () => {
      try {
        const topics = await getPopularTopics();
        setPopularTopics(topics as any);
      } catch (error) {
        console.error('Error loading popular topics:', error);
      }
    };

    if (user) {
      loadPopularTopics();
    }
  }, [user]);

  // Handle search input changes and suggestions
  useEffect(() => {
    const getSuggestions = async () => {
      if (searchTopic.length >= 2) {
        try {
          const suggestionData = await getVideoSearchSuggestions(searchTopic);
          setSuggestions((suggestionData as any)?.suggestions || []);
          setShowSuggestions(true);
        } catch (error) {
          console.error('Error getting suggestions:', error);
          setSuggestions([]);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    };

    const timeoutId = setTimeout(getSuggestions, 300);
    return () => clearTimeout(timeoutId);
  }, [searchTopic]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) return;

    if (!searchTopic.trim()) {
      setError('Please enter a topic to search for');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResults([]);
    setSearchMetadata(null);
    setShowSuggestions(false);

    try {
      const data = await getVideoRecommendations({
        topic: searchTopic.trim(),
        academicLevel,
        videoType,
        maxResults
      });

      setResults((data as any)?.videos || []);
      setSearchMetadata(data);

      // Debug thumbnail URLs
      if ((data as any)?.videos && (data as any)?.videos.length > 0) {
      }

      if ((data as any)?.videos?.length === 0) {
        setError('No videos found for this topic. Try adjusting your search terms or filters.');
      }

    } catch (error) {
      console.error('Video search error:', error);

      let errorMessage = 'Search failed. Please try again.';

      if (error instanceof Error) {
        if (error.message.includes('YouTube API key not configured')) {
          errorMessage = 'YouTube API is not configured. Please contact support.';
        } else if (error.message.includes('Gemini AI not configured')) {
          errorMessage = 'AI service is not configured. Please contact support.';
        } else if (error.message.includes('quota exceeded')) {
          errorMessage = 'API quota exceeded. Please try again later.';
        } else if (error.message.includes('authentication failed')) {
          errorMessage = 'API authentication failed. Please contact support.';
        } else if (error.message.includes('No videos found')) {
          errorMessage = 'No educational videos found for this topic. Try different search terms.';
        } else {
          errorMessage = error.message;
        }
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTopicClick = (topic: string) => {
    setSearchTopic(topic);
    setShowSuggestions(false);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setSearchTopic(suggestion);
    setShowSuggestions(false);
  };

  const openVideo = (video: VideoResult) => {
    window.open(video.url, '_blank', 'noopener,noreferrer');
  };

  const formatDuration = (publishedAt: string) => {
    const date = new Date(publishedAt);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return '1 day ago';
    if (diffDays < 30) return `${diffDays} days ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  };

  const getDifficultyColor = (level: string) => {
    switch (level) {
      case 'beginner': return 'text-green-600 bg-green-100';
      case 'intermediate': return 'text-yellow-600 bg-yellow-100';
      case 'advanced': return 'text-red-600 bg-red-100';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Video Recommender" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">

          {/* Search Form */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
            <form onSubmit={handleSearch} className="space-y-4">
              {/* Topic Search Input */}
              <div className="relative">
                <label htmlFor="topic" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  What topic would you like to learn about?
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-5 h-5" />
                  <input
                    id="topic"
                    type="text"
                    value={searchTopic}
                    onChange={(e) => setSearchTopic(e.target.value)}
                    placeholder="e.g., machine learning, calculus, organic chemistry..."
                    className="w-full pl-10 pr-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    disabled={isLoading}
                  />
                </div>

                {/* Search Suggestions */}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="w-full text-left px-4 py-2 hover:bg-[var(--muted)] focus:bg-[var(--muted)] focus:outline-none first:rounded-t-lg last:rounded-b-lg"
                      >
                        <div className="flex items-center">
                          <Search className="w-4 h-4 text-[var(--text-secondary)] mr-2" />
                          <span className="text-[var(--text-primary)]">{suggestion}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Filters Toggle */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <Filter className="w-4 h-4 mr-2" />
                  <span>Advanced Filters</span>
                  {showFilters ? (
                    <ChevronUp className="w-4 h-4 ml-1" />
                  ) : (
                    <ChevronDown className="w-4 h-4 ml-1" />
                  )}
                </button>

                <button
                  type="submit"
                  disabled={isLoading || !searchTopic.trim()}
                  className="flex items-center px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Searching...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Find Videos
                    </>
                  )}
                </button>
              </div>

              {/* Advanced Filters */}
              {showFilters && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[var(--border)]">
                  <div>
                    <label htmlFor="academicLevel" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                      Academic Level
                    </label>
                    <select
                      id="academicLevel"
                      value={academicLevel}
                      onChange={(e) => setAcademicLevel(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                      disabled={isLoading}
                    >
                      <option value="high school">High School</option>
                      <option value="undergraduate">Undergraduate</option>
                      <option value="graduate">Graduate</option>
                      <option value="professional">Professional</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="videoType" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                      Video Type
                    </label>
                    <select
                      id="videoType"
                      value={videoType}
                      onChange={(e) => setVideoType(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                      disabled={isLoading}
                    >
                      <option value="educational">Educational</option>
                      <option value="tutorial">Tutorial</option>
                      <option value="lecture">Lecture</option>
                      <option value="explanation">Explanation</option>
                      <option value="demonstration">Demonstration</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="maxResults" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                      Number of Results
                    </label>
                    <select
                      id="maxResults"
                      value={maxResults}
                      onChange={(e) => setMaxResults(parseInt(e.target.value))}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                      disabled={isLoading}
                    >
                      <option value={5}>5 videos</option>
                      <option value={10}>10 videos</option>
                      <option value={15}>15 videos</option>
                      <option value={20}>20 videos</option>
                    </select>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Popular Topics */}
          {!isLoading && results.length === 0 && popularTopics && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Popular Topics</h2>
              <div className="space-y-4">
                {Object.entries(popularTopics.categories).map(([category, topics]) => (
                  <div key={category}>
                    <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">{category}</h3>
                    <div className="flex flex-wrap gap-2">
                      {topics.slice(0, 6).map((topic) => (
                        <button
                          key={topic}
                          onClick={() => handleTopicClick(topic)}
                          className="px-3 py-1 text-sm bg-[var(--muted)] text-[var(--text-primary)] rounded-full hover:bg-orange-100 hover:text-orange-700 dark:hover:bg-orange-900/30 dark:hover:text-orange-300 transition-colors"
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                <span className="text-red-800">{error}</span>
              </div>
            </div>
          )}

          {/* Search Results */}
          {results.length > 0 && (
            <div className="space-y-6">
              {/* Results Header */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                    <span className="text-[var(--text-primary)] font-medium">
                      Found {results.length} educational videos for &quot;{searchMetadata?.topic}&quot;
                    </span>
                  </div>
                  {searchMetadata?.searchQueries && (
                    <div className="text-sm text-[var(--text-secondary)]">
                      {searchMetadata.searchQueries.length} search queries used
                    </div>
                  )}
                </div>
              </div>

              {/* Video Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.map((video) => (
                  <div
                    key={video.id}
                    className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => openVideo(video)}
                  >
                    {/* Video Thumbnail */}
                    <div className="relative aspect-video bg-[var(--muted)]">
                      {(video.thumbnail?.high || video.thumbnail?.medium || video.thumbnail?.default) ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnail.high || video.thumbnail.medium || video.thumbnail.default}
                            alt={video.title}
                            className="w-full h-full object-cover"
                            loading="lazy"
                            onLoad={(e) => {
                              // Hide fallback when image loads successfully
                              const target = e.target as HTMLImageElement;
                              const fallback = target.parentElement?.querySelector('.thumbnail-fallback') as HTMLElement;
                              if (fallback) fallback.style.display = 'none';
                            }}
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;

                              // Try fallback URLs in order
                              if (video.thumbnail.high && target.src.includes(video.thumbnail.high) && video.thumbnail.medium) {
                                target.src = video.thumbnail.medium;
                              } else if (video.thumbnail.medium && target.src.includes(video.thumbnail.medium) && video.thumbnail.default) {
                                target.src = video.thumbnail.default;
                              } else {
                                // All thumbnails failed, show fallback
                                target.style.display = 'none';
                                const fallback = target.parentElement?.querySelector('.thumbnail-fallback') as HTMLElement;
                                if (fallback) fallback.style.display = 'flex';
                              }
                            }}
                          />
                          {/* Fallback icon (hidden by default when image is present) */}
                          <div className="thumbnail-fallback w-full h-full flex items-center justify-center absolute inset-0" style={{ display: 'none' }}>
                            <Video className="w-12 h-12 text-[var(--text-secondary)]" />
                          </div>
                        </>
                      ) : (
                        /* No thumbnail available */
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="w-12 h-12 text-[var(--text-secondary)]" />
                        </div>
                      )}

                      {/* Play Button Overlay */}
                      <div className="absolute inset-0 bg-transparent hover:bg-black hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center z-10 pointer-events-none hover:pointer-events-auto">
                        <div className="w-12 h-12 bg-[var(--card)] bg-opacity-90 rounded-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity pointer-events-auto">
                          <Play className="w-6 h-6 text-[var(--text-primary)] ml-1" />
                        </div>
                      </div>
                    </div>

                    {/* Video Info */}
                    <div className="p-4">
                      <h3 className="font-semibold text-[var(--text-primary)] mb-2 line-clamp-2 leading-tight">
                        {video.title}
                      </h3>

                      <div className="flex items-center text-sm text-[var(--text-secondary)] mb-2">
                        <span className="font-medium">{video.channelTitle}</span>
                        <span className="mx-2">•</span>
                        <span>{formatDuration(video.publishedAt)}</span>
                      </div>

                      {video.description && (
                        <p className="text-sm text-[var(--text-secondary)] mb-3 line-clamp-2">
                          {video.description}
                        </p>
                      )}

                      {/* Tags and Metadata */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          {video.difficultyLevel && (
                            <span className={`px-2 py-1 text-xs rounded-full ${getDifficultyColor(video.difficultyLevel)}`}>
                              {video.difficultyLevel}
                            </span>
                          )}
                          {video.tags?.slice(0, 2).map((tag) => (
                            <span key={tag} className="px-2 py-1 text-xs bg-[var(--muted)] text-[var(--text-secondary)] rounded">
                              {tag}
                            </span>
                          ))}
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openVideo(video);
                          }}
                          className="flex items-center text-orange-600 dark:text-orange-300 hover:text-orange-700 dark:hover:text-orange-200 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
