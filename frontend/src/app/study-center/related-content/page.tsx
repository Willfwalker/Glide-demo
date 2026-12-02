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
  ArrowRight,
  Network,
  Loader2
} from 'lucide-react';

interface RelatedContentResult {
  id: string
  type: 'assignment' | 'course' | 'calendar_event' | 'todo' | 'conversation' | 'material' | 'announcement'
  similarity: number
  content: string
  documentId: string
  courseId?: string
  relationship: string
}

interface SourceDocument {
  id: string
  type: string
  content: string
}

export default function RelatedContentPage() {
  const [sourceDocumentId, setSourceDocumentId] = useState('')
  const [sourceDocumentType, setSourceDocumentType] = useState('assignment')
  const [results, setResults] = useState<RelatedContentResult[]>([])
  const [sourceDocument, setSourceDocument] = useState<SourceDocument | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user } = useTypedAuth()

  const documentTypes = [
    { value: 'assignment', label: 'Assignment', icon: <FileText className="h-4 w-4" /> },
    { value: 'course', label: 'Course', icon: <BookOpen className="h-4 w-4" /> },
    { value: 'calendar_event', label: 'Calendar Event', icon: <Calendar className="h-4 w-4" /> },
    { value: 'todo', label: 'Todo', icon: <CheckSquare className="h-4 w-4" /> },
    { value: 'conversation', label: 'Conversation', icon: <MessageSquare className="h-4 w-4" /> },
    { value: 'material', label: 'Material', icon: <Folder className="h-4 w-4" /> },
    { value: 'announcement', label: 'Announcement', icon: <Megaphone className="h-4 w-4" /> }
  ]

  const findRelatedContent = async () => {
    if (!sourceDocumentId.trim() || !user) return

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
          query: `findRelatedContent:${sourceDocumentType}:${sourceDocumentId}`,
          limit: 15,
          threshold: 0.5
        })
      })

      if (!response.ok) {
        throw new Error('Failed to find related content')
      }

      const data = await response.json()
      
      // Mock related content response for demonstration
      // In a real implementation, this would use the findRelatedContent tool
      setResults(data.results || [])
      
      // Mock source document info
      setSourceDocument({
        id: sourceDocumentId,
        type: sourceDocumentType,
        content: `Source ${sourceDocumentType} content preview...`
      })
      
    } catch (error) {
      console.error('Related content search error:', error)
      setError('Failed to find related content. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    findRelatedContent()
  }

  const getResultIcon = (type: string) => {
    const typeConfig = documentTypes.find(t => t.value === type)
    return typeConfig?.icon || <Search className="h-4 w-4" />
  }

  const formatResultContent = (result: RelatedContentResult) => {
    const maxLength = 120
    return result.content.length > maxLength 
      ? result.content.substring(0, maxLength) + '...'
      : result.content
  }

  const getRelationshipColor = (similarity: number) => {
    if (similarity > 0.8) return 'text-green-600 bg-green-50'
    if (similarity > 0.6) return 'text-blue-600 bg-blue-50'
    return 'text-orange-600 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-300'
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Related Content Finder" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center mb-4">
              <Network className="h-8 w-8 text-[var(--glide-blue)] mr-3" />
            </div>
            <p className="text-[var(--secondary-color)] text-lg">
              Discover connections between your assignments, courses, calendar events, and other academic content.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="mb-8">
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                    Document Type
                  </label>
                  <select
                    value={sourceDocumentType}
                    onChange={(e) => setSourceDocumentType(e.target.value)}
                    className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                  >
                    {documentTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                    Document ID
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sourceDocumentId}
                      onChange={(e) => setSourceDocumentId(e.target.value)}
                      placeholder="Enter the ID of the document to find related content for..."
                      className="flex-1 px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                    />
                    <button
                      type="submit"
                      disabled={!sourceDocumentId.trim() || isLoading}
                      className="px-6 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--blue-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      Find Related
                    </button>
                  </div>
                </div>
              </div>

              <div className="text-sm text-[var(--secondary-color)]">
                <p className="mb-1">
                  <strong>Tip:</strong> You can find document IDs in the URL when viewing specific items, or use the semantic search to find content first.
                </p>
                <p>
                  This tool will find content that is semantically related to your selected document across all your academic data.
                </p>
              </div>
            </div>
          </form>

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-600">{error}</p>
            </div>
          )}

          {/* Source Document */}
          {sourceDocument && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] mb-6">
              <div className="p-6 border-b border-[var(--border)]">
                <div className="flex items-center gap-3">
                  {getResultIcon(sourceDocument.type)}
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                      Source Document
                    </h3>
                    <p className="text-[var(--secondary-color)] text-sm">
                      {sourceDocument.type.replace('_', ' ')} • ID: {sourceDocument.id}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-6">
                <p className="text-[var(--primary-color)]">
                  {sourceDocument.content}
                </p>
              </div>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
              <div className="p-6 border-b border-[var(--border)]">
                <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                  Related Content ({results.length})
                </h2>
                <p className="text-[var(--secondary-color)] text-sm mt-1">
                  Content related to your source document, ranked by semantic similarity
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
                          <span className={`text-xs font-medium px-2 py-1 rounded ${getRelationshipColor(result.similarity)}`}>
                            {Math.round(result.similarity * 100)}% similar
                          </span>
                          <span className="text-xs text-[var(--secondary-color)]">
                            {result.type.replace('_', ' ')}
                          </span>
                        </div>
                        
                        <p className="text-[var(--primary-color)] mb-2">
                          {formatResultContent(result)}
                        </p>
                        
                        <div className="text-xs text-[var(--secondary-color)]">
                          <strong>Relationship:</strong> {result.relationship}
                        </div>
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
          {!isLoading && !error && results.length === 0 && sourceDocumentId && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-12 text-center">
              <Network className="h-12 w-12 text-[var(--secondary-color)] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">
                No related content found
              </h3>
              <p className="text-[var(--secondary-color)]">
                Try a different document ID or check that the document exists in your data
              </p>
            </div>
          )}

          {/* Getting Started */}
          {!sourceDocumentId && !isLoading && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
              <div className="text-center">
                <Network className="h-16 w-16 text-[var(--glide-blue)] mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                  Find Related Content
                </h3>
                <p className="text-[var(--secondary-color)] mb-6">
                  Enter a document ID above to discover related assignments, courses, calendar events, and more.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  <div className="p-4 bg-[var(--muted)] rounded-lg">
                    <h4 className="font-medium text-[var(--primary-color)] mb-2">How it works</h4>
                    <ul className="text-sm text-[var(--secondary-color)] space-y-1">
                      <li>• Uses AI to understand content relationships</li>
                      <li>• Finds connections across different data types</li>
                      <li>• Ranks results by semantic similarity</li>
                    </ul>
                  </div>
                  
                  <div className="p-4 bg-[var(--muted)] rounded-lg">
                    <h4 className="font-medium text-[var(--primary-color)] mb-2">Use cases</h4>
                    <ul className="text-sm text-[var(--secondary-color)] space-y-1">
                      <li>• Find assignments related to a course</li>
                      <li>• Discover relevant study materials</li>
                      <li>• Connect calendar events to tasks</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
