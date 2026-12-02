const BaseGeminiService = require('./baseGeminiService');

/**
 * Resource Finder Service for academic resource search
 * Handles AI-powered query generation and academic content filtering
 */
class ResourceFinderService extends BaseGeminiService {
  constructor() {
    super();
    this.academicDomains = new Set([
      'edu', 'ac.uk', 'ac.in', 'ac.jp', 'ac.kr', 'ac.cn', 'ac.za', 'ac.nz', 'ac.au',
      'org', 'gov', 'mil', 'int', 'europa.eu', 'un.org', 'who.int', 'unesco.org',
      'jstor.org', 'pubmed.ncbi.nlm.nih.gov', 'scholar.google.com', 'researchgate.net',
      'academia.edu', 'arxiv.org', 'ssrn.com', 'springer.com', 'elsevier.com',
      'wiley.com', 'tandfonline.com', 'sage.com', 'cambridge.org', 'oxford.com',
      'mit.edu', 'harvard.edu', 'stanford.edu', 'berkeley.edu', 'yale.edu',
      'princeton.edu', 'columbia.edu', 'upenn.edu', 'cornell.edu', 'dartmouth.edu'
    ]);

    this.nonAcademicDomains = new Set([
      'facebook.com', 'twitter.com', 'instagram.com', 'tiktok.com', 'snapchat.com',
      'reddit.com', 'quora.com', 'yahoo.com', 'bing.com', 'ask.com',
      'pinterest.com', 'tumblr.com', 'linkedin.com', 'medium.com', 'blogger.com',
      'wordpress.com', 'wix.com', 'squarespace.com', 'weebly.com', 'godaddy.com'
    ]);

    this.stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
      'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
      'between', 'among', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
      'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can',
      'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him',
      'her', 'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'mine', 'yours',
      'hers', 'ours', 'theirs', 'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how'
    ]);
  }

  /**
   * Generate search queries from user prompt using AI
   * @param {string} prompt - User's resource request
   * @returns {Promise<Array>} Array of search query objects
   */
  async generateSearchQueries(prompt) {
    try {
      console.log('[ResourceFinderService] Generating search queries for:', prompt);

      const systemPrompt = `You are an academic research assistant. Generate 3-5 diverse search queries to find high-quality academic resources for the given topic.

Guidelines:
1. Create queries that target different aspects of the topic
2. Use academic terminology and keywords
3. Include specific search terms that would find scholarly sources
4. Vary the approach (broad overview, specific concepts, practical applications)
5. Focus on educational and research-oriented content

Return a JSON array of objects with this structure:
{
  "query": "search query string",
  "focus": "brief description of what this query targets",
  "academicTerms": ["key", "academic", "terms"]
}

Topic: ${prompt}`;

      const response = await this.generateContent(systemPrompt);
      
      // Parse the JSON response
      let queries;
      try {
        // Extract JSON from response if it's wrapped in markdown
        const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) || response.match(/\[[\s\S]*\]/);
        const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : response;
        queries = JSON.parse(jsonStr);
      } catch (parseError) {
        console.error('[ResourceFinderService] Error parsing AI response:', parseError);
        // Fallback to basic queries
        queries = this.generateFallbackQueries(prompt);
      }

      // Validate and ensure we have valid queries
      if (!Array.isArray(queries) || queries.length === 0) {
        queries = this.generateFallbackQueries(prompt);
      }

      // Ensure each query has required fields
      queries = queries.map(q => ({
        query: q.query || prompt,
        focus: q.focus || 'General search',
        academicTerms: Array.isArray(q.academicTerms) ? q.academicTerms : []
      }));

      console.log(`[ResourceFinderService] Generated ${queries.length} search queries`);
      return queries;

    } catch (error) {
      console.error('[ResourceFinderService] Error generating search queries:', error);
      return this.generateFallbackQueries(prompt);
    }
  }

  /**
   * Generate fallback queries when AI generation fails
   * @param {string} prompt - Original prompt
   * @returns {Array} Array of fallback query objects
   */
  generateFallbackQueries(prompt) {
    return [
      {
        query: `${prompt} academic research`,
        focus: 'Academic research',
        academicTerms: ['academic', 'research']
      },
      {
        query: `${prompt} scholarly articles`,
        focus: 'Scholarly articles',
        academicTerms: ['scholarly', 'articles']
      },
      {
        query: `${prompt} educational resources`,
        focus: 'Educational resources',
        academicTerms: ['educational', 'resources']
      }
    ];
  }

  /**
   * Filter and score results for academic relevance
   * @param {Array} results - Raw search results
   * @param {Object} options - Filtering options
   * @returns {Array} Filtered and scored results
   */
  filterAcademicSources(results, options = {}) {
    const {
      excludeNonAcademic = true,
      prioritizeHighQuality = true,
      maxResults = 20,
      originalPrompt = ''
    } = options;

    console.log(`[ResourceFinderService] Filtering ${results.length} results`);

    // Score and filter results
    const scoredResults = results.map(result => {
      const score = this.calculateAcademicScore(result, originalPrompt);
      return { ...result, academicScore: score };
    });

    // Filter out non-academic sources if requested
    let filteredResults = excludeNonAcademic 
      ? scoredResults.filter(result => result.academicScore > 0.3)
      : scoredResults;

    // Sort by academic score (descending)
    filteredResults.sort((a, b) => b.academicScore - a.academicScore);

    // Remove duplicates based on URL
    const uniqueResults = [];
    const seenUrls = new Set();
    
    for (const result of filteredResults) {
      if (!seenUrls.has(result.url)) {
        seenUrls.add(result.url);
        uniqueResults.push(result);
      }
    }

    console.log(`[ResourceFinderService] Filtered to ${uniqueResults.length} unique academic results`);
    return uniqueResults.slice(0, maxResults);
  }

  /**
   * Calculate academic relevance score for a result
   * @param {Object} result - Search result
   * @param {string} originalPrompt - Original search prompt
   * @returns {number} Academic score (0-1)
   */
  calculateAcademicScore(result, originalPrompt = '') {
    let score = 0.5; // Base score

    const url = result.url || '';
    const title = (result.title || '').toLowerCase();
    const snippet = (result.snippet || '').toLowerCase();
    const domain = this.extractDomain(url);

    // Domain scoring
    if (this.academicDomains.has(domain)) {
      score += 0.3;
    } else if (this.nonAcademicDomains.has(domain)) {
      score -= 0.4;
    }

    // Content quality indicators
    const academicKeywords = [
      'research', 'study', 'analysis', 'journal', 'academic', 'scholarly', 'university',
      'college', 'education', 'peer-reviewed', 'publication', 'paper', 'article',
      'thesis', 'dissertation', 'conference', 'proceedings', 'abstract', 'methodology'
    ];

    const lowQualityIndicators = [
      'blog', 'personal', 'opinion', 'review', 'buy', 'sale', 'cheap', 'free download',
      'click here', 'advertisement', 'sponsored', 'social media', 'forum', 'comment'
    ];

    // Check for academic keywords
    const academicMatches = academicKeywords.filter(keyword => 
      title.includes(keyword) || snippet.includes(keyword)
    ).length;
    score += academicMatches * 0.05;

    // Penalize low-quality indicators
    const lowQualityMatches = lowQualityIndicators.filter(indicator => 
      title.includes(indicator) || snippet.includes(indicator)
    ).length;
    score -= lowQualityMatches * 0.1;

    // Relevance to original prompt
    if (originalPrompt) {
      const promptWords = originalPrompt.toLowerCase().split(/\s+/)
        .filter(word => !this.stopWords.has(word) && word.length > 2);
      
      const relevantWords = promptWords.filter(word => 
        title.includes(word) || snippet.includes(word)
      ).length;
      
      if (promptWords.length > 0) {
        const relevanceRatio = relevantWords / promptWords.length;
        score += relevanceRatio * 0.2;
      }
    }

    // Ensure score is between 0 and 1
    return Math.max(0, Math.min(1, score));
  }

  /**
   * Extract domain from URL
   * @param {string} url - URL to extract domain from
   * @returns {string} Domain name
   */
  extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  /**
   * Format results for frontend consumption
   * @param {Array} results - Filtered results
   * @returns {Array} Formatted results
   */
  formatResults(results) {
    return results.map(result => ({
      title: result.title || 'Untitled',
      url: result.url || '',
      snippet: result.snippet || '',
      domain: this.extractDomain(result.url || ''),
      academicScore: result.academicScore || 0,
      sourceQuery: result.sourceQuery || '',
      queryFocus: result.queryFocus || '',
      academicTerms: result.academicTerms || [],
      relevanceScore: result.relevanceScore || 0
    }));
  }
}

module.exports = ResourceFinderService;
