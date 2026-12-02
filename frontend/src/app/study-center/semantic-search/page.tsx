'use client';

import React, { useState } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import {
  Search,
  FileText,
  Calendar,
  CheckSquare,
  BookOpen,
  MessageSquare,
  Folder,
  Megaphone,
  Clock,
  Filter,
  ArrowRight,
  Sparkles
} from 'lucide-react';

interface SemanticSearchResult {
  id: string
  type: 'assignment' | 'course' | 'calendar_event' | 'todo' | 'conversation' | 'material' | 'announcement'
  similarity: number
  content: string
  documentId: string
  courseId?: string
  metadata?: Record<string, any>
}

interface SearchFilters {
  types: string[]
  courseId?: string
  threshold: number
}

export default function SemanticSearchPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [results, setResults] = useState<SemanticSearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<SearchFilters>({
    types: [],
    threshold: 0.6
  })
  const [showFilters, setShowFilters] = useState(false)
  const { user } = useTypedAuth()

  const dataTypes = [
    { value: 'assignment', label: 'Assignments', icon: <FileText className="h-4 w-4" /> },
    { value: 'course', label: 'Courses', icon: <BookOpen className="h-4 w-4" /> },
    { value: 'calendar_event', label: 'Calendar Events', icon: <Calendar className="h-4 w-4" /> },
    { value: 'todo', label: 'Todos', icon: <CheckSquare className="h-4 w-4" /> },
    { value: 'conversation', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" /> },
    { value: 'material', label: 'Materials', icon: <Folder className="h-4 w-4" /> },
    { value: 'announcement', label: 'Announcements', icon: <Megaphone className="h-4 w-4" /> }
  ]

  const performSearch = async () => {
    if (!searchQuery.trim() || !user) return

    setIsLoading(true)
    setError(null)

    try {
      const token = await user.getIdToken()
      const response = await fetch('/api/v1/search/semantic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          query: searchQuery,
          limit: 20,
          threshold: filters.threshold,
          ...(filters.types.length > 0 && { types: filters.types }),
          ...(filters.courseId && { courseId: filters.courseId })
        })
      })

      if (!response.ok) {
        throw new Error('Search failed')
      }

      const data = await response.json()
      setResults(data.results || [])
    } catch (error) {
      console.error('Semantic search error:', error)
      setError('Search failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    performSearch()
  }

  const getResultIcon = (type: string) => {
    const typeConfig = dataTypes.find(t => t.value === type)
    return typeConfig?.icon || <Search className="h-4 w-4" />
  }

  const formatResultContent = (result: SemanticSearchResult) => {
    const maxLength = 150
    return result.content.length > maxLength 
      ? result.content.substring(0, maxLength) + '...'
      : result.content
  }

  const getResultSubtitle = (result: SemanticSearchResult) => {
    const similarity = Math.round(result.similarity * 100)
    const type = result.type.replace('_', ' ')
    
    if (result.metadata?.courseName) {
      return `${type} • ${result.metadata.courseName} • ${similarity}% match`
    }
    
    return `${type} • ${similarity}% match`
  }

  const toggleTypeFilter = (type: string) => {
    setFilters(prev => ({
      ...prev,
      types: prev.types.includes(type)
        ? prev.types.filter(t => t !== type)
        : [...prev.types, type]
    }))
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Semantic Search" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center mb-4">
              <Sparkles className="h-8 w-8 text-[var(--glide-blue)] mr-3" />
            </div>
            <p className="text-[var(--secondary-color)] text-lg">
              Find related content across all your academic data using AI-powered semantic understanding.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="mb-8">
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
              <div className="flex gap-4 mb-4">
                <div className="flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for concepts, topics, or specific content..."
                    className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!searchQuery.trim() || isLoading}
                  className="px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setShowFilters(!showFilters)}
                  className="px-4 py-3 border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] flex items-center gap-2"
                >
                  <Filter className="h-4 w-4" />
                  Filters
                </button>
              </div>

              {/* Filters */}
              {showFilters && (
                <div className="border-t border-[var(--border)] pt-4">
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Content Types
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {dataTypes.map((type) => (
                        <button
                          key={type.value}
                          type="button"
                          onClick={() => toggleTypeFilter(type.value)}
                          className={`px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors ${
                            filters.types.includes(type.value)
                              ? 'bg-[var(--glide-blue)] text-white'
                              : 'bg-[var(--muted)] text-[var(--secondary-color)] hover:bg-[var(--muted)]'
                          }`}
                        >
                          {type.icon}
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                      Similarity Threshold: {Math.round(filters.threshold * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0.3"
                      max="0.9"
                      step="0.1"
                      value={filters.threshold}
                      onChange={(e) => setFilters(prev => ({ ...prev, threshold: parseFloat(e.target.value) }))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-[var(--secondary-color)] mt-1">
                      <span>Broader (30%)</span>
                      <span>Stricter (90%)</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-600">{error}</p>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
              <div className="p-6 border-b border-[var(--border)]">
                <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                  Search Results ({results.length})
                </h2>
                <p className="text-[var(--secondary-color)] text-sm mt-1">
                  Results are ranked by semantic similarity to your query
                </p>
              </div>

              <div className="divide-y divide-gray-200">
                {results.map((result) => (
                  <div key={result.id} className="p-6 hover:bg-[var(--muted)] transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 p-2 bg-[var(--muted)] rounded-lg">
                        {getResultIcon(result.type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-medium px-2 py-1 bg-[var(--glide-blue-10)] text-[var(--glide-blue)] rounded">
                            {Math.round(result.similarity * 100)}% match
                          </span>
                          <span className="text-xs text-[var(--secondary-color)]">
                            {getResultSubtitle(result)}
                          </span>
                        </div>
                        
                        <p className="text-[var(--primary-color)] mb-2">
                          {formatResultContent(result)}
                        </p>
                        
                        {result.metadata?.dueAt && (
                          <div className="flex items-center text-xs text-[var(--secondary-color)]">
                            <Clock className="h-3 w-3 mr-1" />
                            Due: {new Date(result.metadata.dueAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      
                      <button className="flex-shrink-0 p-2 text-[var(--secondary-color)] hover:text-[var(--glide-blue)] transition-colors">
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !error && results.length === 0 && searchQuery && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-12 text-center">
              <Search className="h-12 w-12 text-[var(--secondary-color)] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">
                No results found
              </h3>
              <p className="text-[var(--secondary-color)]">
                Try adjusting your search terms or lowering the similarity threshold
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
