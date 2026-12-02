const pdf = require('pdf-parse');
const fetch = require('node-fetch');

/**
 * PDF Extraction Service
 * Handles extracting text content from PDF files
 */
class PDFExtractionService {
  /**
   * Extract text content from a PDF URL
   * @param {string} pdfUrl - URL of the PDF file
   * @returns {Promise<Object>} Extracted content with metadata
   */
  async extractTextFromURL(pdfUrl) {
    try {
      console.log(`[PDFExtraction] Starting extraction from URL: ${pdfUrl}`);
      
      // Fetch the PDF file
      const response = await fetch(pdfUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch PDF: ${response.status} ${response.statusText}`);
      }
      
      // Get the PDF buffer
      const pdfBuffer = await response.buffer();
      console.log(`[PDFExtraction] Downloaded PDF, size: ${pdfBuffer.length} bytes`);
      
      // Extract text using pdf-parse
      const data = await pdf(pdfBuffer);
      
      const extractedContent = {
        text: data.text,
        pages: data.numpages,
        info: data.info,
        metadata: data.metadata,
        version: data.version,
        extractedAt: new Date().toISOString(),
        wordCount: data.text ? data.text.split(/\s+/).length : 0,
        characterCount: data.text ? data.text.length : 0
      };
      
      console.log(`[PDFExtraction] Successfully extracted ${extractedContent.pages} pages, ${extractedContent.wordCount} words`);
      return extractedContent;
      
    } catch (error) {
      console.error(`[PDFExtraction] Error extracting PDF from ${pdfUrl}:`, error.message);
      throw new Error(`PDF extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text content from multiple PDF URLs
   * @param {Array<Object>} materials - Array of material objects with URLs
   * @returns {Promise<Array<Object>>} Array of materials with extracted content
   */
  async extractTextFromMaterials(materials) {
    const results = [];
    
    for (const material of materials) {
      try {
        // Only process PDF files
        if (!this.isPDFMaterial(material)) {
          console.log(`[PDFExtraction] Skipping non-PDF material: ${material.name}`);
          results.push({
            ...material,
            extractionStatus: 'skipped',
            extractionReason: 'Not a PDF file'
          });
          continue;
        }
        
        // Extract content
        const extractedContent = await this.extractTextFromURL(material.url);
        
        results.push({
          ...material,
          extractedContent: extractedContent,
          extractionStatus: 'success',
          content: extractedContent.text, // Set content for study guide generation
          extractedAt: extractedContent.extractedAt
        });
        
      } catch (error) {
        console.error(`[PDFExtraction] Failed to extract content from ${material.name}:`, error.message);
        results.push({
          ...material,
          extractionStatus: 'failed',
          extractionError: error.message,
          extractionReason: `Extraction failed: ${error.message}`
        });
      }
    }
    
    return results;
  }

  /**
   * Check if a material is a PDF file
   * @param {Object} material - Material object
   * @returns {boolean} True if material is a PDF
   */
  isPDFMaterial(material) {
    if (!material.url) return false;
    
    // Check content type
    if (material.content_type === 'application/pdf') return true;
    
    // Check file extension
    if (material.url.toLowerCase().includes('.pdf')) return true;
    
    // Check filename
    if (material.filename && material.filename.toLowerCase().endsWith('.pdf')) return true;
    if (material.name && material.name.toLowerCase().endsWith('.pdf')) return true;
    
    return false;
  }

  /**
   * Clean and prepare extracted text for AI processing
   * @param {string} text - Raw extracted text
   * @returns {string} Cleaned text
   */
  cleanExtractedText(text) {
    if (!text) return '';
    
    return text
      // Remove excessive whitespace
      .replace(/\s+/g, ' ')
      // Remove page breaks and form feeds
      .replace(/[\f\r]/g, '')
      // Remove excessive newlines
      .replace(/\n{3,}/g, '\n\n')
      // Trim whitespace
      .trim();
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

module.exports = new PDFExtractionService();
