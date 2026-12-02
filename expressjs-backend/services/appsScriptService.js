const fetch = require('node-fetch');
require('dotenv').config();

/**
 * Service for interacting with Google Apps Script web apps
 */
class AppsScriptService {
  constructor() {
    this.appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL;
    
    if (!this.appsScriptUrl) {
      console.warn('GOOGLE_APPS_SCRIPT_URL not configured. Page numbers will not be added automatically.');
    }
  }

  /**
   * Add page numbers to a Google Doc using Apps Script
   * @param {string} documentId - Google Doc ID
   * @param {string} userName - User's full name (optional)
   * @param {string} format - Document format (MLA, APA, Chicago)
   * @returns {Promise<Object>} Result of the operation
   */
  async addPageNumbers(documentId, userName = null, format = 'MLA') {
    try {
      if (!this.appsScriptUrl) {
        console.log('Apps Script URL not configured, skipping page numbers');
        return {
          success: false,
          error: 'Apps Script service not configured',
          skipped: true
        };
      }

      console.log(`Adding page numbers via Apps Script: ${documentId}, format: ${format}`);

      const requestBody = {
        documentId,
        userName,
        format
      };

      const response = await fetch(this.appsScriptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`Apps Script request failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.success) {
        console.log('Page numbers added successfully via Apps Script');
      } else {
        console.error('Apps Script returned error:', result.error);
      }

      return result;

    } catch (error) {
      console.error('Error calling Apps Script for page numbers:', error);
      return {
        success: false,
        error: error.message,
        skipped: false
      };
    }
  }

  /**
   * Test the Apps Script connection
   * @returns {Promise<boolean>} True if connection is working
   */
  async testConnection() {
    try {
      if (!this.appsScriptUrl) {
        return false;
      }

      // Test with a dummy request (should fail gracefully)
      const response = await fetch(this.appsScriptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: 'test',
          userName: 'Test User',
          format: 'MLA'
        })
      });

      // Even if the document doesn't exist, we should get a JSON response
      const result = await response.json();
      return typeof result === 'object' && result !== null;

    } catch (error) {
      console.error('Apps Script connection test failed:', error);
      return false;
    }
  }

  /**
   * Check if Apps Script service is configured
   * @returns {boolean} True if configured
   */
  isConfigured() {
    return !!this.appsScriptUrl;
  }
}

module.exports = new AppsScriptService();
