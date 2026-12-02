const { Cite } = require('@citation-js/core');
require('@citation-js/plugin-csl');
require('@citation-js/plugin-doi');
require('@citation-js/plugin-bibtex');

/**
 * Citation Generator Service
 * Uses citation-js library to generate citations from DOI, URL, or BibTeX input
 */

/**
 * Detect the type of input provided
 * @param {string} input - The input string (DOI, URL, or BibTeX)
 * @returns {string} - The detected type: 'doi', 'url', or 'bibtex'
 */
function detectInputType(input) {
  if (!input || typeof input !== 'string') {
    return 'unknown';
  }

  const trimmedInput = input.trim();

  // Check for DOI pattern
  // DOIs typically start with "10." and contain a slash
  const doiPattern = /^10\.\d{4,}\/[^\s]+$/;
  if (doiPattern.test(trimmedInput)) {
    return 'doi';
  }

  // Check for BibTeX pattern
  // BibTeX entries start with @article, @book, @inproceedings, etc.
  const bibtexPattern = /^@\w+\s*\{/;
  if (bibtexPattern.test(trimmedInput)) {
    return 'bibtex';
  }

  // Check for URL pattern
  // Simple URL check - starts with http:// or https://
  const urlPattern = /^https?:\/\//i;
  if (urlPattern.test(trimmedInput)) {
    return 'url';
  }

  // If it contains common URL patterns without protocol
  if (trimmedInput.includes('www.') || trimmedInput.includes('.com') || 
      trimmedInput.includes('.org') || trimmedInput.includes('.edu')) {
    return 'url';
  }

  return 'unknown';
}

/**
 * Map citation style names to CSL style identifiers
 * @param {string} style - The requested style (apa, mla, chicago)
 * @returns {string} - The CSL style identifier
 */
function mapStyleToCSL(style) {
  const styleMap = {
    'apa': 'apa',
    'mla': 'modern-language-association',
    'chicago': 'chicago-note-bibliography'
  };

  const normalizedStyle = style.toLowerCase().trim();
  return styleMap[normalizedStyle] || 'apa'; // Default to APA if unknown
}

/**
 * Generate a citation from DOI, URL, or BibTeX input
 * @param {string} input - The input (DOI, URL, or BibTeX string)
 * @param {string} style - The citation style (apa, mla, or chicago)
 * @returns {Promise<string>} - The formatted citation as plain text
 */
async function generateCitation(input, style = 'apa') {
  try {
    // Validate input
    if (!input || typeof input !== 'string') {
      return 'Error: Invalid input. Please provide a DOI, URL, or BibTeX string.';
    }

    const trimmedInput = input.trim();
    if (trimmedInput.length === 0) {
      return 'Error: Input cannot be empty.';
    }

    // Detect input type
    const inputType = detectInputType(trimmedInput);
    console.log(`[Citation Generator] Detected input type: ${inputType}`);

    if (inputType === 'unknown') {
      return 'Error: Could not detect input type. Please provide a valid DOI, URL, or BibTeX string.';
    }

    // Map style to CSL format
    const cslStyle = mapStyleToCSL(style);
    console.log(`[Citation Generator] Using CSL style: ${cslStyle}`);

    // Create citation using citation-js
    let cite;
    
    try {
      // For DOI, prepend the DOI resolver URL if not already present
      if (inputType === 'doi' && !trimmedInput.startsWith('http')) {
        cite = await Cite.async(`https://doi.org/${trimmedInput}`);
      } else {
        cite = await Cite.async(trimmedInput);
      }
    } catch (parseError) {
      console.error('[Citation Generator] Parse error:', parseError);
      return `Error: Failed to parse ${inputType}. ${parseError.message || 'Invalid format.'}`;
    }

    // Generate the formatted citation
    try {
      const formattedCitation = cite.format('bibliography', {
        format: 'text',
        template: cslStyle,
        lang: 'en-US'
      });

      // Clean up the output (remove extra whitespace, newlines)
      const cleanedCitation = formattedCitation.trim().replace(/\n+/g, ' ').replace(/\s+/g, ' ');
      
      console.log(`[Citation Generator] Successfully generated ${style} citation`);
      return cleanedCitation;
    } catch (formatError) {
      console.error('[Citation Generator] Format error:', formatError);
      return `Error: Failed to format citation in ${style} style. ${formatError.message || 'Unknown error.'}`;
    }

  } catch (error) {
    console.error('[Citation Generator] Unexpected error:', error);
    return `Error: An unexpected error occurred while generating the citation. ${error.message || 'Please try again.'}`;
  }
}

/**
 * Generate multiple citations from an array of inputs
 * @param {Array<{input: string, style: string}>} inputs - Array of input objects
 * @returns {Promise<Array<{input: string, citation: string, style: string, success: boolean}>>}
 */
async function generateMultipleCitations(inputs) {
  if (!Array.isArray(inputs)) {
    return [{
      input: '',
      citation: 'Error: Invalid input. Expected an array of citation requests.',
      style: '',
      success: false
    }];
  }

  const results = await Promise.all(
    inputs.map(async ({ input, style = 'apa' }) => {
      const citation = await generateCitation(input, style);
      const success = !citation.startsWith('Error:');
      
      return {
        input,
        citation,
        style,
        success
      };
    })
  );

  return results;
}

/**
 * Get citation metadata without formatting
 * @param {string} input - The input (DOI, URL, or BibTeX string)
 * @returns {Promise<Object>} - The citation metadata
 */
async function getCitationMetadata(input) {
  try {
    if (!input || typeof input !== 'string') {
      return {
        success: false,
        error: 'Invalid input. Please provide a DOI, URL, or BibTeX string.'
      };
    }

    const trimmedInput = input.trim();
    const inputType = detectInputType(trimmedInput);

    if (inputType === 'unknown') {
      return {
        success: false,
        error: 'Could not detect input type. Please provide a valid DOI, URL, or BibTeX string.'
      };
    }

    let cite;
    
    try {
      if (inputType === 'doi' && !trimmedInput.startsWith('http')) {
        cite = await Cite.async(`https://doi.org/${trimmedInput}`);
      } else {
        cite = await Cite.async(trimmedInput);
      }
    } catch (parseError) {
      return {
        success: false,
        error: `Failed to parse ${inputType}. ${parseError.message || 'Invalid format.'}`
      };
    }

    // Get the data in JSON format
    const data = cite.data;

    return {
      success: true,
      inputType,
      metadata: data,
      count: data.length
    };

  } catch (error) {
    return {
      success: false,
      error: `An unexpected error occurred. ${error.message || 'Please try again.'}`
    };
  }
}

module.exports = {
  generateCitation,
  generateMultipleCitations,
  getCitationMetadata,
  detectInputType,
  mapStyleToCSL
};

