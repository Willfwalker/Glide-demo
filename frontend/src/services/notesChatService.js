import { getIdToken } from './api';

const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

/**
 * Service for notes chat functionality
 */
export const notesChatService = {
  /**
   * Get available courses for notes chat
   * @returns {Promise<Object>} Response with courses data
   */
  async getAvailableCourses() {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/available-courses`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting available courses for notes chat:', error);
      throw error;
    }
  },

  /**
   * Get documents for a specific course
   * @param {string} courseId - Course ID
   * @returns {Promise<Object>} Response with documents data
   */
  async getCourseDocuments(courseId) {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/course-documents/${courseId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting course documents for notes chat:', error);
      throw error;
    }
  },

  /**
   * Start a new conversation about selected notes
   * @param {Array} documentIds - Array of document IDs
   * @param {string} initialMessage - User's initial message
   * @returns {Promise<Object>} Response with conversation data
   */
  async startConversation(documentIds, initialMessage) {
    try {
      const token = await getIdToken();

      const requestBody = {
        documentIds,
        initialMessage
      };

      console.log('Notes chat request:', {
        url: `${AI_TOOLS_API_URL}/notes-chat/start-conversation`,
        body: requestBody,
        hasToken: !!token
      });

      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/start-conversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Notes chat API error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });
        throw new Error(`HTTP error! status: ${response.status} - ${errorData.error || errorData.details || response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error starting notes conversation:', error);
      throw error;
    }
  },

  /**
   * Continue an existing conversation
   * @param {string} conversationId - Conversation ID
   * @param {string} message - User's new message
   * @returns {Promise<Object>} Response with updated conversation data
   */
  async continueConversation(conversationId, message) {
    try {
      const token = await getIdToken();

      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/conversation/${conversationId}/continue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          message
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error continuing notes conversation:', error);
      throw error;
    }
  },

  /**
   * Start a new conversation with streaming response
   * @param {Array} documentIds - Array of document IDs
   * @param {string} initialMessage - User's initial message
   * @param {Function} onChunk - Callback for each chunk of response
   * @param {Function} onComplete - Callback when response is complete
   * @param {Function} onError - Callback for errors
   * @returns {Promise<void>}
   */
  async startConversationStream(documentIds, initialMessage, onChunk, onComplete, onError, options = {}) {
    try {
      const token = await getIdToken();

      const body = { documentIds, initialMessage };
      if (options.inlineDocuments && options.inlineDocuments.length > 0) {
        body.inlineDocuments = options.inlineDocuments;
      }

      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/start-conversation-stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let chunkBuffer = '';
      let lastFlushTime = Date.now();
      const FLUSH_INTERVAL = 50; // Flush every 50ms for smoother streaming
      let conversationData = null;

      const flushChunks = () => {
        if (chunkBuffer) {
          onChunk(chunkBuffer, null);
          chunkBuffer = '';
          lastFlushTime = Date.now();
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            flushChunks(); // Flush any remaining chunks
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');

          // Keep the last incomplete line in the buffer
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));

                switch (data.type) {
                  case 'start':
                    // Initial message, can be ignored or used for UI feedback
                    break;
                  case 'chunk':
                    // Buffer chunks and flush periodically for smoother rendering
                    chunkBuffer += data.content;
                    const now = Date.now();
                    if (now - lastFlushTime >= FLUSH_INTERVAL) {
                      flushChunks();
                    }
                    break;
                  case 'complete':
                    flushChunks(); // Flush any remaining chunks
                    conversationData = data.conversation;
                    if (onComplete) {
                      onComplete(data.fullContent, data.messageId, conversationData);
                    }
                    return;
                  case 'error':
                    if (onError) {
                      onError(new Error(data.error));
                    }
                    return;
                }
              } catch (parseError) {
                console.warn('Failed to parse SSE data:', line, parseError);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      console.error('Error in streaming start conversation:', error);
      if (onError) {
        onError(error);
      }
    }
  },

  /**
   * Continue an existing conversation with streaming response
   * @param {string} conversationId - Conversation ID
   * @param {string} message - User's new message
   * @param {Function} onChunk - Callback for each chunk of response
   * @param {Function} onComplete - Callback when response is complete
   * @param {Function} onError - Callback for errors
   * @returns {Promise<void>}
   */
  async continueConversationStream(conversationId, message, onChunk, onComplete, onError) {
    try {
      const token = await getIdToken();

      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/conversation/${conversationId}/continue-stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          message
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let chunkBuffer = '';
      let lastFlushTime = Date.now();
      const FLUSH_INTERVAL = 50; // Flush every 50ms for smoother streaming

      const flushChunks = () => {
        if (chunkBuffer) {
          onChunk(chunkBuffer, null);
          chunkBuffer = '';
          lastFlushTime = Date.now();
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            flushChunks(); // Flush any remaining chunks
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');

          // Keep the last incomplete line in the buffer
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));

                switch (data.type) {
                  case 'start':
                    // Initial message, can be ignored or used for UI feedback
                    break;
                  case 'chunk':
                    // Buffer chunks and flush periodically for smoother rendering
                    chunkBuffer += data.content;
                    const now = Date.now();
                    if (now - lastFlushTime >= FLUSH_INTERVAL) {
                      flushChunks();
                    }
                    break;
                  case 'complete':
                    flushChunks(); // Flush any remaining chunks
                    if (onComplete) {
                      onComplete(data.fullContent, data.messageId);
                    }
                    return;
                  case 'error':
                    if (onError) {
                      onError(new Error(data.error));
                    }
                    return;
                }
              } catch (parseError) {
                console.warn('Failed to parse SSE data:', line, parseError);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      console.error('Error in streaming conversation:', error);
      if (onError) {
        onError(error);
      }
    }
  },

  /**
   * Get conversation history
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object>} Response with conversation data
   */
  async getConversation(conversationId) {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/conversation/${conversationId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting notes conversation:', error);
      throw error;
    }
  },

  /**
   * Get all conversations for the current user
   * @returns {Promise<Object>} Response with conversations data
   */
  async getUserConversations() {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/conversations`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting user notes conversations:', error);
      throw error;
    }
  },

  /**
   * Delete a conversation
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<Object>} Response with success status
   */
  async deleteConversation(conversationId) {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/notes-chat/conversation/${conversationId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error deleting notes conversation:', error);
      throw error;
    }
  }
};

export default notesChatService;
