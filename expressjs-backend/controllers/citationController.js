const firebaseService = require('../services/firebaseService');
const axios = require('axios');
const cheerio = require('cheerio');

/**
 * Citation Controller
 * Handles citation generation and bibliography management
 */
const citationController = {
  /**
   * Extract metadata from URL for citation generation
   */
  extractMetadata: async (req, res) => {
    try {
      const { url } = req.body;

      if (!url) {
        return res.status(400).json({
          success: false,
          error: 'URL is required'
        });
      }

      console.log('Extracting metadata from URL:', url);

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
        accessDate: new Date().toISOString().split('T')[0], // Today's date in YYYY-MM-DD format
        description: ''
      };

      // Extract title
      metadata.title = $('title').text().trim() ||
                     $('meta[property="og:title"]').attr('content') ||
                     $('meta[name="title"]').attr('content') ||
                     $('h1').first().text().trim() ||
                     'Untitled';

      // Extract author
      metadata.author = $('meta[name="author"]').attr('content') ||
                       $('meta[property="article:author"]').attr('content') ||
                       $('meta[name="citation_author"]').attr('content') ||
                       $('.author').first().text().trim() ||
                       $('[rel="author"]').first().text().trim() ||
                       '';

      // Extract publish date
      const publishDate = $('meta[property="article:published_time"]').attr('content') ||
                         $('meta[name="citation_publication_date"]').attr('content') ||
                         $('meta[name="date"]').attr('content') ||
                         $('time[datetime]').attr('datetime') ||
                         $('.date').first().text().trim() ||
                         '';

      if (publishDate) {
        // Try to parse and format the date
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

      console.log('Extracted metadata:', metadata);

      res.json({
        success: true,
        metadata
      });
    } catch (error) {
      console.error('Error extracting metadata:', error);
      res.status(500).json({
        success: false,
        error: `Failed to extract metadata: ${error.message}`
      });
    }
  },

  /**
   * Generate citation in specified format
   */
  generateCitation: async (req, res) => {
    try {
      const { metadata, format, type = 'website' } = req.body;

      if (!metadata || !format) {
        return res.status(400).json({
          success: false,
          error: 'Metadata and format are required'
        });
      }

      console.log('Generating citation:', { format, metadata, type });

      let citation = '';

      switch (format.toLowerCase()) {
        case 'mla':
          citation = type === 'book' ? generateMLABookCitation(metadata) : generateMLACitation(metadata);
          break;
        case 'apa':
          citation = type === 'book' ? generateAPABookCitation(metadata) : generateAPACitation(metadata);
          break;
        case 'chicago':
          citation = type === 'book' ? generateChicagoBookCitation(metadata) : generateChicagoCitation(metadata);
          break;
        default:
          return res.status(400).json({
            success: false,
            error: 'Unsupported citation format'
          });
      }

      res.json({
        success: true,
        citation,
        format,
        metadata,
        type
      });
    } catch (error) {
      console.error('Error generating citation:', error);
      res.status(500).json({
        success: false,
        error: `Failed to generate citation: ${error.message}`
      });
    }
  },

  /**
   * Save bibliography to Firebase
   */
  saveBibliography: async (req, res) => {
    try {
      const { uid } = req.user;
      const { bibliography } = req.body;

      console.log('Saving bibliography:', {
        uid,
        hasBibliography: !!bibliography
      });

      if (!bibliography) {
        return res.status(400).json({
          success: false,
          error: 'Bibliography is required'
        });
      }

      // Save bibliography to Firebase
      const result = await firebaseService.saveBibliography(uid, bibliography);

      console.log('Bibliography saved successfully:', result);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error saving bibliography:', error);
      res.status(500).json({
        success: false,
        error: `Failed to save bibliography: ${error.message}`
      });
    }
  },

  /**
   * Get saved bibliographies
   */
  getSavedBibliographies: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting saved bibliographies for user:', uid);

      const bibliographies = await firebaseService.getSavedBibliographies(uid);

      console.log(`Retrieved ${bibliographies.length} saved bibliographies`);

      res.json({
        success: true,
        bibliographies,
        totalCount: bibliographies.length
      });
    } catch (error) {
      console.error('Error getting saved bibliographies:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get saved bibliographies: ${error.message}`
      });
    }
  }
};

// Helper functions for citation generation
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
  const { author, title, publisher, publishDate, url, accessDate } = metadata;
  
  let citation = '';
  
  if (author) {
    // For APA, we should format author as "Last, F."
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

// Book citation functions
function generateMLABookCitation(metadata) {
  const { author, title, publisher, publishDate, city, edition } = metadata;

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

module.exports = citationController;
