import { auth } from '../config/firebase';

// Get the AI Tools API URL from environment variables
const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');

/**
 * Get ID token for authenticated requests
 * @returns {Promise<string>} Firebase ID token
 */
const getIdToken = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return await user.getIdToken();
};

/**
 * Join URL parts safely
 * @param {string} base - Base URL
 * @param {string} path - Path to join
 * @returns {string} Joined URL
 */
const joinUrl = (base, path) => {
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
};

/**
 * Resource Finder Service for academic resource search
 */
export const resourceFinderService = {
  /**
   * Generate search queries from user prompt
   * @param {string} prompt - User's resource request
   * @returns {Promise<Object>} Generated search queries
   */
  async generateSearchQueries(prompt) {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'resource-finder/generate-queries');


      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ prompt })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to generate search queries: ${response.status}`);
      }

      const data = await response.json();

      return data;
    } catch (error) {
      console.error('Error generating search queries:', error);
      throw error;
    }
  },

  /**
   * Search for academic resources
   * @param {string} prompt - User's resource request
   * @param {number} maxResults - Maximum results to return
   * @returns {Promise<Object>} Search results with metadata
   */
  async searchResources(prompt, maxResults = 20) {
    try {
      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, 'resource-finder/search');


      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          prompt,
          maxResults 
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to search resources: ${response.status}`);
      }

      const data = await response.json();

      return data;
    } catch (error) {
      console.error('Error searching resources:', error);
      throw error;
    }
  },

  /**
   * Get search suggestions based on partial input
   * @param {string} partial - Partial search input
   * @returns {Promise<Object>} Search suggestions
   */
  async getSearchSuggestions(partial) {
    try {
      if (!partial || partial.length < 2) {
        return { suggestions: [] };
      }

      const token = await getIdToken();
      const url = joinUrl(AI_TOOLS_API_URL, `resource-finder/suggestions?partial=${encodeURIComponent(partial)}`);


      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.detail || `Failed to get suggestions: ${response.status}`);
      }

      const data = await response.json();

      return data;
    } catch (error) {
      console.error('Error getting search suggestions:', error);
      // Return empty suggestions on error instead of throwing
      return { suggestions: [] };
    }
  },

  /**
   * Validate search prompt
   * @param {string} prompt - Search prompt to validate
   * @returns {Object} Validation result
   */
  validateSearchPrompt(prompt) {
    const errors = [];
    
    if (!prompt || typeof prompt !== 'string') {
      errors.push('Search prompt is required');
    } else {
      const trimmed = prompt.trim();
      if (trimmed.length === 0) {
        errors.push('Search prompt cannot be empty');
      } else if (trimmed.length < 3) {
        errors.push('Search prompt must be at least 3 characters long');
      } else if (trimmed.length > 500) {
        errors.push('Search prompt must be 500 characters or less');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      prompt: prompt?.trim() || ''
    };
  },

  /**
   * Format search results for display
   * @param {Array} results - Raw search results
   * @returns {Array} Formatted results
   */
  formatResultsForDisplay(results) {
    if (!Array.isArray(results)) {
      return [];
    }

    return results.map(result => ({
      ...result,
      // Ensure all required fields exist
      id: result.id || result.url || Math.random().toString(36),
      title: result.title || 'Untitled Resource',
      snippet: result.snippet || 'No description available',
      url: result.url || '#',
      domain: result.domain || 'Unknown',
      sourceType: result.sourceType || 'Academic Resource',
      academicScore: result.academicScore || 0,
      isHighQuality: result.isHighQuality || false,
      authorCredentials: result.authorCredentials || {
        hasPhD: false,
        isProfessor: false,
        institution: null,
        authorNames: []
      }
    }));
  },

  /**
   * Get academic search tips
   * @returns {Array} Array of search tips
   */
  getSearchTips() {
    return [
      'Use specific academic terms and concepts',
      'Include your field of study (e.g., "psychology", "physics")',
      'Try broader or more specific keywords',
      'Include methodology terms (e.g., "study", "research", "analysis")',
      'Specify the type of resource (e.g., "peer-reviewed", "journal article")',
      'Include time periods if relevant (e.g., "recent studies", "2020-2024")',
      'Use synonyms and related terms for better coverage'
    ];
  },

  /**
   * Get popular academic domains
   * @returns {Array} Array of academic domain information
   */
  getAcademicDomains() {
    return [
      { domain: 'scholar.google.com', name: 'Google Scholar', description: 'Academic papers and citations' },
      { domain: 'pubmed.ncbi.nlm.nih.gov', name: 'PubMed', description: 'Biomedical literature' },
      { domain: 'jstor.org', name: 'JSTOR', description: 'Academic journals and books' },
      { domain: 'springer.com', name: 'Springer', description: 'Scientific publications' },
      { domain: 'elsevier.com', name: 'Elsevier', description: 'Research articles and journals' },
      { domain: 'researchgate.net', name: 'ResearchGate', description: 'Research papers and networking' },
      { domain: 'arxiv.org', name: 'arXiv', description: 'Preprint repository' },
      { domain: 'academia.edu', name: 'Academia.edu', description: 'Academic papers and profiles' }
    ];
  }
};
