'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { DocumentSelectionTable } from '../../../components/shared/DocumentSelectionTable';
import { ChatInput } from '../../../components/chat/ChatInput';
import { DocumentDetailsModal } from '../../../components/chat/DocumentDetailsModal';
import { getAvailableCoursesForNotesChat, getCourseDocumentsForNotesChat } from '../../../services/api';
import { notesChatService } from '../../../services/notesChatService';
import { MessageCircle, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  dueDate?: string;
  points?: number;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}

interface CourseDocuments {
  notes: Document[];
  materials: Document[];
}

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
  totalDocuments?: number;
  documents?: CourseDocuments;
  isExpanded?: boolean;
  isLoading?: boolean;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Conversation {
  id: string;
  messages: Message[];
  documentsContext: Array<{
    id: string;
    name: string;
    type: string;
  }>;
}

export default function ChatAboutNotesPage() {
  const auth = useAuth();
  const user = (auth as any).user;
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'select' | 'chat'>('select');
  const [searchTerm, setSearchTerm] = useState('');
  const [showNotes, setShowNotes] = useState(true);
  const [showMaterials, setShowMaterials] = useState(true);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [selectedDocumentForModal, setSelectedDocumentForModal] = useState<Document | null>(null);

  // Load available courses
  useEffect(() => {
    if (user) {
      loadAvailableCourses();
    }
  }, [user]);

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);
      const response = await getAvailableCoursesForNotesChat() as any;
      if (response.success) {
        setAvailableCourses(response.courses.map((course: any) => ({
          ...course,
          isExpanded: false,
          isLoading: false
        })));
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setError('Failed to load courses');
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleDocumentToggle = (doc: Document) => {
    setSelectedDocs(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [...prev, doc];
      }
    });
    setError(null);
  };

  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course || course.isLoading) return;

    if (course.isExpanded) {
      // Collapse course
      setAvailableCourses(prev =>
        prev.map(c =>
          c.id === courseId ? { ...c, isExpanded: false } : c
        )
      );
    } else {
      // Expand course and load documents if not already loaded
      setAvailableCourses(prev =>
        prev.map(c =>
          c.id === courseId ? { ...c, isLoading: true } : c
        )
      );

      try {
        const response = await getCourseDocumentsForNotesChat(courseId) as any;
        if (response.success) {
          setAvailableCourses(prev =>
            prev.map(c =>
              c.id === courseId
                ? {
                    ...c,
                    documents: response.documents,
                    isExpanded: true,
                    isLoading: false
                  }
                : c
            )
          );
        }
      } catch (error) {
        console.error('Error loading course documents:', error);
        setAvailableCourses(prev =>
          prev.map(c =>
            c.id === courseId ? { ...c, isLoading: false } : c
          )
        );
      }
    }
  };

  const handleCourseSelect = (course: Course) => {
    // This function can be used for course-level selection if needed
  };

  // Handle clicking "Start Chatting" button
  const handleStartChatting = () => {
    if (selectedDocs.length === 0) {
      setError('Please select at least one document');
      return;
    }
    setStep('chat');
  };

  const handleStartConversation = async (message: string) => {
    if (!message || message.trim() === '') {
      setError('Please enter a message to start the conversation.');
      return;
    }

    setError(null);

    try {
      // Separate OCR docs (inline content) from regular Google Drive docs
      const ocrDocs = selectedDocs.filter(doc => doc.id.startsWith('ocr_') && doc.content);
      const regularDocs = selectedDocs.filter(doc => !doc.id.startsWith('ocr_') || !doc.content);
      const documentIds = regularDocs.map(doc => doc.id).filter(id => id && id.trim() !== '');
      const inlineDocuments = ocrDocs.map(doc => ({
        id: doc.id,
        name: doc.name,
        content: doc.content,
        type: doc.type,
        courseId: doc.courseId,
        courseName: doc.courseName
      }));

      if (documentIds.length === 0 && inlineDocuments.length === 0) {
        setError('Selected documents do not have valid IDs. Please try selecting different documents.');
        return;
      }

      // Create temporary conversation with user message and empty assistant message
      const tempConversationId = `temp_${Date.now()}`;
      const userMessageId = `msg_${Date.now()}_1`;
      const assistantMessageId = `msg_${Date.now()}_2`;

      const tempConversation: Conversation = {
        id: tempConversationId,
        messages: [
          {
            id: userMessageId,
            role: 'user',
            content: message.trim(),
            timestamp: new Date().toISOString()
          },
          {
            id: assistantMessageId,
            role: 'assistant',
            content: '',
            timestamp: new Date().toISOString()
          }
        ],
        documentsContext: selectedDocs.map(doc => ({
          id: doc.id,
          name: doc.name,
          type: doc.type
        }))
      };

      setConversation(tempConversation);
      setStreamingMessageId(assistantMessageId);

      // Start streaming conversation
      await notesChatService.startConversationStream(
        documentIds,
        message.trim(),
        // onChunk callback
        (chunk: string) => {
          setConversation(prev => {
            if (!prev) return prev;

            const updatedMessages = prev.messages.map(msg => {
              if (msg.id === assistantMessageId) {
                return {
                  ...msg,
                  content: msg.content + chunk
                };
              }
              return msg;
            });

            return {
              ...prev,
              messages: updatedMessages
            };
          });
        },
        // onComplete callback
        (fullContent: string, messageId: string, conversationData: any) => {
          setConversation(conversationData);
          setStreamingMessageId(null);
        },
        // onError callback
        (error: Error) => {
          console.error('Error in streaming start conversation:', error);
          setError(error.message || 'Failed to start conversation. Please try again.');
          setStreamingMessageId(null);
        },
        // options
        { inlineDocuments }
      );
    } catch (error) {
      console.error('Error starting conversation:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to start conversation. Please try again.';
      setError(errorMessage);
      setStreamingMessageId(null);
    }
  };

  const handleContinueConversation = async (message: string) => {
    if (!conversation) return;

    setError(null);

    // Add user message immediately to the conversation
    const newUserMessage = {
      id: `msg_${Date.now()}_${conversation.messages.length + 1}`,
      role: 'user' as const,
      content: message,
      timestamp: new Date().toISOString()
    };

    // Add a placeholder assistant message for streaming
    const assistantMessageId = `msg_${Date.now()}_${conversation.messages.length + 2}`;
    const placeholderAssistantMessage = {
      id: assistantMessageId,
      role: 'assistant' as const,
      content: '',
      timestamp: new Date().toISOString()
    };

    const updatedConversation = {
      ...conversation,
      messages: [...conversation.messages, newUserMessage, placeholderAssistantMessage]
    };

    setConversation(updatedConversation);
    setStreamingMessageId(assistantMessageId);

    try {
      await notesChatService.continueConversationStream(
        conversation.id,
        message,
        // onChunk callback
        (chunk: string, messageId: string) => {
          setConversation(prev => {
            if (!prev) return prev;

            const updatedMessages = prev.messages.map(msg => {
              if (msg.id === messageId || msg.id === assistantMessageId) {
                return {
                  ...msg,
                  content: msg.content + chunk
                };
              }
              return msg;
            });

            return {
              ...prev,
              messages: updatedMessages
            };
          });
        },
        // onComplete callback
        (fullContent: string, messageId: string) => {
          setConversation(prev => {
            if (!prev) return prev;

            const updatedMessages = prev.messages.map(msg => {
              if (msg.id === messageId || msg.id === assistantMessageId) {
                return {
                  ...msg,
                  content: fullContent
                };
              }
              return msg;
            });

            return {
              ...prev,
              messages: updatedMessages,
              updatedAt: new Date().toISOString()
            };
          });
          setStreamingMessageId(null);
        },
        // onError callback
        (error: Error) => {
          console.error('Error in streaming conversation:', error);
          setError('Failed to send message. Please try again.');

          // Remove the placeholder assistant message on error
          setConversation(prev => {
            if (!prev) return prev;

            return {
              ...prev,
              messages: prev.messages.filter(msg => msg.id !== assistantMessageId)
            };
          });
          setStreamingMessageId(null);
        }
      );
    } catch (error) {
      console.error('Error starting streaming conversation:', error);
      setError('Failed to send message. Please try again.');

      // Remove the placeholder assistant message on error
      setConversation(prev => {
        if (!prev) return prev;

        return {
          ...prev,
          messages: prev.messages.filter(msg => msg.id !== assistantMessageId)
        };
      });
      setStreamingMessageId(null);
      setIsLoading(false);
    }
  };

  const handleStartOver = () => {
    setConversation(null);
    setSelectedDocs([]);
    setStep('select');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Chat About Notes" />
      <Breadcrumb />

      <div className="p-4 sm:p-8">
        <div className="max-w-7xl mx-auto">

          <div className="mt-6 mb-8">
            <h1 className="text-2xl font-semibold text-[var(--primary-color)]">
              Chat About Your Notes
            </h1>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {step === 'select' && (
            <div className="space-y-6">
              {/* Document Selection */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                <div className="p-6 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-[var(--glide-blue-10)] rounded-lg flex items-center justify-center">
                      <FileText className="w-5 h-5 text-[var(--glide-blue)]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                        Select Documents
                      </h2>
                      <p className="text-[var(--secondary-color)]">
                        Choose the notes and documents you want to chat about
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-6">
                  <DocumentSelectionTable
                    availableCourses={availableCourses}
                    selectedDocs={selectedDocs}
                    onDocumentToggle={handleDocumentToggle}
                    onCourseExpand={handleCourseExpand}
                    onCourseSelect={handleCourseSelect}
                    loading={loadingDocs}
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    showNotes={showNotes}
                    onShowNotesChange={setShowNotes}
                    showMaterials={showMaterials}
                    onShowMaterialsChange={setShowMaterials}
                  />
                </div>
              </div>

              {/* Start Chatting Button */}
              {selectedDocs.length > 0 && (
                <div className="flex justify-center">
                  <button
                    onClick={handleStartChatting}
                    className="px-8 py-3 bg-[var(--glide-blue)] text-white rounded-lg font-medium hover:bg-blue-600 transition-colors flex items-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Start Chatting
                  </button>
                </div>
              )}
            </div>
          )}

          {step === 'chat' && (
            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)]">
              {/* Header */}
              <div className="p-4 border-b border-[var(--border)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-[var(--glide-blue)]" />
                  <h2 className="font-semibold text-[var(--primary-color)]">Chat with Notes</h2>
                </div>
                <button
                  onClick={handleStartOver}
                  className="text-sm text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                >
                  Start Over
                </button>
              </div>

              {/* Selected Documents Pills */}
              <div className="px-6 pt-4 pb-2 border-b border-[var(--border)]">
                <div className="flex flex-wrap gap-2">
                  {selectedDocs.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => setSelectedDocumentForModal(doc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--glide-blue-10)] text-[var(--glide-blue)] rounded-full text-sm font-medium hover:bg-blue-100 transition-colors"
                      title={`Click to view details: ${doc.name}`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span className="max-w-[150px] truncate">{doc.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages */}
              <div className="p-6 space-y-4 max-h-[600px] overflow-y-auto">
                {!conversation && (
                  <div className="flex justify-start">
                    <div className="max-w-xs lg:max-w-md">
                      <div className="text-xs text-[var(--text-tertiary)] mb-1">
                        Just now
                      </div>
                      <div className="rounded-lg p-3 bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)]">
                        <p className="text-sm leading-relaxed">
                          👋 Hi! I&apos;m here to help you study. I&apos;ve reviewed your selected documents:
                        </p>
                        <ul className="mt-2 space-y-1">
                          {selectedDocs.slice(0, 3).map((doc) => (
                            <li key={doc.id} className="text-sm text-[var(--secondary-color)] flex items-center gap-1">
                              <span className="text-[var(--glide-blue)]">•</span> {doc.name}
                            </li>
                          ))}
                          {selectedDocs.length > 3 && (
                            <li className="text-sm text-[var(--secondary-color)] flex items-center gap-1">
                              <span className="text-[var(--glide-blue)]">•</span> and {selectedDocs.length - 3} more...
                            </li>
                          )}
                        </ul>
                        <p className="text-sm leading-relaxed mt-3">
                          What would you like to study or learn about from these materials?
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {conversation?.messages.map((message) => {
                  const isStudent = message.role === 'user';
                  const isStreaming = streamingMessageId === message.id;

                  return (
                    <div key={message.id} className={`flex ${isStudent ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs lg:max-w-md ${isStudent ? 'order-2' : 'order-1'}`}>
                        {/* Timestamp */}
                        <div className={`text-xs text-[var(--text-tertiary)] mb-1 ${isStudent ? 'text-right' : 'text-left'}`}>
                          {new Date(message.timestamp).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit'
                          })}
                        </div>

                        {/* Message bubble */}
                        <div className={`rounded-lg p-3 ${
                          isStudent
                            ? 'bg-[var(--glide-blue)] text-white'
                            : 'bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)]'
                        }`}>
                          {isStudent ? (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                          ) : (
                            <div className="text-sm leading-relaxed prose prose-sm max-w-none">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  // Custom styling for list items
                                  ul: ({ children }) => (
                                    <ul className="list-disc list-inside space-y-1 my-2 ml-2">
                                      {children}
                                    </ul>
                                  ),
                                  ol: ({ children }) => (
                                    <ol className="list-decimal list-inside space-y-1 my-2 ml-2">
                                      {children}
                                    </ol>
                                  ),
                                  li: ({ children }) => (
                                    <li className="leading-relaxed text-[var(--text-primary)]">
                                      {children}
                                    </li>
                                  ),
                                  // Custom styling for paragraphs
                                  p: ({ children }) => (
                                    <p className="leading-relaxed my-2 first:mt-0 last:mb-0 text-[var(--text-primary)]">
                                      {children}
                                    </p>
                                  ),
                                  // Custom styling for strong/bold text
                                  strong: ({ children }) => (
                                    <strong className="font-semibold text-[var(--text-primary)]">
                                      {children}
                                    </strong>
                                  ),
                                  // Custom styling for emphasis/italic text
                                  em: ({ children }) => (
                                    <em className="italic text-[var(--text-primary)]">
                                      {children}
                                    </em>
                                  ),
                                  // Custom styling for code
                                  code: ({ inline, children }: any) => (
                                    inline ? (
                                      <code className="bg-[var(--muted)] px-1.5 py-0.5 rounded text-xs font-mono text-[var(--text-primary)]">
                                        {children}
                                      </code>
                                    ) : (
                                      <pre className="bg-[var(--muted)] p-3 rounded-lg text-xs font-mono overflow-x-auto my-2">
                                        <code>{children}</code>
                                      </pre>
                                    )
                                  ),
                                }}
                              >
                                {message.content}
                              </ReactMarkdown>
                            </div>
                          )}

                          {/* Streaming indicator */}
                          {!isStudent && isStreaming && message.content.length === 0 && (
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                          )}

                          {/* Cursor for streaming text */}
                          {!isStudent && isStreaming && message.content.length > 0 && (
                            <span className="inline-block w-1 h-4 bg-gray-400 animate-pulse ml-1"></span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input */}
              <div className="border-t border-[var(--border)] p-4">
                <ChatInput
                  onSendMessage={conversation ? handleContinueConversation : handleStartConversation}
                  disabled={!!streamingMessageId || isLoading}
                  placeholder={conversation ? "Continue the conversation..." : "Ask a question about your notes..."}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Document Details Modal */}
      <DocumentDetailsModal
        document={selectedDocumentForModal}
        onClose={() => setSelectedDocumentForModal(null)}
      />
    </div>
  );
}
