import { getIdToken } from './api';

const AI_TOOLS_API_URL = process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api';

export interface ImageAttachment {
  data: string; // base64 encoded image data
  mimeType: string; // e.g., 'image/png', 'image/jpeg'
  name?: string; // original filename
  size?: number; // file size in bytes
  isAutoCapture?: boolean; // true if this is an auto-captured screenshot (hidden from UI)
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: ImageAttachment[];
  timestamp: string;
}

export interface PageContext {
  route: string;
  content?: string;
  courseName?: string;
  courseId?: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/**
 * Chat with the learning assistant (streaming)
 * @param message - User's message
 * @param conversationHistory - Previous messages
 * @param pageContext - Deprecated - backend now fetches student context automatically
 * @param images - Optional array of images to send with the message
 * @param onChunk - Callback for each streamed chunk
 * @param onComplete - Callback when streaming is complete (receives full content and token usage)
 * @param onError - Callback for errors
 * @returns Promise that resolves when streaming is complete
 */
export async function chatWithLearningAssistant(
  message: string,
  conversationHistory: Message[],
  pageContext: PageContext | null,
  images: ImageAttachment[] | null,
  onChunk: (chunk: string) => void,
  onComplete: (fullContent: string, usage?: TokenUsage) => void,
  onError: (error: string) => void
): Promise<void> {
  try {
    const token = await getIdToken();

    const response = await fetch(`${AI_TOOLS_API_URL}/learning-assistant/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        message,
        conversationHistory,
        images: images || undefined
        // pageContext removed - backend now fetches student context (assignments/courses) automatically
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!response.body) {
      throw new Error('No response body');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));

            switch (data.type) {
              case 'start':
                // Stream started
                break;

              case 'chunk':
                onChunk(data.content);
                fullContent += data.content;
                break;

              case 'complete':
                onComplete(fullContent, data.usage);
                break;

              case 'error':
                console.error('Learning assistant error:', data.error);
                onError(data.error);
                break;
            }
          } catch (error) {
            console.error('Error parsing SSE data:', error);
          }
        }
      }
    }
  } catch (error: any) {
    console.error('Error in learning assistant chat:', error);
    onError(error.message || 'Failed to connect to learning assistant');
  }
}

/**
 * Health check for learning assistant API
 */
export async function checkLearningAssistantHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${AI_TOOLS_API_URL}/learning-assistant/health`);
    const data = await response.json();
    return data.success;
  } catch (error) {
    console.error('Learning assistant health check failed:', error);
    return false;
  }
}
