import { getIdToken } from './api';

const BACKEND_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

/**
 * Google Docs Service
 * Handles Google Docs operations including drafts management
 */
export const googleDocsService = {
  /**
   * Get drafts for a specific assignment
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object>} Drafts data
   */
  async getAssignmentDrafts(assignmentId) {
    try {
      
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await fetch(`${BACKEND_URL}/api/google/docs/drafts/${assignmentId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        // Handle specific error cases
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in again.');
        } else if (response.status === 404) {
          // Assignment not found, return empty drafts
          return { success: true, drafts: [], count: 0 };
        } else {
          throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`);
        }
      }

      const data = await response.json();

      // Ensure the response has the expected structure
      return {
        success: true,
        drafts: data.drafts || [],
        count: data.count || 0,
        ...data
      };
    } catch (error) {
      console.error('Error fetching assignment drafts:', error);
      throw error;
    }
  },

  /**
   * Create assignment document
   * @param {string} assignmentId - Assignment ID
   * @param {string} format - Document format (MLA, APA, Chicago)
   * @returns {Promise<Object>} Document creation result
   */
  async createAssignmentDocument(assignmentId, format) {
    try {
      
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await fetch(`${BACKEND_URL}/api/google/docs/assignment`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          assignmentId,
          format
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      return data;
    } catch (error) {
      console.error('Error creating assignment document:', error);
      throw error;
    }
  },

  /**
   * Format file size for display
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },

  /**
   * Format date for display
   * @param {string|Date} date - Date to format
   * @returns {string} Formatted date
   */
  formatDate(date) {
    if (!date) return 'Unknown date';
    
    try {
      const dateObj = typeof date === 'string' ? new Date(date) : date;
      return dateObj.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Invalid date';
    }
  },

  /**
   * Get document type display name
   * @param {string} type - Document type
   * @param {string} format - Document format
   * @returns {string} Display name
   */
  getDocumentTypeDisplay(type, format) {
    if (type === 'assignment' && format) {
      return `${format} Essay`;
    }
    
    const typeMap = {
      'assignment': 'Assignment',
      'outline': 'Outline',
      'notes': 'Notes',
      'lecture_notes': 'Lecture Notes',
      'math_notes': 'Math Notes',
      'guided_notes': 'Guided Notes',
      'timeline': 'Timeline'
    };
    
    return typeMap[type] || 'Document';
  },

  /**
   * Get status color for draft status
   * @param {string} status - Draft status
   * @returns {string} CSS color class
   */
  getStatusColor(status) {
    const colorMap = {
      'available': 'text-green-600',
      'deleted': 'text-red-600',
      'unknown': 'text-yellow-600'
    };
    
    return colorMap[status] || 'text-gray-600';
  },

  /**
   * Get status icon for draft status
   * @param {string} status - Draft status
   * @returns {string} Icon name or emoji
   */
  getStatusIcon(status) {
    const iconMap = {
      'available': '✓',
      'deleted': '✗',
      'unknown': '?'
    };

    return iconMap[status] || '•';
  },

  /**
   * Create a generic document
   * @param {string} courseId - Course ID
   * @param {string} title - Document title
   * @returns {Promise<Object>} Document creation result
   */
  async createGenericDocument(courseId, title) {
    try {

      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await fetch(`${BACKEND_URL}/api/google/docs/generic`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          courseId,
          title
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to create document');
      }

      return result;
    } catch (error) {
      console.error('Error creating generic document:', error);
      throw error;
    }
  },

  /**
   * Create a generic document using AI tools API
   * @param {string} courseId - Course ID
   * @param {string} title - Document title
   * @returns {Promise<Object>} Document creation result
   */
  async createGenericDocumentAITools(courseId, title) {
    try {

      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await fetch(`${AI_TOOLS_API_URL}/document-selection/create-document`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          courseId,
          title
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        // Handle authentication errors - same pattern as createNotesDocument
        if (errorData.requiresAuth || response.status === 403) {

          // Get auth URL from Express.js backend
          const authUrlResponse = await fetch(`${BACKEND_URL}/api/google/auth-url`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });

          if (authUrlResponse.ok) {
            const authData = await authUrlResponse.json();
            const authUrl = authData.authUrl;

            if (authUrl) {
              // Open the auth URL in a new window
              window.open(authUrl, '_blank', 'width=800,height=600');

              // Throw a special error that can be handled by the caller
              throw {
                isGoogleAuthError: true,
                message: 'Google authentication required. Please complete the authentication in the popup window and try again.',
                authUrl: authUrl,
                requiresRetry: true
              };
            }
          } else {
            throw new Error('Failed to get auth URL from Express.js backend');
          }
        }

        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        if (result.requiresAuth) {

          // Get auth URL from Express.js backend
          const authUrlResponse = await fetch(`${BACKEND_URL}/api/google/auth-url`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });

          if (authUrlResponse.ok) {
            const authData = await authUrlResponse.json();
            const authUrl = authData.authUrl;

            if (authUrl) {
              // Open the auth URL in a new window
              window.open(authUrl, '_blank', 'width=800,height=600');

              // Throw a special error that can be handled by the caller
              throw {
                isGoogleAuthError: true,
                message: 'Google authentication required. Please complete the authentication in the popup window and try again.',
                authUrl: authUrl,
                requiresRetry: true
              };
            }
          } else {
            throw new Error('Failed to get auth URL from Express.js backend');
          }
        }
        throw new Error(result.error || 'Failed to create document');
      }

      return result;
    } catch (error) {
      console.error('Error creating generic document via AI tools API:', error);
      throw error;
    }
  }
};

export default googleDocsService;
