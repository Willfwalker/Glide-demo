import { getIdToken, getTestModeHeaders } from './api';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

async function authFetch(url: string, options: RequestInit = {}) {
  const token = await getIdToken();
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...getTestModeHeaders(),
      ...options.headers
    }
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || 'Request failed');
  }
  return result.data;
}

export interface CanvasConversation {
  id: number;
  subject: string;
  workflow_state: string;
  last_message: string;
  last_message_at: string;
  message_count: number;
  participants: { id: number; name: string; avatar_url?: string }[];
  audience: number[];
  messages?: CanvasMessage[];
}

export interface CanvasMessage {
  id: number;
  created_at: string;
  body: string;
  author_id: number;
  participating_user_ids: number[];
  media_comment?: unknown;
  attachments?: unknown[];
}

export interface Recipient {
  id: string;
  name: string;
  avatar_url?: string;
  type?: string;
  user_count?: number;
}

export async function getConversations(scope?: string, filter?: string): Promise<CanvasConversation[]> {
  const params = new URLSearchParams();
  if (scope) params.append('scope', scope);
  if (filter) params.append('filter', filter);
  const qs = params.toString();
  return authFetch(`${API_BASE_URL}/conversations${qs ? `?${qs}` : ''}`);
}

export async function getConversation(id: number): Promise<CanvasConversation> {
  return authFetch(`${API_BASE_URL}/conversations/${id}`);
}

export async function createConversation(data: {
  recipients: string[];
  body: string;
  subject?: string;
  context_code?: string;
  group_conversation?: boolean;
  attachment_ids?: number[];
}): Promise<CanvasConversation[]> {
  return authFetch(`${API_BASE_URL}/conversations`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

export async function addMessage(conversationId: number, body: string, attachmentIds?: number[]): Promise<CanvasConversation> {
  return authFetch(`${API_BASE_URL}/conversations/${conversationId}/add_message`, {
    method: 'POST',
    body: JSON.stringify({ body, attachment_ids: attachmentIds })
  });
}

export async function uploadMessageAttachment(file: File): Promise<{ file_id: number; file_name: string; file_size: number; content_type: string }> {
  const token = await getIdToken();
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/conversations/upload_file`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      ...getTestModeHeaders()
    },
    body: formData
  });

  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || 'Upload failed');
  }
  return result.data;
}

export async function updateConversation(
  conversationId: number,
  data: { workflow_state?: string; starred?: boolean }
): Promise<CanvasConversation> {
  return authFetch(`${API_BASE_URL}/conversations/${conversationId}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
}

export async function getUnreadCount(): Promise<number> {
  const data = await authFetch(`${API_BASE_URL}/conversations/unread_count`);
  return parseInt(data.unread_count, 10) || 0;
}

export async function searchRecipients(query: string, context?: string): Promise<Recipient[]> {
  const params = new URLSearchParams();
  if (query) params.append('search', query);
  if (context) params.append('context', context);
  return authFetch(`${API_BASE_URL}/search/recipients?${params.toString()}`);
}
