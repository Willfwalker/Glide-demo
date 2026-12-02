const mammoth = require('mammoth');
const fetch = require('node-fetch');

/**
 * Word Document Extraction Service
 * Handles extracting text content from Word documents (.doc, .docx)
 */
class WordDocumentService {
  /**
   * Extract text content from a Word document URL
   * @param {string} docUrl - URL of the Word document
   * @returns {Promise<Object>} Extracted content with metadata
   */
  async extractTextFromURL(docUrl) {
    try {
      console.log(`[WordExtraction] Starting extraction from URL: ${docUrl}`);

      // Fetch the Word document
      const response = await fetch(docUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch Word document: ${response.status} ${response.statusText}`);
      }

      // Get the document buffer
      const docBuffer = await response.buffer();
      console.log(`[WordExtraction] Downloaded document, size: ${docBuffer.length} bytes`);

      // Extract text using mammoth
      // mammoth returns { value: text, messages: warnings }
      const result = await mammoth.extractRawText({ buffer: docBuffer });

      const extractedContent = {
        text: result.value,
        warnings: result.messages, // Array of warning/error messages from mammoth
        extractedAt: new Date().toISOString(),
        wordCount: result.value ? result.value.split(/\s+/).filter(w => w.length > 0).length : 0,
        characterCount: result.value ? result.value.length : 0
      };

      // Log any warnings from mammoth
      if (result.messages && result.messages.length > 0) {
        console.warn(`[WordExtraction] Extraction warnings:`, result.messages);
      }

      console.log(`[WordExtraction] Successfully extracted ${extractedContent.wordCount} words`);
      return extractedContent;

    } catch (error) {
      console.error(`[WordExtraction] Error extracting Word document from ${docUrl}:`, error.message);
      throw new Error(`Word document extraction failed: ${error.message}`);
    }
  }

  /**
   * Check if a material is a Word document
   * @param {Object} material - Material object
   * @returns {boolean} True if material is a Word document
   */
  isWordDocument(material) {
    if (!material.url && !material.mimeType && !material.filename) return false;

    // Check content type / MIME type
    const mimeType = material.mimeType || material.content_type || '';
    if (mimeType === 'application/msword' ||
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return true;
    }

    // Check file extension
    const fileName = material.filename || material.fileName || material.name || '';
    if (fileName.toLowerCase().endsWith('.doc') || fileName.toLowerCase().endsWith('.docx')) {
      return true;
    }

    // Check URL for extension
    if (material.url && (material.url.toLowerCase().includes('.doc') || material.url.toLowerCase().includes('.docx'))) {
      return true;
    }

    return false;
  }

  /**
   * Validate extracted content quality
   * @param {Object} extractedContent - Extracted content object
   * @returns {Object} Validation result
   */
  validateExtractedContent(extractedContent) {
    const validation = {
      isValid: false,
      issues: [],
      quality: 'poor'
    };

    if (!extractedContent.text || extractedContent.text.trim().length === 0) {
      validation.issues.push('No text content extracted');
      return validation;
    }

    const wordCount = extractedContent.wordCount || 0;
    const charCount = extractedContent.characterCount || 0;

    // Check minimum content requirements
    if (wordCount < 10) {
      validation.issues.push('Very little text content (less than 10 words)');
    }

    if (charCount < 100) {
      validation.issues.push('Very short content (less than 100 characters)');
    }

    // Check for mammoth warnings
    if (extractedContent.warnings && extractedContent.warnings.length > 0) {
      validation.issues.push(`Document had ${extractedContent.warnings.length} conversion warnings`);
    }

    // Determine quality
    if (wordCount >= 100) {
      validation.quality = 'good';
      validation.isValid = true;
    } else if (wordCount >= 50) {
      validation.quality = 'fair';
      validation.isValid = true;
    } else if (wordCount >= 10) {
      validation.quality = 'poor';
      validation.isValid = true;
    }

    return validation;
  }
}

module.exports = new WordDocumentService();
