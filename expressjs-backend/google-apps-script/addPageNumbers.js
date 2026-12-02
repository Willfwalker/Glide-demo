/**
 * Google Apps Script to add page numbers to existing Google Docs
 * This script should be deployed as a web app with execution permissions
 */

/**
 * Add page numbers to a Google Doc
 * @param {string} documentId - The ID of the Google Doc
 * @param {string} userName - User's full name (optional, for last name in header)
 * @param {string} format - Format type (MLA, APA, Chicago)
 * @returns {Object} Result of the operation
 */
function addPageNumbers(documentId, userName = null, format = 'MLA') {
  try {
    console.log(`Adding page numbers to document: ${documentId}, format: ${format}`);
    
    // Open the document
    const doc = DocumentApp.openById(documentId);
    
    if (format === 'MLA') {
      return addMLAPageNumbers(doc, userName);
    } else if (format === 'APA') {
      return addAPAPageNumbers(doc, userName);
    } else if (format === 'Chicago') {
      return addChicagoPageNumbers(doc, userName);
    } else {
      return addMLAPageNumbers(doc, userName); // Default to MLA
    }
    
  } catch (error) {
    console.error('Error adding page numbers:', error);
    return {
      success: false,
      error: error.toString()
    };
  }
}

/**
 * Add MLA format page numbers (top right, with last name if provided)
 */
function addMLAPageNumbers(doc, userName) {
  try {
    // Get or create header
    let header = doc.getHeader();
    if (!header) {
      header = doc.addHeader();
    }
    
    // Clear existing header content
    header.clear();
    
    // Create header paragraph
    const headerParagraph = header.appendParagraph("");
    
    // Add last name if provided
    if (userName) {
      const lastName = userName.split(' ').pop() || userName;
      headerParagraph.appendText(lastName + " ");
    }
    
    // Add page number
    headerParagraph.appendPageNumber();
    
    // Set right alignment
    headerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    
    // Set font formatting to match document
    const textStyle = {};
    textStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Times New Roman';
    textStyle[DocumentApp.Attribute.FONT_SIZE] = 12;
    headerParagraph.setAttributes(textStyle);
    
    return {
      success: true,
      message: 'MLA page numbers added successfully',
      documentId: doc.getId(),
      documentUrl: doc.getUrl()
    };
    
  } catch (error) {
    console.error('Error adding MLA page numbers:', error);
    throw error;
  }
}

/**
 * Add APA format page numbers (top right, no name)
 */
function addAPAPageNumbers(doc, userName) {
  try {
    // Get or create header
    let header = doc.getHeader();
    if (!header) {
      header = doc.addHeader();
    }
    
    // Clear existing header content
    header.clear();
    
    // Create header paragraph
    const headerParagraph = header.appendParagraph("");
    
    // Add page number only (APA doesn't include name in header)
    headerParagraph.appendPageNumber();
    
    // Set right alignment
    headerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    
    // Set font formatting
    const textStyle = {};
    textStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Times New Roman';
    textStyle[DocumentApp.Attribute.FONT_SIZE] = 12;
    headerParagraph.setAttributes(textStyle);
    
    return {
      success: true,
      message: 'APA page numbers added successfully',
      documentId: doc.getId(),
      documentUrl: doc.getUrl()
    };
    
  } catch (error) {
    console.error('Error adding APA page numbers:', error);
    throw error;
  }
}

/**
 * Add Chicago format page numbers (top right, with last name if provided)
 */
function addChicagoPageNumbers(doc, userName) {
  try {
    // Chicago format is similar to MLA for page numbers
    return addMLAPageNumbers(doc, userName);
    
  } catch (error) {
    console.error('Error adding Chicago page numbers:', error);
    throw error;
  }
}

/**
 * Web app entry point - handles POST requests from our Express backend
 */
function doPost(e) {
  try {
    console.log('doPost called with:', e.postData.contents);

    // Parse the request data
    const data = JSON.parse(e.postData.contents);
    const { documentId, userName, format } = data;

    console.log('Parsed data:', { documentId, userName, format });

    if (!documentId) {
      return ContentService
        .createTextOutput(JSON.stringify({
          success: false,
          error: 'Document ID is required'
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Add page numbers
    const result = addPageNumbers(documentId, userName, format);

    console.log('Result:', result);

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    console.error('Error in doPost:', error);
    return ContentService
      .createTextOutput(JSON.stringify({
        success: false,
        error: error.toString()
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Simple GET handler for testing
 */
function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: true,
      message: 'Apps Script is working',
      timestamp: new Date().toISOString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Test function for development
 */
function testAddPageNumbers() {
  // Replace with a test document ID
  const testDocId = 'your-test-document-id-here';
  const result = addPageNumbers(testDocId, 'John Smith', 'MLA');
  console.log('Test result:', result);
}
