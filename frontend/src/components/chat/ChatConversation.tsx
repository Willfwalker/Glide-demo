'use client';

import React, { useEffect, useRef } from 'react';
import { ChatMessage } from './ChatMessage';
import { MessageCircle } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatConversationProps {
  messages: Message[];
  isEmpty?: boolean;
  emptyStateMessage?: string;
  streamingMessageId?: string;
}

export function ChatConversation({
  messages,
  isEmpty = false,
  emptyStateMessage = "Start a conversation by asking a question about your notes.",
  streamingMessageId
}: ChatConversationProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Show empty state
  if (isEmpty && messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-[var(--muted)] rounded-full flex items-center justify-center mx-auto mb-4">
            <MessageCircle className="w-8 h-8 text-[var(--text-secondary)]" />
          </div>
          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
            Ready to Chat About Your Notes
          </h3>
          <p className="text-[var(--text-secondary)]">
            {emptyStateMessage}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className="flex-1 overflow-y-auto p-4 space-y-4"
      style={{ scrollBehavior: 'smooth' }}
    >
      {/* Messages */}
      {messages.map((message, index) => (
        <ChatMessage
          key={message.id}
          message={message}
          isLatest={index === messages.length - 1}
          isStreaming={streamingMessageId === message.id}
        />
      ))}
      

      {/* Scroll anchor */}
      <div ref={messagesEndRef} />
    </div>
  );
}
