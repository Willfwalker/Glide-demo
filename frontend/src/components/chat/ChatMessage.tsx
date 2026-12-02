'use client';

import React from 'react';
import { User, Bot, Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface ImageAttachment {
  data: string;
  mimeType: string;
  name?: string;
  size?: number;
  isAutoCapture?: boolean; // true if this is an auto-captured screenshot (hidden from UI)
}

interface ChatMessageProps {
  message: {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    images?: ImageAttachment[];
    timestamp: string;
  };
  isLatest?: boolean;
  isStreaming?: boolean;
}

export function ChatMessage({ message, isStreaming = false }: ChatMessageProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 mb-6 animate-fade-slide-up ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--glide-blue)] to-blue-600 flex items-center justify-center shadow-soft">
            <Bot className="w-4 h-4 text-white" />
          </div>
        </div>
      )}

      <div className={`max-w-[80%] ${isUser ? 'order-first' : ''}`}>
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-gradient-to-br from-[var(--glide-blue)] to-blue-600 text-white ml-auto shadow-soft'
              : 'glass-effect-blue border border-[var(--border)] text-[var(--text-primary)] shadow-soft'
          }`}
        >
          <div className="break-words">
            {/* Display images if present (excluding auto-captured screenshots) */}
            {message.images && message.images.filter(img => !img.isAutoCapture).length > 0 && (
              <div className="mb-3 space-y-2">
                {message.images.filter(img => !img.isAutoCapture).map((image, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={index}
                    src={`data:${image.mimeType};base64,${image.data}`}
                    alt={image.name || `Image ${index + 1}`}
                    className="max-w-full rounded-lg border border-[var(--border)]"
                    style={{ maxHeight: '300px' }}
                  />
                ))}
              </div>
            )}

            {isUser ? (
              <div className="whitespace-pre-wrap">
                {message.content}
              </div>
            ) : (
              <div className="text-sm leading-relaxed">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                  // Custom styling for list items
                  ul: ({ children }) => (
                    <ul className="list-disc list-inside space-y-1 my-2 ml-4">
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="list-decimal list-inside space-y-1 my-2 ml-4">
                      {children}
                    </ol>
                  ),
                  li: ({ children }) => (
                    <li className="leading-relaxed">
                      {children}
                    </li>
                  ),
                  // Custom styling for paragraphs
                  p: ({ children }) => (
                    <p className="leading-relaxed my-2 first:mt-0 last:mb-0">
                      {children}
                    </p>
                  ),
                  // Custom styling for headings
                  h1: ({ children }) => (
                    <h1 className="text-lg font-semibold my-3 first:mt-0">
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="text-base font-semibold my-2 first:mt-0">
                      {children}
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="text-sm font-semibold my-2 first:mt-0">
                      {children}
                    </h3>
                  ),
                  // Custom styling for code blocks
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
                  // Custom styling for blockquotes
                  blockquote: ({ children }) => (
                    <blockquote className="border-l-4 border-[var(--border)] pl-4 my-2 italic text-[var(--text-secondary)]">
                      {children}
                    </blockquote>
                  ),
                  // Custom styling for strong/bold text
                  strong: ({ children }) => (
                    <strong className="font-semibold text-[var(--text-primary)]">
                      {children}
                    </strong>
                  ),
                  // Custom styling for emphasis/italic text
                  em: ({ children }) => (
                    <em className="italic">
                      {children}
                    </em>
                  )
                }}
              >
                {message.content}
              </ReactMarkdown>
              </div>
            )}

            {/* Streaming indicator - just show dots without text */}
            {!isUser && isStreaming && message.content.length === 0 && (
              <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            )}

            {/* Cursor for streaming text */}
            {!isUser && isStreaming && message.content.length > 0 && (
              <span className="inline-block w-2 h-4 bg-[var(--text-secondary)] animate-pulse ml-1"></span>
            )}
          </div>
          
          {!isUser && (
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-[var(--border)]">
              <span className="text-xs text-[var(--text-secondary)]">
                {formatTimestamp(message.timestamp)}
              </span>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                title="Copy message"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
          )}
        </div>
        
        {isUser && (
          <div className="text-xs text-[var(--text-secondary)] mt-1 text-right">
            {formatTimestamp(message.timestamp)}
          </div>
        )}
      </div>
      
      {isUser && (
        <div className="flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--muted)] to-[var(--border)] flex items-center justify-center shadow-soft">
            <User className="w-4 h-4 text-[var(--text-secondary)]" />
          </div>
        </div>
      )}
    </div>
  );
}
