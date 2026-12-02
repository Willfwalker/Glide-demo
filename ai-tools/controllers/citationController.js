// New Gemini-based citation generator
const CitationGeneratorGemini = require('../services/citationGeneratorGemini');
const citationGeneratorGemini = new CitationGeneratorGemini();

const firebaseService = require('../services/firebase');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const axios = require('axios');
const cheerio = require('cheerio');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Citation Controller
 * Handles citation generation using Gemini AI with Google Search grounding
 */

/**
 * Generate a single citation
 * POST /citation/generate
 * Body: { input: string, style: string } OR { metadata: object, format: string, type: string }
 *
 * Supports both:
 * 1. New Gemini-based approach: { input: "DOI/URL/title/etc", style: "apa" }
 * 2. Legacy metadata approach: { metadata: {...}, format: "apa", type: "website" }
 */
const generateSingleCitation = async (req, res) => {
  const startTime = Date.now();

  try {
    const { input, style, metadata, format, type } = req.body;
    const userId = req.user?.uid || 'anonymous';

    // Check if this is the new Gemini-based approach (input-based)
    if (input) {
      const citationStyle = style || format || 'apa';
      console.log(`[Citation Controller] Generating ${citationStyle} citation using Gemini AI with web search`);

      try {
        const citation = await citationGeneratorGemini.generateCitationWithRetry(
          input,
          citationStyle,
          userId
        );

        // Track successful generation
        const duration = Date.now() - startTime;
        await analyticsTrackingService.trackAIToolUsage(
          userId,
          AI_TOOL_NAMES.CITATION_GENERATOR,
          {
            success: true,
            duration,
            metadata: {
              citationStyle,
              method: 'gemini-grounding'
            }
          }
        ).catch(err => console.error('[CitationController] Analytics tracking error:', err));

        return res.json({
          success: true,
          citation,
          style: citationStyle,
          format: citationStyle, // For backward compatibility
          method: 'gemini-grounding'
        });
      } catch (error) {
        console.error('[Citation Controller] Gemini citation generation failed:', error.message);

        // Track failure
        await analyticsTrackingService.trackAIToolUsage(
          userId,
          AI_TOOL_NAMES.CITATION_GENERATOR,
          {
            success: false,
            duration: Date.now() - startTime,
            metadata: {
              error: error.message
            }
          }
        ).catch(err => console.error('[CitationController] Analytics tracking error:', err));

        return res.status(500).json({
          success: false,
          error: `Failed to generate citation: ${error.message}`
        });
      }
    }

    // Legacy metadata-based approach (for backward compatibility)
    if (metadata && (format || style)) {
      const citationFormat = format || style || 'apa';
      const citationType = type || 'website';

      console.log(`[Citation Controller] Generating ${citationFormat} citation from metadata (legacy mode)`);

      // Use the legacy citation generation functions
      let citation = '';

      switch (citationFormat.toLowerCase()) {
        case 'mla':
          citation = citationType === 'book' ? generateMLABookCitation(metadata) : generateMLACitation(metadata);
          break;
        case 'apa':
          citation = citationType === 'book' ? generateAPABookCitation(metadata) : generateAPACitation(metadata);
          break;
        case 'chicago':
          citation = citationType === 'book' ? generateChicagoBookCitation(metadata) : generateChicagoCitation(metadata);
          break;
        default:
          return res.status(400).json({
            success: false,
            error: 'Unsupported citation format'
          });
      }

      return res.json({
        success: true,
        citation,
        format: citationFormat,
        style: citationFormat,
        metadata,
        type: citationType
      });
    }

    // Neither input nor metadata provided
    return res.status(400).json({
      success: false,
      error: 'Either input (DOI, URL, or BibTeX string) or metadata object is required'
    });

  } catch (error) {
    console.error('[Citation Controller] Error generating citation:', error);
    res.status(500).json({
      success: false,
      error: `Failed to generate citation: ${error.message}`
    });
  }
};

/**
 * Generate multiple citations
 * POST /citation/generate-batch
 * Body: { citations: [{ input: string, style: string }] }
 */
const generateBatchCitations = async (req, res) => {
  const startTime = Date.now();

  try {
    const { citations } = req.body;
    const userId = req.user?.uid || 'anonymous';

    if (!citations || !Array.isArray(citations)) {
      return res.status(400).json({
        success: false,
        error: 'Citations array is required'
      });
    }

    console.log(`[Citation Controller] Generating ${citations.length} citations using Gemini AI`);

    const results = await citationGeneratorGemini.generateMultipleCitations(citations, userId);

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.length - successCount;

    // Track successful batch generation
    const duration = Date.now() - startTime;
    await analyticsTrackingService.trackAIToolUsage(
      userId,
      AI_TOOL_NAMES.CITATION_GENERATOR,
      {
        success: true,
        duration,
        metadata: {
          batchSize: citations.length,
          successCount,
          failureCount,
          method: 'gemini-grounding'
        }
      }
    ).catch(err => console.error('[CitationController] Analytics tracking error:', err));

    res.json({
      success: true,
      results,
      summary: {
        total: results.length,
        successful: successCount,
        failed: failureCount
      },
      method: 'gemini-grounding'
    });

  } catch (error) {
    console.error('[Citation Controller] Error generating batch citations:', error);

    // Track failure
    await analyticsTrackingService.trackAIToolUsage(
      userId,
      AI_TOOL_NAMES.CITATION_GENERATOR,
      {
        success: false,
        duration: Date.now() - startTime,
        metadata: {
          error: error.message
        }
      }
    ).catch(err => console.error('[CitationController] Analytics tracking error:', err));

    res.status(500).json({
      success: false,
      error: `Failed to generate citations: ${error.message}`
    });
  }
};

/**
 * Get citation metadata
 * POST /citation/metadata
 * Body: { input: string }
 *
 * Note: With Gemini grounding, metadata extraction is handled automatically
 * This endpoint is deprecated but kept for backward compatibility
 */
const getMetadata = async (req, res) => {
  try {
    const { input } = req.body;

    if (!input) {
      return res.status(400).json({
        success: false,
        error: 'Input is required (DOI, URL, or citation source)'
      });
    }

    console.log(`[Citation Controller] Metadata extraction is now handled automatically by Gemini`);

    // Return a message indicating the new approach
    res.json({
      success: true,
      message: 'Metadata extraction is now handled automatically by Gemini AI with web search. Use the /citation/generate endpoint instead.',
      input,
      recommendation: 'Use POST /citation/generate with your input to get a formatted citation directly.'
    });

  } catch (error) {
    console.error('[Citation Controller] Error:', error);
    res.status(500).json({
      success: false,
      error: `Failed to process request: ${error.message}`
    });
  }
};

/**
 * Extract metadata from URL for citation generation
 * POST /citation/extract-metadata
 * Body: { url: string }
 */
const extractMetadata = async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }

    console.log('[Citation Controller] Extracting metadata from URL:', url);

    // Fetch the webpage
    const response = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    const $ = cheerio.load(response.data);

    // Extract metadata
    const metadata = {
      title: '',
      author: '',
      publishDate: '',
      publisher: '',
      url: url,
      accessDate: new Date().toISOString().split('T')[0],
      description: ''
    };

    // Extract title
    let title = $('meta[property="og:title"]').attr('content') ||
                $('meta[name="title"]').attr('content') ||
                $('meta[name="citation_title"]').attr('content') ||
                $('h1').first().text().trim() ||
                $('title').text().trim() ||
                'Untitled';

    // Clean up title - remove site name if present (e.g., "Article Title | Site Name")
    if (title) {
      // Remove common separators and site names
      title = title
        .split('|')[0]
        .split(' - ')[0]
        .split(' – ')[0]
        .split(' — ')[0]
        .trim();
    }

    metadata.title = title;

    // Extract author - try multiple methods
    let author = '';

    // Method 1: Standard meta tags
    author = $('meta[name="author"]').attr('content') ||
             $('meta[property="article:author"]').attr('content') ||
             $('meta[name="citation_author"]').attr('content') ||
             '';

    // Method 2: JSON-LD structured data (common on news sites, encyclopedias)
    if (!author) {
      try {
        const jsonLdScripts = $('script[type="application/ld+json"]');
        jsonLdScripts.each((i, elem) => {
          if (author) return; // Already found
          try {
            const jsonData = JSON.parse($(elem).html());
            if (jsonData.author) {
              if (Array.isArray(jsonData.author)) {
                // Multiple authors
                author = jsonData.author.map(a => a.name || a).join(', ');
              } else if (typeof jsonData.author === 'object' && jsonData.author.name) {
                author = jsonData.author.name;
              } else if (typeof jsonData.author === 'string') {
                author = jsonData.author;
              }
            }
          } catch (e) {
            // Skip invalid JSON
          }
        });
      } catch (e) {
        console.log('[Citation Controller] Error parsing JSON-LD:', e.message);
      }
    }

    // Method 3: Data attributes (Britannica uses data-authors)
    if (!author) {
      author = $('[data-authors]').first().attr('data-authors') ||
               $('[data-author]').first().attr('data-author') ||
               '';
    }

    // Method 4: Common CSS selectors
    if (!author) {
      author = $('.author').first().text().trim() ||
               $('.byline').first().text().trim() ||
               $('.contributor').first().text().trim() ||
               $('[rel="author"]').first().text().trim() ||
               $('a[href*="/author/"]').first().text().trim() ||
               $('a[href*="/contributor/"]').first().text().trim() ||
               '';
    }

    // Clean up author name (remove extra whitespace, "By", etc.)
    if (author) {
      author = author
        .replace(/^By\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    metadata.author = author;

    // Extract publish date
    const publishDate = $('meta[property="article:published_time"]').attr('content') ||
                       $('meta[name="citation_publication_date"]').attr('content') ||
                       $('meta[name="date"]').attr('content') ||
                       $('time[datetime]').attr('datetime') ||
                       $('.date').first().text().trim() ||
                       '';

    if (publishDate) {
      const date = new Date(publishDate);
      if (!isNaN(date.getTime())) {
        metadata.publishDate = date.toISOString().split('T')[0];
      } else {
        metadata.publishDate = publishDate;
      }
    }

    // Extract publisher/site name
    metadata.publisher = $('meta[property="og:site_name"]').attr('content') ||
                        $('meta[name="citation_journal_title"]').attr('content') ||
                        $('meta[name="publisher"]').attr('content') ||
                        '';

    // If no publisher found, try to extract from URL
    if (!metadata.publisher) {
      try {
        const urlObj = new URL(url);
        metadata.publisher = urlObj.hostname.replace('www.', '');
      } catch (e) {
        // Ignore URL parsing errors
      }
    }

    // Extract description
    metadata.description = $('meta[name="description"]').attr('content') ||
                         $('meta[property="og:description"]').attr('content') ||
                         $('meta[name="citation_abstract"]').attr('content') ||
                         '';

    console.log('[Citation Controller] Extracted metadata:', metadata);

    res.json({
      success: true,
      metadata
    });

  } catch (error) {
    console.error('[Citation Controller] Error extracting metadata:', error);
    res.status(500).json({
      success: false,
      error: `Failed to extract metadata: ${error.message}`
    });
  }
};

/**
 * Save bibliography to Firebase
 * POST /citation/save-bibliography
 * Body: { bibliography: object }
 */
const saveBibliography = async (req, res) => {
  try {
    const { uid } = req.user;
    const { bibliography } = req.body;

    if (!bibliography) {
      return res.status(400).json({
        success: false,
        error: 'Bibliography is required'
      });
    }

    console.log('[Citation Controller] Saving bibliography for user:', uid);

    const result = await firebaseService.saveBibliography(uid, bibliography);

    res.json({
      success: true,
      result
    });

  } catch (error) {
    console.error('[Citation Controller] Error saving bibliography:', error);
    res.status(500).json({
      success: false,
      error: `Failed to save bibliography: ${error.message}`
    });
  }
};

/**
 * Get saved bibliographies
 * GET /citation/saved-bibliographies
 */
const getSavedBibliographies = async (req, res) => {
  try {
    const { uid } = req.user;

    console.log('[Citation Controller] Getting saved bibliographies for user:', uid);

    const bibliographies = await firebaseService.getSavedBibliographies(uid);

    res.json({
      success: true,
      bibliographies,
      totalCount: bibliographies.length
    });

  } catch (error) {
    console.error('[Citation Controller] Error getting saved bibliographies:', error);
    res.status(500).json({
      success: false,
      error: `Failed to get saved bibliographies: ${error.message}`
    });
  }
};

// ===== Legacy Citation Generation Helper Functions =====
// These are used for backward compatibility with the old metadata-based approach

function generateMLACitation(metadata) {
  const { author, title, publisher, publishDate, url, accessDate } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (title) {
    citation += `"${title}." `;
  }

  if (publisher) {
    citation += `${publisher}, `;
  }

  if (publishDate) {
    const date = new Date(publishDate);
    if (!isNaN(date.getTime())) {
      citation += `${date.getDate()} ${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}, `;
    } else {
      citation += `${publishDate}, `;
    }
  }

  citation += `${url}. `;

  if (accessDate) {
    const access = new Date(accessDate);
    if (!isNaN(access.getTime())) {
      citation += `Accessed ${access.getDate()} ${access.toLocaleString('default', { month: 'short' })} ${access.getFullYear()}.`;
    }
  }

  return citation.trim();
}

function generateAPACitation(metadata) {
  const { author, title, publisher, publishDate, url } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (publishDate) {
    const date = new Date(publishDate);
    if (!isNaN(date.getTime())) {
      citation += `(${date.getFullYear()}). `;
    } else {
      citation += `(${publishDate}). `;
    }
  } else {
    citation += '(n.d.). ';
  }

  if (title) {
    citation += `${title}. `;
  }

  if (publisher) {
    citation += `${publisher}. `;
  }

  citation += `Retrieved from ${url}`;

  return citation.trim();
}

function generateChicagoCitation(metadata) {
  const { author, title, publisher, publishDate, url, accessDate } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (title) {
    citation += `"${title}." `;
  }

  if (publisher) {
    citation += `${publisher}. `;
  }

  if (publishDate) {
    const date = new Date(publishDate);
    if (!isNaN(date.getTime())) {
      citation += `${date.toLocaleString('default', { month: 'long' })} ${date.getDate()}, ${date.getFullYear()}. `;
    } else {
      citation += `${publishDate}. `;
    }
  }

  citation += `${url}`;

  if (accessDate) {
    const access = new Date(accessDate);
    if (!isNaN(access.getTime())) {
      citation += ` (accessed ${access.toLocaleString('default', { month: 'long' })} ${access.getDate()}, ${access.getFullYear()}).`;
    }
  }

  return citation.trim();
}

function generateMLABookCitation(metadata) {
  const { author, title, publisher, publishDate, edition } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (title) {
    citation += `${title}. `;
  }

  if (edition && edition !== '1st' && edition !== 'First') {
    citation += `${edition} ed., `;
  }

  if (publisher) {
    citation += `${publisher}, `;
  }

  if (publishDate) {
    const year = new Date(publishDate).getFullYear();
    if (!isNaN(year)) {
      citation += `${year}.`;
    } else {
      citation += `${publishDate}.`;
    }
  }

  return citation.trim();
}

function generateAPABookCitation(metadata) {
  const { author, title, publisher, publishDate, city, edition } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (publishDate) {
    const year = new Date(publishDate).getFullYear();
    if (!isNaN(year)) {
      citation += `(${year}). `;
    } else {
      citation += `(${publishDate}). `;
    }
  } else {
    citation += '(n.d.). ';
  }

  if (title) {
    citation += `${title}`;
  }

  if (edition && edition !== '1st' && edition !== 'First') {
    citation += ` (${edition} ed.)`;
  }

  citation += '. ';

  if (city && publisher) {
    citation += `${city}: ${publisher}.`;
  } else if (publisher) {
    citation += `${publisher}.`;
  }

  return citation.trim();
}

function generateChicagoBookCitation(metadata) {
  const { author, title, publisher, publishDate, city, edition } = metadata;

  let citation = '';

  if (author) {
    citation += `${author}. `;
  }

  if (title) {
    citation += `${title}`;
  }

  if (edition && edition !== '1st' && edition !== 'First') {
    citation += `. ${edition} ed`;
  }

  citation += '. ';

  if (city) {
    citation += `${city}: `;
  }

  if (publisher) {
    citation += `${publisher}, `;
  }

  if (publishDate) {
    const year = new Date(publishDate).getFullYear();
    if (!isNaN(year)) {
      citation += `${year}.`;
    } else {
      citation += `${publishDate}.`;
    }
  }

  return citation.trim();
}

module.exports = {
  generateSingleCitation,
  generateBatchCitations,
  getMetadata,
  extractMetadata,
  saveBibliography,
  getSavedBibliographies
};

