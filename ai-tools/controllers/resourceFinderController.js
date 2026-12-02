const ResourceFinderService = require('../services/resourceFinderService');
const WebSearchService = require('../services/webSearchService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

class ResourceFinderController {
  constructor() {
    this.resourceFinderService = new ResourceFinderService();
    this.webSearchService = new WebSearchService();
  }

  /**
   * Generate search queries from user prompt
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  generateSearchQueries = async (req, res) => {
    try {
      const { prompt } = req.body;
      const { uid } = req.user;

      console.log(`[Resource Finder] Generating search queries for user ${uid}`);

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
        return res.status(400).json({
          error: 'Prompt is required and must be a non-empty string'
        });
      }

      if (prompt.length > 500) {
        return res.status(400).json({
          error: 'Prompt must be 500 characters or less'
        });
      }

      const queries = await this.resourceFinderService.generateSearchQueries(prompt.trim());

      console.log(`[Resource Finder] Generated ${queries.length} search queries`);

      res.json({
        success: true,
        queries,
        originalPrompt: prompt.trim(),
        generatedAt: new Date().toISOString()
      });

    } catch (error) {
      console.error('[Resource Finder] Error generating search queries:', error);
      res.status(500).json({
        error: 'Failed to generate search queries',
        details: error.message
      });
    }
  };

  /**
   * Search for academic resources using generated queries
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  searchResources = async (req, res) => {
    const startTime = Date.now();

    try {
      const { prompt, maxResults = 20 } = req.body;
      const { uid } = req.user;

      console.log(`[Resource Finder] Searching resources for user ${uid}`);

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
        return res.status(400).json({
          error: 'Prompt is required and must be a non-empty string'
        });
      }

      // Step 1: Generate search queries using AI
      console.log('[Resource Finder] Step 1: Generating search queries');
      const queries = await this.resourceFinderService.generateSearchQueries(prompt.trim());

      // Step 2: Perform web searches for each query
      console.log('[Resource Finder] Step 2: Performing web searches');
      const allResults = [];

      for (const queryObj of queries) {
        try {
          console.log(`[Resource Finder] Searching for: ${queryObj.query}`);

          // Use the web-search tool for actual search results
          const searchResults = await this.performActualWebSearch(queryObj.query, Math.ceil(maxResults / queries.length), prompt.trim());

          // Add query context to results
          const resultsWithContext = searchResults.map(result => ({
            ...result,
            sourceQuery: queryObj.query,
            queryFocus: queryObj.focus,
            academicTerms: queryObj.academicTerms || []
          }));

          allResults.push(...resultsWithContext);
        } catch (searchError) {
          console.error(`[Resource Finder] Error searching for "${queryObj.query}":`, searchError);
          // Continue with other queries even if one fails
        }
      }

      // Step 3: Filter and score results for academic quality
      console.log('[Resource Finder] Step 3: Filtering for academic quality');
      console.log(`[Resource Finder] Raw results before filtering: ${allResults.length}`);

      const filterOptions = {
        minScore: 0.25, // Lowered threshold to be less aggressive
        excludeNonAcademic: true,
        prioritizeHighQuality: true,
        maxResults: maxResults * 2, // Get more results before final formatting
        originalPrompt: prompt.trim() // Pass original prompt for relevance scoring
      };
      const academicResults = this.resourceFinderService.filterAcademicSources(allResults, filterOptions);

      console.log(`[Resource Finder] Academic results after filtering: ${academicResults.length}`);

      // Step 4: Format results for frontend
      console.log('[Resource Finder] Step 4: Formatting results');
      const formattedResults = this.resourceFinderService.formatResults(academicResults);

      // Limit results to maxResults
      const finalResults = formattedResults.slice(0, maxResults);

      console.log(`[Resource Finder] Returning ${finalResults.length} academic resources`);

      // Track successful search
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.RESOURCE_FINDER,
        {
          success: true,
          duration,
          metadata: {
            prompt: prompt.trim(),
            queriesGenerated: queries.length,
            resultsReturned: finalResults.length
          }
        }
      ).catch(err => console.error('[ResourceFinderController] Analytics tracking error:', err));

      res.json({
        success: true,
        results: finalResults,
        totalFound: allResults.length,
        academicFiltered: academicResults.length,
        queries: queries,
        searchMetadata: {
          originalPrompt: prompt.trim(),
          queriesGenerated: queries.length,
          totalSearchResults: allResults.length,
          academicResultsFound: academicResults.length,
          finalResultsReturned: finalResults.length,
          searchedAt: new Date().toISOString()
        }
      });

    } catch (error) {
      console.error('[Resource Finder] Error searching resources:', error);

      // Track failure
      const uid = req.user?.uid || 'anonymous';
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.RESOURCE_FINDER,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[ResourceFinderController] Analytics tracking error:', err));

      res.status(500).json({
        error: 'Failed to search for resources',
        details: error.message
      });
    }
  };



  /**
   * Get search suggestions based on partial input
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getSearchSuggestions = async (req, res) => {
    try {
      const { partial } = req.query;
      const { uid } = req.user;

      console.log(`[Resource Finder] Getting search suggestions for user ${uid}`);

      if (!partial || partial.length < 2) {
        return res.json({
          success: true,
          suggestions: []
        });
      }

      // Generate academic search suggestions
      const suggestions = this.generateAcademicSuggestions(partial);

      res.json({
        success: true,
        suggestions,
        partial
      });

    } catch (error) {
      console.error('[Resource Finder] Error getting search suggestions:', error);
      res.status(500).json({
        error: 'Failed to get search suggestions',
        details: error.message
      });
    }
  };

  /**
   * Generate academic search suggestions
   * @param {string} partial - Partial search input
   * @returns {Array} Search suggestions
   */
  generateAcademicSuggestions(partial) {
    const academicSuffixes = [
      'research papers',
      'academic studies',
      'peer-reviewed articles',
      'journal publications',
      'scholarly research',
      'university studies',
      'scientific papers',
      'academic analysis',
      'research methodology',
      'empirical studies'
    ];

    return academicSuffixes
      .map(suffix => `${partial} ${suffix}`)
      .slice(0, 5);
  }

  /**
   * Perform actual web search using available APIs or services
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results to return
   * @returns {Promise<Array>} Search results
   */
  async performActualWebSearch(query, maxResults = 10, originalPrompt = null) {
    try {
      console.log(`[Resource Finder] Performing actual web search for: "${query}"`);

      // For now, we'll use a combination of academic-focused searches
      // In a production environment, you would integrate with:
      // - Google Custom Search API
      // - Bing Search API
      // - Academic-specific APIs like CrossRef, arXiv API, etc.

      const academicResults = await this.searchAcademicSources(query, maxResults, originalPrompt);

      return academicResults;
    } catch (error) {
      console.error(`[Resource Finder] Error in actual web search:`, error);
      // Fallback to enhanced mock results with real academic URLs
      return this.getEnhancedAcademicResults(originalPrompt || query, maxResults);
    }
  }

  /**
   * Search academic sources using available APIs
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Promise<Array>} Academic search results
   */
  async searchAcademicSources(query, maxResults) {
    console.log(`[Resource Finder] Starting academic search for: "${query}" (max results: ${maxResults})`);
    const results = [];

    // Search arXiv (has a free API) - prioritize this as it's working well
    console.log('[Resource Finder] Searching arXiv...');
    try {
      const arxivResults = await this.searchArxiv(query, Math.min(10, maxResults));
      console.log(`[Resource Finder] arXiv returned ${arxivResults.length} results`);
      results.push(...arxivResults);
    } catch (error) {
      console.error('[Resource Finder] arXiv search failed:', error);
    }

    // Search CrossRef for DOI-based academic papers (with timeout handling)
    console.log('[Resource Finder] Searching CrossRef...');
    try {
      const crossrefResults = await this.searchCrossRef(query, Math.min(5, maxResults - results.length));
      console.log(`[Resource Finder] CrossRef returned ${crossrefResults.length} results`);
      results.push(...crossrefResults);
    } catch (error) {
      console.error('[Resource Finder] CrossRef search failed (this is OK):', error.message);
    }

    console.log(`[Resource Finder] Total API results: ${results.length}`);

    // Only add enhanced results if we have very few real results
    if (results.length < 5) {
      const enhancedCount = Math.min(3, maxResults - results.length);
      console.log(`[Resource Finder] Adding ${enhancedCount} enhanced academic sources to supplement API results`);
      const enhancedResults = this.getEnhancedAcademicResults(query, enhancedCount);
      results.push(...enhancedResults);
    }

    const finalResults = results.slice(0, maxResults);
    console.log(`[Resource Finder] Returning ${finalResults.length} total results`);

    return finalResults;
  }

  /**
   * Search arXiv preprint repository
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Promise<Array>} arXiv search results
   */
  async searchArxiv(query, maxResults = 5) {
    try {
      const axios = require('axios');

      // Simplify arXiv search - use basic keyword search
      // arXiv is primarily physics/math/CS, so complex historical queries won't work well
      const stopWords = ['how', 'what', 'when', 'where', 'why', 'between', 'from', 'with', 'about', 'and', 'or', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'by'];
      const cleanQuery = query
        .replace(/[^\w\s]/g, ' ') // Remove special characters
        .split(/\s+/)
        .filter(word => word.length > 2 && !stopWords.includes(word.toLowerCase()))
        .slice(0, 4) // Limit to 4 most important words
        .join(' ');

      console.log(`[Resource Finder] Searching arXiv with simplified query: "${cleanQuery}"`);

      // Try a simple all-fields search first
      const searchUrl = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(cleanQuery)}&start=0&max_results=${maxResults}&sortBy=relevance&sortOrder=descending`;

      console.log(`[Resource Finder] Calling arXiv API: ${searchUrl}`);

      const response = await axios.get(searchUrl, {
        timeout: 10000, // 10 second timeout
        headers: {
          'User-Agent': 'Glide Academic Resource Finder'
        }
      });

      console.log(`[Resource Finder] arXiv API response status: ${response.status}`);

      const xmlData = response.data;
      const results = this.parseArxivXML(xmlData);

      console.log(`[Resource Finder] Parsed ${results.length} arXiv results`);
      if (results.length > 0) {
        console.log(`[Resource Finder] First arXiv result: ${results[0].title}`);
      }

      return results;
    } catch (error) {
      console.error('[Resource Finder] arXiv API error:', error.message);
      console.error('[Resource Finder] arXiv API error details:', error.response?.status, error.response?.statusText);
      return [];
    }
  }

  /**
   * Search CrossRef for academic papers
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Promise<Array>} CrossRef search results
   */
  async searchCrossRef(query, maxResults = 5) {
    try {
      const axios = require('axios');

      // Improve CrossRef search with better query formatting
      // CrossRef works better with specific terms rather than full sentences
      const stopWords = ['how', 'what', 'when', 'where', 'why', 'between', 'from', 'with', 'about', 'and', 'or', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'by'];
      const cleanQuery = query
        .replace(/[^\w\s]/g, ' ') // Remove special characters
        .split(/\s+/)
        .filter(word => word.length > 2 && !stopWords.includes(word.toLowerCase()))
        .slice(0, 4) // Limit to 4 most important words
        .join(' ');

      const searchUrl = `https://api.crossref.org/works?query=${encodeURIComponent(cleanQuery)}&rows=${maxResults}&sort=relevance&order=desc`;

      console.log(`[Resource Finder] Calling CrossRef API with cleaned query: "${cleanQuery}"`);

      const response = await axios.get(searchUrl, {
        timeout: 20000, // 20 second timeout for CrossRef
        headers: {
          'User-Agent': 'Glide Academic Resource Finder (mailto:support@glide.com)'
        }
      });

      console.log(`[Resource Finder] CrossRef API response status: ${response.status}`);

      const data = response.data;
      const results = [];

      if (data.message && data.message.items) {
        console.log(`[Resource Finder] CrossRef returned ${data.message.items.length} items`);

        for (const item of data.message.items) {
          const title = item.title ? item.title[0] : 'Untitled Paper';
          const url = item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : '#');

          results.push({
            title: title,
            url: url,
            snippet: this.generateCrossRefSnippet(item),
            domain: item.URL ? this.extractDomain(item.URL) : 'doi.org',
            sourceType: 'Academic Paper',
            isAcademicSearch: true
          });
        }
      } else {
        console.log('[Resource Finder] CrossRef API returned no items');
      }

      console.log(`[Resource Finder] Parsed ${results.length} CrossRef results`);
      if (results.length > 0) {
        console.log(`[Resource Finder] First CrossRef result: ${results[0].title}`);
      }

      return results;
    } catch (error) {
      console.error('[Resource Finder] CrossRef API error:', error.message);
      console.error('[Resource Finder] CrossRef API error details:', error.response?.status, error.response?.statusText);
      return [];
    }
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
      return 'unknown';
    }
  }

  /**
   * Parse arXiv XML response
   * @param {string} xmlData - XML response from arXiv
   * @returns {Array} Parsed results
   */
  parseArxivXML(xmlData) {
    const results = [];

    try {
      // Basic XML parsing for arXiv entries
      const entryMatches = xmlData.match(/<entry>(.*?)<\/entry>/gs);

      if (entryMatches) {
        for (const entry of entryMatches) {
          const titleMatch = entry.match(/<title>(.*?)<\/title>/s);
          const summaryMatch = entry.match(/<summary>(.*?)<\/summary>/s);
          const linkMatch = entry.match(/<id>(.*?)<\/id>/s);
          const authorMatches = entry.match(/<author>(.*?)<\/author>/gs);
          const publishedMatch = entry.match(/<published>(.*?)<\/published>/s);

          if (titleMatch && linkMatch) {
            // Extract authors
            let authors = [];
            if (authorMatches) {
              authors = authorMatches.map(author => {
                const nameMatch = author.match(/<name>(.*?)<\/name>/s);
                return nameMatch ? nameMatch[1].trim() : '';
              }).filter(name => name);
            }

            // Clean up title and summary
            const title = titleMatch[1].replace(/\s+/g, ' ').trim();
            const summary = summaryMatch ? summaryMatch[1].replace(/\s+/g, ' ').trim() : '';
            const url = linkMatch[1].trim();
            const published = publishedMatch ? publishedMatch[1].trim().substring(0, 10) : '';

            // Create enhanced snippet
            let snippet = '';
            if (authors.length > 0) {
              snippet += `Authors: ${authors.slice(0, 3).join(', ')}${authors.length > 3 ? ' et al.' : ''}. `;
            }
            if (published) {
              snippet += `Published: ${published}. `;
            }
            if (summary) {
              snippet += summary.substring(0, 150) + '...';
            } else {
              snippet += 'arXiv preprint paper - click to view full abstract and paper.';
            }

            results.push({
              title: title,
              url: url,
              snippet: snippet,
              domain: 'arxiv.org',
              sourceType: 'Research Paper (arXiv)',
              isAcademicSearch: true,
              authorCredentials: {
                hasPhD: false, // arXiv doesn't provide credential info
                isProfessor: false,
                institution: null,
                authorNames: authors
              }
            });
          }
        }
      }
    } catch (error) {
      console.error('[Resource Finder] Error parsing arXiv XML:', error);
    }

    console.log(`[Resource Finder] Parsed ${results.length} arXiv entries`);
    return results;
  }

  /**
   * Generate snippet for CrossRef results
   * @param {Object} item - CrossRef item
   * @returns {string} Generated snippet
   */
  generateCrossRefSnippet(item) {
    const parts = [];

    if (item.author && item.author.length > 0) {
      const authors = item.author.slice(0, 3).map(a => `${a.given || ''} ${a.family || ''}`).join(', ');
      parts.push(`Authors: ${authors}`);
    }

    if (item['container-title'] && item['container-title'][0]) {
      parts.push(`Published in: ${item['container-title'][0]}`);
    }

    if (item.published && item.published['date-parts'] && item.published['date-parts'][0]) {
      parts.push(`Year: ${item.published['date-parts'][0][0]}`);
    }

    if (item.type) {
      parts.push(`Type: ${item.type}`);
    }

    return parts.join(' • ') || 'Academic paper from CrossRef database';
  }

  /**
   * Get enhanced academic results with real URLs
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results
   * @returns {Array} Enhanced academic results
   */
  getEnhancedAcademicResults(query, maxResults) {
    const encodedQuery = encodeURIComponent(query);

    const academicSources = [
      {
        title: `"${query}" - Google Scholar Search Results`,
        url: `https://scholar.google.com/scholar?q=${encodedQuery}`,
        snippet: `Academic papers, theses, books, conference papers, and other scholarly literature related to ${query}. Access to citations, abstracts, and links to full-text articles.`,
        domain: 'scholar.google.com',
        sourceType: 'Academic Search Engine',
        isAcademicSearch: true
      },
      {
        title: `${query} Research - PubMed Database`,
        url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodedQuery}`,
        snippet: `Biomedical literature database containing research papers and studies related to ${query}. Access to abstracts and full-text articles from medical and life science journals.`,
        domain: 'pubmed.ncbi.nlm.nih.gov',
        sourceType: 'Medical Research Database',
        isAcademicSearch: true
      },
      {
        title: `Academic Articles on ${query} - JSTOR`,
        url: `https://www.jstor.org/action/doBasicSearch?Query=${encodedQuery}`,
        snippet: `Peer-reviewed academic journals, books, and primary sources about ${query}. Access to scholarly articles from leading academic publishers and institutions.`,
        domain: 'jstor.org',
        sourceType: 'Academic Journal Database',
        isAcademicSearch: true
      },
      {
        title: `${query} Research Papers - ResearchGate`,
        url: `https://www.researchgate.net/search?q=${encodedQuery}`,
        snippet: `Research papers, publications, and academic discussions about ${query}. Platform for researchers to share their work and collaborate on academic projects.`,
        domain: 'researchgate.net',
        sourceType: 'Research Network',
        isAcademicSearch: true
      },
      {
        title: `${query} Preprints - arXiv Repository`,
        url: `https://arxiv.org/search/?query=${encodedQuery}&searchtype=all`,
        snippet: `Preprint repository containing research papers in physics, mathematics, computer science, and related fields about ${query}. Access to cutting-edge research before peer review.`,
        domain: 'arxiv.org',
        sourceType: 'Preprint Repository',
        isAcademicSearch: true
      },
      {
        title: `University Research on ${query} - Academia.edu`,
        url: `https://www.academia.edu/search?q=${encodedQuery}`,
        snippet: `Academic papers and research from universities worldwide related to ${query}. Platform for academics to share research papers and connect with colleagues.`,
        domain: 'academia.edu',
        sourceType: 'Academic Network',
        isAcademicSearch: true
      },
      {
        title: `${query} Scientific Publications - Springer`,
        url: `https://link.springer.com/search?query=${encodedQuery}`,
        snippet: `Scientific journals, books, and conference proceedings about ${query} from Springer, a leading academic publisher. Access to peer-reviewed research articles.`,
        domain: 'springer.com',
        sourceType: 'Academic Publisher',
        isAcademicSearch: true
      },
      {
        title: `Research on ${query} - ScienceDirect`,
        url: `https://www.sciencedirect.com/search?qs=${encodedQuery}`,
        snippet: `Scientific and technical research articles about ${query} from Elsevier's ScienceDirect database. Access to peer-reviewed journals and book chapters.`,
        domain: 'sciencedirect.com',
        sourceType: 'Scientific Database',
        isAcademicSearch: true
      }
    ];

    return academicSources.slice(0, maxResults);
  }

  /**
   * Test academic APIs directly for debugging
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  testAcademicAPIs = async (req, res) => {
    try {
      const { query = 'machine learning' } = req.body;
      const { uid } = req.user;

      console.log(`[Resource Finder] Testing APIs for user ${uid} with query: ${query}`);

      const testResults = {
        query,
        timestamp: new Date().toISOString(),
        results: {}
      };

      // Test arXiv API
      console.log('[Resource Finder] Testing arXiv API...');
      try {
        const arxivResults = await this.searchArxiv(query, 3);
        testResults.results.arxiv = {
          success: true,
          count: arxivResults.length,
          results: arxivResults
        };
      } catch (error) {
        testResults.results.arxiv = {
          success: false,
          error: error.message
        };
      }

      // Test CrossRef API
      console.log('[Resource Finder] Testing CrossRef API...');
      try {
        const crossrefResults = await this.searchCrossRef(query, 3);
        testResults.results.crossref = {
          success: true,
          count: crossrefResults.length,
          results: crossrefResults
        };
      } catch (error) {
        testResults.results.crossref = {
          success: false,
          error: error.message
        };
      }

      // Test enhanced results
      console.log('[Resource Finder] Testing enhanced results...');
      const enhancedResults = this.getEnhancedAcademicResults(query, 3);
      testResults.results.enhanced = {
        success: true,
        count: enhancedResults.length,
        results: enhancedResults
      };

      console.log('[Resource Finder] API test completed');

      res.json({
        success: true,
        testResults
      });

    } catch (error) {
      console.error('[Resource Finder] Error testing APIs:', error);
      res.status(500).json({
        error: 'Failed to test APIs',
        details: error.message
      });
    }
  };
}

module.exports = new ResourceFinderController();
