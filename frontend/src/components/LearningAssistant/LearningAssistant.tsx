'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { X, Send, Sparkles, ChevronDown, MessageSquare, Trash2, Image as ImageIcon, XCircle } from 'lucide-react';
import { Message, chatWithLearningAssistant, ImageAttachment } from '@/services/learningAssistantService';
// parsePageContext disabled - using API context only
import { /* parsePageContext, */ getPageDescription } from '@/utils/contextParser';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { TokenCostBadge } from '@/components/TokenCostBadge';
import {
  createConversation,
  addMessageToConversation,
  getUserConversations,
  deleteConversation,
  generateConversationTitle,
  Conversation,
  ConversationMessage
} from '@/services/conversationService';
import { trackMessageSent, trackAssistantOpened } from '@/services/learningAssistantAnalytics';
import { generateWelcomeMessage } from '@/utils/welcomeMessageGenerator';
import { assignmentService } from '@/services/assignmentService';
import { getUserTimezone } from '@/utils/dateUtils';
import { useViewportCapture } from '@/hooks/useViewportCapture';
import { CapturedScreenshot } from '@/lib/screenshotCapture';

interface LearningAssistantProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LearningAssistant({
  isOpen,
  onClose
}: LearningAssistantProps) {
  const { user } = useTypedAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [chatbotWidth, setChatbotWidth] = useState(320); // Default 320px (smaller width)
  const [isResizing, setIsResizing] = useState(false);

  // Image upload state
  const [selectedImages, setSelectedImages] = useState<ImageAttachment[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isCapturingScreenshot, setIsCapturingScreenshot] = useState(false);

  // Conversation management state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [isConversationDropdownOpen, setIsConversationDropdownOpen] = useState(false);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatbotRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();

  // Initialize viewport capture hook
  const ENABLE_AUTO_SCREENSHOT = true; // TODO: Connect to user settings
  const { captureScreenshot } = useViewportCapture({
    enabled: ENABLE_AUTO_SCREENSHOT,
    cacheTimeMs: 30000, // 30 seconds
    onError: (error) => console.error('Screenshot capture failed:', error)
  });

  // Load saved chatbot width from localStorage
  useEffect(() => {
    const savedWidth = localStorage.getItem('chatbotWidth');
    if (savedWidth) {
      setChatbotWidth(parseInt(savedWidth, 10));
    }
  }, []);

  // Handle resize start
  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  // Handle resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const newWidth = window.innerWidth - e.clientX;
      // Min width: 320px, Max width: 600px
      if (newWidth >= 320 && newWidth <= 600) {
        setChatbotWidth(newWidth);
        // Update CSS variable for page margin
        document.documentElement.style.setProperty('--chatbot-width', `${newWidth}px`);
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        // Save to localStorage
        localStorage.setItem('chatbotWidth', chatbotWidth.toString());
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, chatbotWidth]);

  // Set initial CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--chatbot-width', `${chatbotWidth}px`);
  }, [chatbotWidth]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // HTML parsing disabled - using API context only
  // Page context for display is no longer needed
  // useEffect(() => {
  //   const timer = setTimeout(() => {
  //     const context = parsePageContext(pathname);
  //     setCurrentPageContext(context);
  //       contentLength: context.content?.length || 0,
  //       hasContent: !!context.content
  //     });
  //   }, 500);
  //
  //   return () => clearTimeout(timer);
  // }, [pathname, isOpen]);

  // Load conversations when chatbot opens
  useEffect(() => {
    if (isOpen && user?.uid) {
      loadConversations();
      // Track that user opened the assistant
      trackAssistantOpened(user.uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user?.uid]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsConversationDropdownOpen(false);
      }
    };

    if (isConversationDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isConversationDropdownOpen]);

  // Load conversations from Firestore
  const loadConversations = async () => {
    if (!user?.uid) return;

    setIsLoadingConversations(true);
    try {
      const userConversations = await getUserConversations(user.uid);
      setConversations(userConversations);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setIsLoadingConversations(false);
    }
  };

  // Helper function to clean message data for Firestore (remove undefined fields)
  const cleanMessageForFirestore = (message: Message): ConversationMessage => {
    const cleaned: ConversationMessage = {
      id: message.id,
      role: message.role,
      content: message.content,
      timestamp: message.timestamp
    };

    // Only add images if they exist and have length > 0
    if (message.images && message.images.length > 0) {
      cleaned.images = message.images;
    }

    return cleaned;
  };

  // Add personalized welcome message on first load based on upcoming assignments
  useEffect(() => {
    const loadWelcomeMessage = async () => {
      if (messages.length === 0 && user?.uid) {
        try {
          // Fetch user's assignments
          const assignments = await assignmentService.getUserAssignments(user.uid, false);

          // Get user's timezone
          const timezone = getUserTimezone();

          // Generate personalized welcome message
          const welcomeContent = generateWelcomeMessage(assignments, timezone);

          setMessages([{
            id: 'welcome',
            role: 'assistant',
            content: welcomeContent,
            timestamp: new Date().toISOString()
          }]);
        } catch (error) {
          console.error('Error generating welcome message:', error);

          // Fallback to generic welcome message
          setMessages([{
            id: 'welcome',
            role: 'assistant',
            content: `Hi! I'm your Learning Assistant. I'm here to help you understand concepts, break down problems, and guide you through your studies.\n\n**I can help you with:**\n- Understanding difficult concepts\n- Breaking down complex problems into steps\n- Study strategies and techniques\n- Reviewing and clarifying course material\n- Analyzing images, diagrams, and screenshots\n\n**Remember:** I'm here to guide you, not to solve homework for you. I'll ask questions that help you think through problems and discover answers yourself.\n\nWhat would you like help with today?`,
            timestamp: new Date().toISOString()
          }]);
        }
      }
    };

    loadWelcomeMessage();
  }, [messages.length, user?.uid]);

  // Process files (used by both file input and drag & drop)
  const processFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;

    setIsLoadingImages(true);

    const validFiles = Array.from(files).filter((file) => {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert(`"${file.name}" is not an image file`);
        return false;
      }

      // Validate file size (max 100MB)
      if (file.size > 100 * 1024 * 1024) {
        alert(`"${file.name}" is larger than 100MB`);
        return false;
      }

      return true;
    });

    if (validFiles.length === 0) {
      setIsLoadingImages(false);
      return;
    }

    try {
      const imagePromises = validFiles.map((file) => {
        return new Promise<{ image: ImageAttachment; preview: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            const base64Data = event.target?.result as string;
            const base64WithoutPrefix = base64Data.split(',')[1]; // Remove data:image/...;base64, prefix

            resolve({
              image: {
                data: base64WithoutPrefix,
                mimeType: file.type,
                name: file.name,
                size: file.size
              },
              preview: base64Data // Keep full data URL for preview
            });
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      });

      const results = await Promise.all(imagePromises);

      setSelectedImages(prev => [...prev, ...results.map(r => r.image)]);
      setImagePreviews(prev => [...prev, ...results.map(r => r.preview)]);
    } catch (error) {
      console.error('Error loading images:', error);
      alert('Failed to load some images. Please try again.');
    } finally {
      setIsLoadingImages(false);
    }
  };

  // Handle image file selection
  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    await processFiles(files);

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle drag and drop events
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX;
    const y = e.clientY;

    // Only set isDragging to false if we're actually leaving the element
    if (x <= rect.left || x >= rect.right || y <= rect.top || y >= rect.bottom) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await processFiles(files);
    }
  };

  // Remove an image from selection
  const handleRemoveImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleSendMessage = async () => {
    if ((!inputMessage.trim() && selectedImages.length === 0) || isStreaming) return;

    // Capture viewport screenshot (hidden from user)
    let viewportScreenshot: CapturedScreenshot | null = null;
    try {
      setIsCapturingScreenshot(true);
      viewportScreenshot = await captureScreenshot();
    } catch (error) {
      console.error('Screenshot capture failed, continuing without it:', error);
    } finally {
      setIsCapturingScreenshot(false);
    }

    // Merge manual uploads + viewport screenshot
    const allImages: ImageAttachment[] = [...selectedImages];
    if (viewportScreenshot) {
      allImages.push({
        data: viewportScreenshot.data,
        mimeType: viewportScreenshot.mimeType,
        name: 'viewport-screenshot.jpg',
        size: viewportScreenshot.size,
        isAutoCapture: true // Mark as auto-captured to hide from UI
      });
    }

    const userMessage: Message = {
      id: `msg_${Date.now()}_user`,
      role: 'user',
      content: inputMessage.trim() || '(Image sent)',
      images: allImages.length > 0 ? allImages : undefined,
      timestamp: new Date().toISOString()
    };

    // Add user message
    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    // Clear selected images (viewport screenshot is auto-captured, not cached in state)
    const imagesToSend = allImages.length > 0 ? [...allImages] : null;
    setSelectedImages([]);
    setImagePreviews([]);

    // Create placeholder for assistant message
    const assistantMessageId = `msg_${Date.now()}_assistant`;
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, assistantMessage]);
    setIsStreaming(true);
    setStreamingMessageId(assistantMessageId);

    // ========================================
    // HTML PARSING DISABLED - Using API context only
    // Backend fetches student context (assignments/courses) automatically
    // ========================================
    // const pageContext = parsePageContext(pathname);
    // setCurrentPageContext(pageContext);
    //
    //   hasContext: !!pageContext?.content,
    //   route: pageContext?.route,
    //   contentLength: pageContext?.content?.length || 0,
    //   contentPreview: pageContext?.content?.slice(0, 200) + '...'
    // });


    try {
      await chatWithLearningAssistant(
        userMessage.content,
        messages, // Send conversation history
        null, // pageContext disabled - using API context only
        imagesToSend, // Send images
        // onChunk
        (chunk: string) => {
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: msg.content + chunk }
                : msg
            )
          );
        },
        // onComplete
        async (fullContent: string, usage?: any) => {

          const finalAssistantMessage: Message = {
            id: assistantMessageId,
            role: 'assistant',
            content: fullContent,
            timestamp: new Date().toISOString()
          };

          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? finalAssistantMessage
                : msg
            )
          );
          setIsStreaming(false);
          setStreamingMessageId(null);

          // ========================================
          // Save to Firestore & Track Analytics
          // ========================================
          if (user?.uid) {
            try {
              // Track message sent in analytics with token usage
              await trackMessageSent(user.uid, usage);

              // Create new conversation or add to existing
              if (!currentConversationId) {
                // First message - create new conversation
                const title = generateConversationTitle(userMessage.content);
                const conversationId = await createConversation(
                  user.uid,
                  title,
                  cleanMessageForFirestore(userMessage)
                );
                setCurrentConversationId(conversationId);

                // Add assistant message to the new conversation
                await addMessageToConversation(
                  conversationId,
                  cleanMessageForFirestore(finalAssistantMessage)
                );

                // Reload conversations to show the new one
                await loadConversations();
              } else {
                // Add both messages to existing conversation
                await addMessageToConversation(
                  currentConversationId,
                  cleanMessageForFirestore(userMessage)
                );
                await addMessageToConversation(
                  currentConversationId,
                  cleanMessageForFirestore(finalAssistantMessage)
                );
              }

            } catch (error) {
              console.error('Error saving to Firestore:', error);
              // Don't block the UI if saving fails
            }
          }

        },
        // onError
        (error: string) => {
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: `Sorry, I encountered an error: ${error}\n\nPlease try again.`
                  }
                : msg
            )
          );
          setIsStreaming(false);
          setStreamingMessageId(null);
        }
      );
    } catch (error) {
      console.error('Error sending message:', error);
      setIsStreaming(false);
      setStreamingMessageId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    if (window.confirm('Are you sure you want to clear this conversation?')) {
      setMessages([]);
    }
  };

  // Start a new conversation
  const handleNewConversation = () => {
    setMessages([]);
    setCurrentConversationId(null);
    setIsConversationDropdownOpen(false);
  };

  // Load a previous conversation
  const handleLoadConversation = (conversation: Conversation) => {
    setMessages(conversation.messages as Message[]);
    setCurrentConversationId(conversation.id);
    setIsConversationDropdownOpen(false);
  };

  // Delete a conversation
  const handleDeleteConversation = async (conversationId: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent loading the conversation
    if (window.confirm('Are you sure you want to delete this conversation?')) {
      try {
        await deleteConversation(conversationId);
        // Reload conversations
        await loadConversations();
        // If we deleted the current conversation, start a new one
        if (conversationId === currentConversationId) {
          handleNewConversation();
        }
      } catch (error) {
        console.error('Error deleting conversation:', error);
      }
    }
  };

  if (!isOpen) return null;

  const pageDescription = getPageDescription(pathname);

  return (
    <div
      ref={chatbotRef}
      className={`fixed top-0 h-full bg-[var(--white-grey)] flex flex-col
        w-full sm:w-auto
        left-0 sm:left-auto
        right-0
        ${isResizing ? '' : 'transition-all duration-300'}
      `}
      style={{
        width: window.innerWidth < 640 ? '100%' : `${chatbotWidth}px`,
        boxShadow: '-2px 0 20px rgba(0, 0, 0, 0.04), -8px 0 40px rgba(0, 0, 0, 0.02)',
        zIndex: 40
      }}
    >
      {/* Resize Handle - Left edge (hidden on mobile) */}
      {window.innerWidth >= 640 && (
        <div
          onMouseDown={handleResizeStart}
          className="absolute left-0 top-0 h-full w-4 cursor-col-resize z-10 bg-transparent"
          title="Drag to resize chatbot"
        >
          {/* Visual indicator */}
          <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-1 h-16 bg-[var(--glide-blue)] opacity-30 rounded-full" />
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 glass-effect border-b border-[var(--border)] relative z-10">
        <div className="flex items-center gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">Learning Assistant</h3>
              <TokenCostBadge cost={1} size="sm" />
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{pageDescription}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Conversation History Dropdown */}
          <div className="relative z-50" ref={dropdownRef}>
            <button
              onClick={() => setIsConversationDropdownOpen(!isConversationDropdownOpen)}
              className="p-1.5 hover:bg-[var(--muted)] rounded-lg transition-colors text-[var(--text-secondary)] flex items-center gap-1"
              title="Conversation History"
            >
              <MessageSquare className="w-4 h-4" />
              <ChevronDown className="w-3 h-3" />
            </button>

            {/* Dropdown Menu */}
            {isConversationDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-[var(--card)] rounded-xl border border-[var(--border)] shadow-lifted max-h-96 overflow-y-auto water-scrollbar z-50">
                <div className="p-2">
                  {/* New Conversation Button */}
                  <button
                    onClick={handleNewConversation}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-[var(--muted)] rounded-lg transition-colors flex items-center gap-2 text-[var(--glide-blue)] font-medium"
                  >
                    <Sparkles className="w-4 h-4" />
                    New Conversation
                  </button>

                  {/* Divider */}
                  {conversations.length > 0 && (
                    <div className="my-2 border-t border-[var(--border)]" />
                  )}

                  {/* Conversation List */}
                  {isLoadingConversations ? (
                    <div className="px-3 py-4 text-center text-sm text-[var(--text-secondary)]">
                      Loading...
                    </div>
                  ) : conversations.length === 0 ? (
                    <div className="px-3 py-4 text-center text-sm text-[var(--text-secondary)]">
                      No past conversations
                    </div>
                  ) : (
                    conversations.map((conversation) => (
                      <div
                        key={conversation.id}
                        className={`group px-3 py-2 hover:bg-[var(--muted)] rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
                          conversation.id === currentConversationId ? 'bg-blue-50 border border-blue-200' : ''
                        }`}
                        onClick={() => handleLoadConversation(conversation)}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {conversation.title}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {conversation.messageCount} messages
                          </p>
                        </div>
                        <button
                          onClick={(e) => handleDeleteConversation(conversation.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition-all"
                          title="Delete conversation"
                        >
                          <Trash2 className="w-3 h-3 text-red-600" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[var(--muted)] rounded-lg transition-colors text-[var(--text-secondary)]"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 water-scrollbar" style={{
            background: 'var(--white-grey)'
          }}>
            {messages.map((message, index) => (
              <ChatMessage
                key={message.id}
                message={message}
                isLatest={index === messages.length - 1}
                isStreaming={message.id === streamingMessageId && isStreaming}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div
            className={`p-4 glass-effect border-t border-[var(--border)] relative transition-all ${
              isDragging ? 'bg-blue-50 border-blue-300' : ''
            }`}
            style={{
              boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.03)'
            }}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Drag and drop overlay */}
            {isDragging && (
              <div className="absolute inset-0 bg-blue-100/80 border-2 border-dashed border-blue-400 rounded-lg flex items-center justify-center z-10 pointer-events-none">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 text-blue-500 mx-auto mb-2" />
                  <p className="text-lg font-semibold text-blue-700">Drop images here</p>
                  <p className="text-sm text-blue-600">PNG, JPG, GIF (max 5MB)</p>
                </div>
              </div>
            )}
            {messages.length > 1 && (
              <button
                onClick={handleClearChat}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--glide-blue)] mb-3 transition-colors font-medium"
              >
                Clear conversation
              </button>
            )}
            <div className="space-y-3">
              {/* Image previews */}
              {(imagePreviews.length > 0 || isLoadingImages) && (
                <div className="flex flex-wrap gap-2 mb-2 p-3 bg-[var(--muted)] rounded-lg border border-[var(--border)]">
                  {imagePreviews.map((preview, index) => (
                    <div key={index} className="relative group">
                      <div className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview}
                          alt={selectedImages[index]?.name || `Image ${index + 1}`}
                          className="w-24 h-24 object-cover rounded-lg border-2 border-[var(--border)] shadow-sm"
                        />
                        <button
                          onClick={() => handleRemoveImage(index)}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-md hover:bg-red-600"
                          title="Remove image"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                      {selectedImages[index]?.name && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1 truncate max-w-[96px]" title={selectedImages[index].name}>
                          {selectedImages[index].name}
                        </p>
                      )}
                    </div>
                  ))}

                  {/* Loading indicator */}
                  {isLoadingImages && (
                    <div className="w-24 h-24 rounded-lg border-2 border-dashed border-[var(--border)] bg-[var(--muted)] flex items-center justify-center">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-6 h-6 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-xs text-[var(--text-secondary)]">Loading...</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <textarea
                ref={inputRef}
                value={inputMessage}
                onChange={(e) => {
                  setInputMessage(e.target.value);
                  // Auto-resize textarea
                  if (inputRef.current) {
                    inputRef.current.style.height = 'auto';
                    inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 200)}px`;
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ask me anything about your studies... (You can also drag & drop images here)"
                className="w-full px-4 py-3 border border-[var(--border)] rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]/20 focus:border-[var(--glide-blue)] text-sm transition-all shadow-soft bg-[var(--card)] text-[var(--text-primary)]"
                style={{ minHeight: '80px', maxHeight: '200px' }}
                disabled={isStreaming}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isStreaming || isLoadingImages}
                    className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed relative"
                    title={isLoadingImages ? "Loading images..." : "Attach images"}
                  >
                    {isLoadingImages ? (
                      <div className="w-5 h-5 border-2 border-[var(--text-secondary)] border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <ImageIcon className="w-5 h-5 text-[var(--text-secondary)]" />
                        {selectedImages.length > 0 && (
                          <span className="absolute -top-1 -right-1 bg-[var(--glide-blue)] text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-semibold">
                            {selectedImages.length}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Press Enter to send
                  </p>
                </div>
                <button
                  onClick={handleSendMessage}
                  disabled={(!inputMessage.trim() && selectedImages.length === 0) || isStreaming || isCapturingScreenshot}
                  className="px-6 py-2 bg-[#8b9dc3] text-white rounded-xl hover:bg-[#7a8cb2] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-soft"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                  {isCapturingScreenshot ? 'Capturing...' : 'Send'}
                </button>
              </div>
            </div>
          </div>
    </div>
  );
}
