'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Header } from '../../components/Header';
import {
  getConversations,
  getConversation,
  addMessage,
  createConversation,
  searchRecipients,
  uploadMessageAttachment,
  type CanvasConversation,
  type CanvasMessage,
  type Recipient
} from '../../services/canvasMessagesService';
import { ArrowLeft, Send, Plus, X, Search, Loader2, Paperclip } from 'lucide-react';
import DOMPurify from 'dompurify';

type Scope = 'inbox' | 'sent' | 'archived';

export default function MessagesPage() {
  const { user } = useAuth() as { user: { uid: string } | null };

  const [conversations, setConversations] = useState<CanvasConversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<CanvasConversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [scope, setScope] = useState<Scope>('inbox');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  // Compose state
  const [composeRecipients, setComposeRecipients] = useState<Recipient[]>([]);
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [recipientResults, setRecipientResults] = useState<Recipient[]>([]);
  const [searchingRecipients, setSearchingRecipients] = useState(false);
  const [composeSending, setComposeSending] = useState(false);
  const [composeFiles, setComposeFiles] = useState<File[]>([]);
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const composeFileRef = useRef<HTMLInputElement>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getConversations(scope);
      setConversations(data);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedConversation?.messages]);

  const selectConversation = async (conv: CanvasConversation) => {
    setDetailLoading(true);
    setMobileShowThread(true);
    try {
      const detail = await getConversation(conv.id);
      setSelectedConversation(detail);
    } catch (error) {
      console.error('Failed to load conversation:', error);
    } finally {
      setDetailLoading(false);
    }
  };

  const uploadFiles = async (files: File[]): Promise<number[]> => {
    const ids: number[] = [];
    for (const file of files) {
      const result = await uploadMessageAttachment(file);
      ids.push(result.file_id);
    }
    return ids;
  };

  const handleReply = async () => {
    if ((!replyText.trim() && replyFiles.length === 0) || !selectedConversation || sending) return;
    setSending(true);
    try {
      let attachmentIds: number[] | undefined;
      if (replyFiles.length > 0) {
        setUploadingFiles(true);
        attachmentIds = await uploadFiles(replyFiles);
        setUploadingFiles(false);
      }
      await addMessage(selectedConversation.id, replyText || ' ', attachmentIds);
      setReplyText('');
      setReplyFiles([]);
      const detail = await getConversation(selectedConversation.id);
      setSelectedConversation(detail);
    } catch (error) {
      console.error('Failed to send reply:', error);
      setUploadingFiles(false);
    } finally {
      setSending(false);
    }
  };

  const handleRecipientSearch = useCallback(async (query: string) => {
    setRecipientSearch(query);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (!query.trim()) {
      setRecipientResults([]);
      return;
    }
    searchTimeoutRef.current = setTimeout(async () => {
      setSearchingRecipients(true);
      try {
        const results = await searchRecipients(query);
        setRecipientResults(Array.isArray(results) ? results : []);
      } catch {
        setRecipientResults([]);
      } finally {
        setSearchingRecipients(false);
      }
    }, 300);
  }, []);

  const addRecipient = (r: Recipient) => {
    if (!composeRecipients.find(cr => cr.id === r.id)) {
      setComposeRecipients([...composeRecipients, r]);
    }
    setRecipientSearch('');
    setRecipientResults([]);
  };

  const removeRecipient = (id: string) => {
    setComposeRecipients(composeRecipients.filter(r => r.id !== id));
  };

  const handleComposeSend = async () => {
    if (!composeRecipients.length || (!composeBody.trim() && composeFiles.length === 0) || composeSending) return;
    setComposeSending(true);
    try {
      let attachmentIds: number[] | undefined;
      if (composeFiles.length > 0) {
        setUploadingFiles(true);
        attachmentIds = await uploadFiles(composeFiles);
        setUploadingFiles(false);
      }
      await createConversation({
        recipients: composeRecipients.map(r => r.id),
        body: composeBody || ' ',
        subject: composeSubject || undefined,
        group_conversation: composeRecipients.length > 1,
        attachment_ids: attachmentIds
      });
      setShowCompose(false);
      setComposeRecipients([]);
      setComposeSubject('');
      setComposeBody('');
      setComposeFiles([]);
      loadConversations();
    } catch (error) {
      console.error('Failed to send message:', error);
      setUploadingFiles(false);
    } finally {
      setComposeSending(false);
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: 'short' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getCurrentUserId = (): number | null => {
    if (!selectedConversation) return null;
    const audience = selectedConversation.audience || [];
    const me = selectedConversation.participants?.find(p => !audience.includes(p.id));
    return me?.id ?? null;
  };

  const isMyMessage = (authorId: number): boolean => {
    const myId = getCurrentUserId();
    return myId !== null && myId === authorId;
  };

  const getParticipantName = (authorId: number): string => {
    const participant = selectedConversation?.participants?.find(p => p.id === authorId);
    return participant?.name || 'Unknown';
  };

  const getParticipantAvatar = (authorId: number): string | undefined => {
    return selectedConversation?.participants?.find(p => p.id === authorId)?.avatar_url;
  };

  // DOMPurify is used here to sanitize Canvas HTML message bodies before rendering.
  // Canvas returns HTML-formatted messages that must be sanitized to prevent XSS.
  const sanitizeHTML = (html: string) => {
    return { __html: DOMPurify.sanitize(html) };
  };

  return (
    <div className="min-h-screen bg-[var(--white-grey)]">
      <Header title="Messages" />
      <div className="flex h-[calc(100vh-64px)]">
        {/* Left Panel - Conversation List */}
        <div className={`w-full md:w-[360px] lg:w-[400px] border-r border-[var(--nav-border)] flex flex-col bg-[var(--white-grey)] ${mobileShowThread ? 'hidden md:flex' : 'flex'}`}>
          {/* Scope Tabs + Compose */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--nav-border)]">
            <div className="flex gap-1">
              {(['inbox', 'sent', 'archived'] as Scope[]).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setScope(s); setSelectedConversation(null); }}
                  className={`px-3 py-1.5 text-sm rounded-md capitalize cursor-pointer transition-colors ${
                    scope === s
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--hover-bg)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowCompose(true)}
              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-[var(--glide-blue)] text-white rounded-md hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Compose</span>
            </button>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--text-secondary)]" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-[var(--text-secondary)]">
                <p className="text-sm">No conversations</p>
              </div>
            ) : (
              conversations.map(conv => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv)}
                  className={`w-full text-left px-4 py-3 border-b border-[var(--nav-border)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer ${
                    selectedConversation?.id === conv.id ? 'bg-[var(--hover-bg)]' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {conv.workflow_state === 'unread' && (
                      <span className="mt-2 w-2 h-2 rounded-full bg-[var(--glide-blue)] flex-shrink-0" />
                    )}
                    {/* Participant avatar - matching People tab pattern */}
                    {conv.participants?.[0]?.avatar_url ? (
                      <img src={conv.participants[0].avatar_url} alt="" className="w-9 h-9 rounded-full object-cover ring-2 ring-[var(--border)] flex-shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[var(--glide-blue)] flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                        {(conv.participants?.[0]?.name || '?').charAt(0)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {conv.participants?.map(p => p.name).join(', ') || 'Unknown'}
                        </p>
                        <span className="text-xs text-[var(--text-secondary)] flex-shrink-0">
                          {conv.last_message_at ? formatTime(conv.last_message_at) : ''}
                        </span>
                      </div>
                      {conv.subject && (
                        <p className="text-sm text-[var(--text-primary)] truncate">{conv.subject}</p>
                      )}
                      <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                        {conv.last_message?.replace(/<[^>]*>/g, '') || ''}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Panel - Message Thread */}
        <div className={`flex-1 flex flex-col bg-[var(--white-grey)] ${!mobileShowThread ? 'hidden md:flex' : 'flex'}`}>
          {selectedConversation ? (
            <>
              {/* Thread Header */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--nav-border)]">
                <button
                  type="button"
                  onClick={() => { setMobileShowThread(false); setSelectedConversation(null); }}
                  className="md:hidden p-1 cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5 text-[var(--text-secondary)]" />
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {selectedConversation.subject || 'No Subject'}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {selectedConversation.participants?.map(p => p.name).join(', ')}
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {detailLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--text-secondary)]" />
                  </div>
                ) : (
                  [...(selectedConversation.messages || [])].reverse().map((msg: CanvasMessage) => {
                    const isMine = isMyMessage(msg.author_id);
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        {/* Avatar - only show for others, matching People tab pattern */}
                        {!isMine && (
                          getParticipantAvatar(msg.author_id) ? (
                            <img src={getParticipantAvatar(msg.author_id)} alt="" className="w-8 h-8 rounded-full object-cover ring-2 ring-[var(--border)] flex-shrink-0 self-end mr-2" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[var(--glide-blue)] flex items-center justify-center text-white text-sm font-medium flex-shrink-0 self-end mr-2">
                              {getParticipantName(msg.author_id).charAt(0)}
                            </div>
                          )
                        )}
                        <div className="max-w-xs lg:max-w-md">
                          {/* Author and timestamp */}
                          <div className={`text-xs text-[var(--text-tertiary)] mb-1 ${isMine ? 'text-right' : 'text-left'}`}>
                            {getParticipantName(msg.author_id)} &bull; {new Date(msg.created_at).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </div>
                          {/* Message bubble */}
                          <div className={`rounded-lg p-3 ${
                            isMine
                              ? 'bg-[var(--glide-blue)] text-white'
                              : 'bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)]'
                          }`}>
                            {/* Body is sanitized with DOMPurify above */}
                            <div
                              className={`text-sm leading-relaxed prose prose-sm max-w-none ${isMine ? '[&_a]:text-white [&_a]:underline' : '[&_a]:text-[var(--glide-blue)] [&_a]:underline'}`}
                              dangerouslySetInnerHTML={sanitizeHTML(msg.body)}
                            />
                            {msg.attachments && (msg.attachments as { id: number; display_name?: string; filename?: string; url?: string }[]).length > 0 && (
                              <div className="mt-2 space-y-1">
                                {(msg.attachments as { id: number; display_name?: string; filename?: string; url?: string }[]).map(att => (
                                  <a
                                    key={att.id}
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`flex items-center gap-1.5 text-xs underline ${isMine ? 'text-white/90' : 'text-[var(--glide-blue)]'}`}
                                  >
                                    <Paperclip className="h-3 w-3 flex-shrink-0" />
                                    {att.display_name || att.filename || 'Attachment'}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Input */}
              <div className="border-t border-[var(--nav-border)] px-4 py-3">
                {replyFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {replyFiles.map((file, i) => (
                      <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--hover-bg)] text-xs text-[var(--text-primary)]">
                        <Paperclip className="h-3 w-3" />
                        <span className="max-w-[150px] truncate">{file.name}</span>
                        <button type="button" onClick={() => setReplyFiles(replyFiles.filter((_, j) => j !== i))} className="cursor-pointer">
                          <X className="h-3 w-3 text-[var(--text-secondary)]" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    ref={replyFileRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={e => {
                      if (e.target.files) {
                        setReplyFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => replyFileRef.current?.click()}
                    className="flex items-center justify-center h-10 w-10 self-end rounded-md border border-[var(--nav-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
                    title="Attach files"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <textarea
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleReply();
                      }
                    }}
                    placeholder="Type a reply..."
                    rows={2}
                    className="flex-1 resize-none rounded-md border border-[var(--nav-border)] bg-[var(--white-grey)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                  />
                  <button
                    type="button"
                    onClick={handleReply}
                    disabled={(!replyText.trim() && replyFiles.length === 0) || sending}
                    className="flex items-center justify-center h-10 w-10 self-end rounded-md bg-[var(--glide-blue)] text-white disabled:opacity-50 hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </div>
                {uploadingFiles && (
                  <p className="text-xs text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" /> Uploading attachments...
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[var(--text-secondary)]">
              <p className="text-sm">Select a conversation to view messages</p>
            </div>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
          <div className="bg-[var(--white-grey)] rounded-lg shadow-xl w-full max-w-lg mx-4">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--nav-border)]">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">New Message</h2>
              <button type="button" onClick={() => setShowCompose(false)} className="p-1 cursor-pointer">
                <X className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {/* Recipients */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">To</label>
                <div className="flex flex-wrap gap-1 mb-1">
                  {composeRecipients.map(r => (
                    <span key={r.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--glide-blue)]/10 text-[var(--glide-blue)] text-xs">
                      {r.name}
                      <button type="button" onClick={() => removeRecipient(r.id)} className="cursor-pointer">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="relative">
                  <div className="flex items-center gap-2 border border-[var(--nav-border)] rounded-md px-3 py-2">
                    <Search className="h-4 w-4 text-[var(--text-secondary)]" />
                    <input
                      type="text"
                      value={recipientSearch}
                      onChange={e => handleRecipientSearch(e.target.value)}
                      placeholder="Search people..."
                      className="flex-1 text-sm bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                    />
                    {searchingRecipients && <Loader2 className="h-4 w-4 animate-spin text-[var(--text-secondary)]" />}
                  </div>
                  {recipientResults.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-[var(--white-grey)] border border-[var(--nav-border)] rounded-md shadow-lg max-h-40 overflow-y-auto">
                      {recipientResults.map(r => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => addRecipient(r)}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--hover-bg)] cursor-pointer text-[var(--text-primary)]"
                        >
                          {r.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Subject</label>
                <input
                  type="text"
                  value={composeSubject}
                  onChange={e => setComposeSubject(e.target.value)}
                  placeholder="Optional subject"
                  className="w-full border border-[var(--nav-border)] rounded-md px-3 py-2 text-sm bg-[var(--white-grey)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Message</label>
                <textarea
                  value={composeBody}
                  onChange={e => setComposeBody(e.target.value)}
                  placeholder="Write your message..."
                  rows={5}
                  className="w-full resize-none border border-[var(--nav-border)] rounded-md px-3 py-2 text-sm bg-[var(--white-grey)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                />
              </div>

              {/* Attachments */}
              <div>
                <input
                  ref={composeFileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={e => {
                    if (e.target.files) {
                      setComposeFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => composeFileRef.current?.click()}
                  className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <Paperclip className="h-4 w-4" />
                  Attach files
                </button>
                {composeFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {composeFiles.map((file, i) => (
                      <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--hover-bg)] text-xs text-[var(--text-primary)]">
                        <Paperclip className="h-3 w-3" />
                        <span className="max-w-[180px] truncate">{file.name}</span>
                        <button type="button" onClick={() => setComposeFiles(composeFiles.filter((_, j) => j !== i))} className="cursor-pointer">
                          <X className="h-3 w-3 text-[var(--text-secondary)]" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-[var(--nav-border)]">
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleComposeSend}
                disabled={!composeRecipients.length || (!composeBody.trim() && composeFiles.length === 0) || composeSending}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-[var(--glide-blue)] text-white rounded-md disabled:opacity-50 hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
              >
                {composeSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {composeSending && uploadingFiles ? 'Uploading...' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
