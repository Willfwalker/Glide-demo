const axios = require('axios');

class WebSearchService {
  constructor() {
    // Google Custom Search API configuration
    this.apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    this.searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
    this.baseUrl = 'https://www.googleapis.com/customsearch/v1';
  }

  /**
   * Perform web search using Google Custom Search API
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results to return (max 10 per request)
   * @returns {Promise<Array>} Search results
   */
  async search(query, maxResults = 10) {
    try {
      console.log(`[Web Search] Searching for: "${query}"`);

      if (!this.apiKey || !this.searchEngineId) {
        console.warn('[Web Search] Google Search API not configured, using fallback');
        return this.getFallbackResults(query, maxResults);
      }

      const params = {
        key: this.apiKey,
        cx: this.searchEngineId,
        q: query,
        num: Math.min(maxResults, 10), // Google API max is 10 per request
        safe: 'active',
        fields: 'items(title,link,snippet,displayLink)'
      };

      const response = await axios.get(this.baseUrl, { params });

      if (response.data && response.data.items) {
        const results = response.data.items.map(item => ({
          title: item.title || 'Untitled',
          url: item.link || '#',
          snippet: item.snippet || 'No description available',
          domain: item.displayLink || this.extractDomain(item.link)
        }));

        console.log(`[Web Search] Found ${results.length} results`);
        return results;
      }

      console.log('[Web Search] No results found');
      return [];

    } catch (error) {
      console.error('[Web Search] Error performing search:', error.message);
      
      // Return fallback results on error
      return this.getFallbackResults(query, maxResults);
    }
  }

  /**
   * Search specifically for academic resources
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results to return
   * @returns {Promise<Array>} Academic search results
   */
  async searchAcademic(query, maxResults = 10) {
    try {
      console.log(`[Web Search] Academic search for: "${query}"`);

      // Enhance query with academic terms
      const academicQuery = this.enhanceQueryForAcademics(query);

      if (!this.apiKey || !this.searchEngineId) {
        console.warn('[Web Search] Google Search API not configured, using academic fallback');
        return this.getAcademicFallbackResults(query, maxResults);
      }

      const params = {
        key: this.apiKey,
        cx: this.searchEngineId,
        q: academicQuery,
        num: Math.min(maxResults, 10),
        safe: 'active',
        siteSearch: 'edu OR scholar.google.com OR pubmed.ncbi.nlm.nih.gov OR jstor.org OR springer.com OR researchgate.net',
        fields: 'items(title,link,snippet,displayLink)'
      };

      const response = await axios.get(this.baseUrl, { params });

      if (response.data && response.data.items) {
        const results = response.data.items.map(item => ({
          title: item.title || 'Untitled',
          url: item.link || '#',
          snippet: item.snippet || 'No description available',
          domain: item.displayLink || this.extractDomain(item.link),
          isAcademicSearch: true
        }));

        console.log(`[Web Search] Found ${results.length} academic results`);
        return results;
      }

      console.log('[Web Search] No academic results found');
      return this.getAcademicFallbackResults(query, maxResults);

    } catch (error) {
      console.error('[Web Search] Error performing academic search:', error.message);
      return this.getAcademicFallbackResults(query, maxResults);
    }
  }

  /**
   * Enhance search query with academic terms
   * @param {string} query - Original query
   * @returns {string} Enhanced query
   */
  enhanceQueryForAcademics(query) {
    // Add academic-specific terms to improve results
    const academicTerms = ['research', 'study', 'academic', 'journal', 'paper'];
    const hasAcademicTerm = academicTerms.some(term => 
      query.toLowerCase().includes(term)
    );

    if (!hasAcademicTerm) {
      return `${query} research OR study OR academic`;
    }

    return query;
  }

  /**
   * Extract domain from URL
   * @param {string} url - Full URL
   * @returns {string} Domain name
   */
  extractDomain(url) {
    try {
      const domain = new URL(url).hostname;
      return domain.replace('www.', '');
    } catch (error) {
      return 'Unknown';
    }
  }

  /**
   * Get fallback results when API is not available
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Array} Fallback search results
   */
  getFallbackResults(query, maxResults) {
    console.log('[Web Search] Returning fallback results');

    const fallbackResults = [
      {
        title: `Search results for "${query}" - Google Scholar`,
        url: `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`,
        snippet: `Find academic papers, theses, books, conference papers, and other scholarly literature on ${query}.`,
        domain: 'scholar.google.com'
      },
      {
        title: `${query} - PubMed Search`,
        url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(query)}`,
        snippet: `Search PubMed for biomedical literature and research papers related to ${query}.`,
        domain: 'pubmed.ncbi.nlm.nih.gov'
      },
      {
        title: `Academic resources on ${query} - JSTOR`,
        url: `https://www.jstor.org/action/doBasicSearch?Query=${encodeURIComponent(query)}`,
        snippet: `Access academic journals, books, and primary sources related to ${query} through JSTOR.`,
        domain: 'jstor.org'
      },
      {
        title: `Research papers on ${query} - ResearchGate`,
        url: `https://www.researchgate.net/search?q=${encodeURIComponent(query)}`,
        snippet: `Discover research papers, publications, and academic discussions about ${query} on ResearchGate.`,
        domain: 'researchgate.net'
      }
    ];

    return fallbackResults.slice(0, maxResults);
  }

  /**
   * Get academic-focused fallback results
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Array} Academic fallback results
   */
  getAcademicFallbackResults(query, maxResults) {
    console.log('[Web Search] Returning academic fallback results');

    const academicResults = [
      {
        title: `Academic Research on ${query} - Google Scholar`,
        url: `https://scholar.google.com/scholar?q=${encodeURIComponent(query + ' research')}`,
        snippet: `Comprehensive academic research and peer-reviewed papers on ${query}. Access citations, abstracts, and full-text articles.`,
        domain: 'scholar.google.com',
        isAcademicSearch: true
      },
      {
        title: `${query} Studies - PubMed Central`,
        url: `https://www.ncbi.nlm.nih.gov/pmc/?term=${encodeURIComponent(query)}`,
        snippet: `Free full-text archive of biomedical and life sciences journal literature related to ${query}.`,
        domain: 'ncbi.nlm.nih.gov',
        isAcademicSearch: true
      },
      {
        title: `Journal Articles on ${query} - JSTOR`,
        url: `https://www.jstor.org/action/doBasicSearch?Query=${encodeURIComponent(query + ' journal')}`,
        snippet: `Peer-reviewed journal articles and academic publications about ${query} from leading academic publishers.`,
        domain: 'jstor.org',
        isAcademicSearch: true
      },
      {
        title: `${query} Research Papers - arXiv`,
        url: `https://arxiv.org/search/?query=${encodeURIComponent(query)}&searchtype=all`,
        snippet: `Preprint repository of research papers in physics, mathematics, computer science, and related fields about ${query}.`,
        domain: 'arxiv.org',
        isAcademicSearch: true
      },
      {
        title: `University Research on ${query} - Academia.edu`,
        url: `https://www.academia.edu/search?q=${encodeURIComponent(query)}`,
        snippet: `Academic papers and research from universities worldwide related to ${query}. Access to scholarly work and publications.`,
        domain: 'academia.edu',
        isAcademicSearch: true
      }
    ];

    return academicResults.slice(0, maxResults);
  }

  /**
   * Perform multiple searches with different academic queries
   * @param {Array} queries - Array of query objects
   * @param {number} resultsPerQuery - Results per query
   * @returns {Promise<Array>} Combined search results
   */
  async searchMultipleQueries(queries, resultsPerQuery = 5) {
    console.log(`[Web Search] Performing ${queries.length} searches`);

    const allResults = [];

    for (const queryObj of queries) {
      try {
        const results = await this.searchAcademic(queryObj.query, resultsPerQuery);
        
        // Add query context to results
        const resultsWithContext = results.map(result => ({
          ...result,
          sourceQuery: queryObj.query,
          queryFocus: queryObj.focus || 'General search',
          academicTerms: queryObj.academicTerms || []
        }));

        allResults.push(...resultsWithContext);
        
        // Add small delay between requests to be respectful to the API
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error(`[Web Search] Error searching for "${queryObj.query}":`, error.message);
        // Continue with other queries
      }
    }

    console.log(`[Web Search] Total results from all queries: ${allResults.length}`);
    return allResults;
  }
}

module.exports = WebSearchService;
