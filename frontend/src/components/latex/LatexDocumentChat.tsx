'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { ChatConversation } from '@/components/chat/ChatConversation';
import { ChatInput } from '@/components/chat/ChatInput';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface LatexDocumentChatProps {
  isOpen: boolean;
  onClose: () => void;
  documentTitle: string;
  documentContent: string;
  documentId: string;
  onApplyEdit?: (edit: { operation: string; originalText?: string; newText: string; explanation: string }) => void;
}

export function LatexDocumentChat({
  isOpen,
  onClose,
  documentTitle,
  documentContent,
  documentId,
  onApplyEdit
}: LatexDocumentChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  // Reset conversation when document changes
  useEffect(() => {
    setMessages([]);
    setConversationId(null);
  }, [documentId]);

  const handleSendMessage = async (userMessage: string) => {
    if (!userMessage.trim() || isLoading) return;

    // Add user message to chat
    const userMessageObj: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessageObj]);
    setIsLoading(true);

    // Create placeholder for AI response
    const assistantMessageId = `assistant-${Date.now()}`;
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, assistantMessage]);
    setStreamingMessageId(assistantMessageId);

    try {
      // Call API with document context
      await streamLatexChatResponse(
        userMessage,
        documentContent,
        documentTitle,
        conversationId,
        (chunk) => {
          // Update streaming message
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: msg.content + chunk }
                : msg
            )
          );
        },
        (fullContent, newConversationId) => {
          // Streaming complete
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: fullContent }
                : msg
            )
          );
          setStreamingMessageId(null);
          setIsLoading(false);
          if (newConversationId) {
            setConversationId(newConversationId);
          }

          // Check for document edits in the response
          const editMatch = fullContent.match(/```DOCUMENT_EDIT\s*\n([\s\S]*?)\n```/);
          if (editMatch && onApplyEdit) {
            try {
              const editJson = editMatch[1];
              const edit = JSON.parse(editJson);
              onApplyEdit(edit);
            } catch (error) {
              console.error('[LatexChat] Failed to parse edit:', error);
            }
          }
        },
        (error) => {
          // Error handling
          console.error('[LatexChat] Error:', error);
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: `Error: ${error.message || 'Failed to get response. Please try again.'}`
                  }
                : msg
            )
          );
          setStreamingMessageId(null);
          setIsLoading(false);
        }
      );
    } catch (error) {
      console.error('[LatexChat] Unexpected error:', error);
      setMessages(prev =>
        prev.map(msg =>
          msg.id === assistantMessageId
            ? {
                ...msg,
                content: 'An unexpected error occurred. Please try again.'
              }
            : msg
        )
      );
      setStreamingMessageId(null);
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="h-full flex flex-col bg-[var(--background)]">
      {/* Chat Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border)] bg-[var(--card)]">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Chat About Document
          </h3>
          <p className="text-xs text-[var(--text-secondary)] truncate">
            {documentTitle}
          </p>
        </div>
      </div>

      {/* Chat Messages */}
      <ChatConversation
        messages={messages}
        isEmpty={messages.length === 0}
        emptyStateMessage="Ask questions about your LaTeX document, get help with equations, or request explanations."
        streamingMessageId={streamingMessageId}
      />

      {/* Chat Input */}
      <div className="p-4 border-t border-[var(--border)] bg-[var(--card)]">
        <ChatInput
          onSendMessage={handleSendMessage}
          disabled={isLoading}
          placeholder="Ask about your document..."
        />
      </div>
    </div>
  );
}

// Streaming API call for LaTeX chat
async function streamLatexChatResponse(
  userMessage: string,
  documentContent: string,
  documentTitle: string,
  conversationId: string | null,
  onChunk: (chunk: string) => void,
  onComplete: (fullContent: string, conversationId: string) => void,
  onError: (error: Error) => void
) {
  try {
    const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

    // Get auth token
    const { getIdToken } = await import('@/services/api');
    const token = await getIdToken();

    const response = await fetch(`${AI_TOOLS_API_URL}/latex-chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        message: userMessage,
        documentContent,
        documentTitle,
        conversationId
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');

        // Keep the last incomplete line in the buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case 'chunk':
                  fullContent += data.content;
                  onChunk(data.content);
                  break;
                case 'complete':
                  onComplete(fullContent, data.conversationId);
                  return;
                case 'error':
                  onError(new Error(data.error));
                  return;
              }
            } catch (parseError) {
              console.warn('[LatexChat] Failed to parse SSE data:', line, parseError);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    console.error('[LatexChat] Streaming error:', error);
    onError(error instanceof Error ? error : new Error('Unknown error'));
  }
}
