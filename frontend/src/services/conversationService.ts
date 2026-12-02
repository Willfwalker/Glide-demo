import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDocs,
  query,
  where,
  limit,
  Timestamp,
  arrayUnion,
  deleteDoc,
  increment
} from 'firebase/firestore';
import { db } from '../config/firebase';

export interface ImageAttachment {
  data: string; // base64 encoded image data
  mimeType: string; // e.g., 'image/png', 'image/jpeg'
  name?: string; // original filename
  size?: number; // file size in bytes
  isAutoCapture?: boolean; // true if this is an auto-captured screenshot (hidden from UI)
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: ImageAttachment[];
  timestamp: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  messages: ConversationMessage[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
  messageCount: number;
}

const CONVERSATIONS_COLLECTION = 'learningAssistantConversations';

/**
 * Create a new conversation
 */
export async function createConversation(
  userId: string,
  title: string,
  firstMessage?: ConversationMessage
): Promise<string> {
  const conversationData = {
    userId,
    title,
    messages: firstMessage ? [firstMessage] : [],
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    messageCount: firstMessage ? 1 : 0
  };

  const docRef = await addDoc(collection(db, CONVERSATIONS_COLLECTION), conversationData);
  return docRef.id;
}

/**
 * Add a message to an existing conversation
 */
export async function addMessageToConversation(
  conversationId: string,
  message: ConversationMessage
): Promise<void> {
  const conversationRef = doc(db, CONVERSATIONS_COLLECTION, conversationId);

  await updateDoc(conversationRef, {
    messages: arrayUnion(message),
    updatedAt: Timestamp.now(),
    messageCount: increment(1)
  });

}

/**
 * Get all conversations for a user
 */
export async function getUserConversations(userId: string): Promise<Conversation[]> {
  const q = query(
    collection(db, CONVERSATIONS_COLLECTION),
    where('userId', '==', userId),
    limit(50) // Limit to last 50 conversations
  );

  const querySnapshot = await getDocs(q);
  const conversations: Conversation[] = [];

  querySnapshot.forEach((doc) => {
    conversations.push({
      id: doc.id,
      ...doc.data()
    } as Conversation);
  });

  // Sort by updatedAt in client instead of in query
  conversations.sort((a, b) => {
    const timeA = a.updatedAt?.toMillis() || 0;
    const timeB = b.updatedAt?.toMillis() || 0;
    return timeB - timeA; // desc order
  });

  return conversations;
}

/**
 * Delete a conversation
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  await deleteDoc(doc(db, CONVERSATIONS_COLLECTION, conversationId));
}

/**
 * Update conversation title
 */
export async function updateConversationTitle(
  conversationId: string,
  newTitle: string
): Promise<void> {
  const conversationRef = doc(db, CONVERSATIONS_COLLECTION, conversationId);

  await updateDoc(conversationRef, {
    title: newTitle,
    updatedAt: Timestamp.now()
  });

}

/**
 * Generate a title from the first user message
 */
export function generateConversationTitle(firstMessage: string): string {
  // Take first 50 characters or first sentence
  const truncated = firstMessage.slice(0, 50);
  const firstSentence = truncated.split(/[.!?]/)[0];
  return firstSentence.trim() || 'New Conversation';
}
