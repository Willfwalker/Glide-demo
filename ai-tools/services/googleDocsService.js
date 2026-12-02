const axios = require('axios');

/**
 * Google Docs Service for AI Tools
 * Handles fetching Google Docs content from the expressjs-backend service
 */
class GoogleDocsService {
  constructor() {
    this.backendUrl = process.env.EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
  }

  /**
   * Fetch Google Docs content from the expressjs-backend service
   * @param {string} uid - User ID
   * @param {string} documentId - Google Document ID
   * @param {string} firebaseIdToken - Firebase ID token for authentication
   * @returns {Promise<string>} Document content as plain text
   */
  async getDocumentContent(uid, documentId, firebaseIdToken) {
    try {
      console.log(`[GoogleDocsService] Fetching Google Docs content for document: ${documentId}, user: ${uid}`);
      console.log(`[GoogleDocsService] Backend URL: ${this.backendUrl}`);
      console.log(`[GoogleDocsService] Firebase ID token present: ${!!firebaseIdToken}`);

      if (!firebaseIdToken) {
        throw new Error('Firebase ID token is required for authentication');
      }

      const url = `${this.backendUrl}/api/document-analyzer/documents/${documentId}/content`;
      console.log(`[GoogleDocsService] Making request to: ${url}`);

      const response = await axios.get(url, {
        headers: {
          'Authorization': `Bearer ${firebaseIdToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000 // 30 second timeout
      });

      console.log(`[GoogleDocsService] Response status: ${response.status}`);
      console.log(`[GoogleDocsService] Response data keys:`, Object.keys(response.data || {}));

      if (response.data && response.data.success) {
        console.log(`[GoogleDocsService] Successfully fetched ${response.data.content.length} characters from Google Docs API`);
        return response.data.content;
      } else if (response.data && response.data.requiresAuth) {
        console.log(`[GoogleDocsService] Google OAuth authentication required`);
        throw new Error('Google OAuth required. Please authenticate with Google first.');
      } else {
        throw new Error(response.data?.error || 'Failed to fetch document content');
      }
    } catch (error) {
      console.error(`[GoogleDocsService] Error fetching Google Docs content for ${documentId}:`, error.message);

      // Handle specific error cases
      if (error.response) {
        console.error(`[GoogleDocsService] HTTP error ${error.response.status}:`, error.response.data);

        // Check for Google OAuth authentication errors
        if (error.response.status === 401 && error.response.data?.requiresAuth) {
          console.log(`[GoogleDocsService] Google OAuth authentication required for user ${uid}`);
          throw new Error('Google OAuth required. Please authenticate with Google first.');
        }

        // Propagate the backend error message
        if (error.response.data?.error) {
          throw new Error(error.response.data.error);
        }
      }

      // Handle network/connection errors
      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        console.error(`[GoogleDocsService] Backend service unavailable:`, error.message);
        throw new Error('Document service is temporarily unavailable. Please try again later.');
      }

      throw new Error(`Failed to fetch document content: ${error.message}`);
    }
  }

  /**
   * Batch fetch Google Docs content for multiple documents
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of Google Document IDs
   * @param {string} authToken - User's auth token
   * @returns {Promise<Map<string, string>>} Map of document ID to content
   */
  async batchGetDocumentContents(uid, documentIds, authToken) {
    try {
      console.log(`Batch fetching Google Docs content for ${documentIds.length} documents`);
      
      const contentMap = new Map();
      
      // Fetch documents in parallel with a reasonable concurrency limit
      const concurrencyLimit = 5;
      const chunks = [];
      
      for (let i = 0; i < documentIds.length; i += concurrencyLimit) {
        chunks.push(documentIds.slice(i, i + concurrencyLimit));
      }
      
      for (const chunk of chunks) {
        const promises = chunk.map(async (docId) => {
          try {
            const content = await this.getDocumentContent(uid, docId, authToken);
            return { docId, content };
          } catch (error) {
            console.warn(`Failed to fetch content for document ${docId}:`, error.message);
            return { docId, content: null };
          }
        });
        
        const results = await Promise.all(promises);
        results.forEach(({ docId, content }) => {
          if (content !== null) {
            contentMap.set(docId, content);
          }
        });
      }
      
      console.log(`Successfully fetched content for ${contentMap.size} out of ${documentIds.length} documents`);
      return contentMap;
    } catch (error) {
      console.error('Error in batch fetch Google Docs content:', error.message);
      throw error;
    }
  }

  /**
   * Create a new Google Document
   * @param {string} uid - User ID
   * @param {string} courseId - Course ID
   * @param {string} title - Document title
   * @param {string} firebaseIdToken - Firebase ID token for authentication
   * @returns {Promise<Object>} Document creation result
   */
  async createDocument(uid, courseId, title, firebaseIdToken) {
    try {
      console.log(`[GoogleDocsService] Creating Google Doc for course: ${courseId}, title: ${title}, user: ${uid}`);
      console.log(`[GoogleDocsService] Backend URL: ${this.backendUrl}`);
      console.log(`[GoogleDocsService] Firebase ID token present: ${!!firebaseIdToken}`);

      if (!firebaseIdToken) {
        throw new Error('Firebase ID token is required for authentication');
      }

      const url = `${this.backendUrl}/api/google/docs/generic`;
      console.log(`[GoogleDocsService] Making request to: ${url}`);

      const response = await axios.post(url, {
        courseId,
        title
      }, {
        headers: {
          'Authorization': `Bearer ${firebaseIdToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000 // 30 second timeout
      });

      console.log(`[GoogleDocsService] Response status: ${response.status}`);
      console.log(`[GoogleDocsService] Response data keys:`, Object.keys(response.data || {}));

      if (response.data && response.data.success) {
        console.log(`[GoogleDocsService] Successfully created Google Doc: ${response.data.documentId}`);
        return response.data;
      } else if (response.data && response.data.requiresAuth) {
        console.log(`[GoogleDocsService] Google OAuth authentication required`);
        throw new Error('Google OAuth required. Please authenticate with Google first.');
      } else {
        throw new Error(response.data?.error || 'Failed to create document');
      }
    } catch (error) {
      console.error(`[GoogleDocsService] Error creating Google Doc:`, error.message);

      if (error.response) {
        console.error(`[GoogleDocsService] Response status: ${error.response.status}`);
        console.error(`[GoogleDocsService] Response data:`, error.response.data);

        if (error.response.status === 401) {
          throw new Error('Authentication required. Please log in again.');
        } else if (error.response.status === 403) {
          throw new Error('Google OAuth required. Please authenticate with Google first.');
        } else if (error.response.data?.error) {
          throw new Error(error.response.data.error);
        }
      }

      throw error;
    }
  }
}

module.exports = new GoogleDocsService();
