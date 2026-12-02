const fetch = require('node-fetch');
const firebaseService = require('./firebase');
const googleDocsService = require('./googleDocsService');
const pdfExtractionService = require('./pdfExtractionService');
const wordDocumentService = require('./wordDocumentService');
const documentCache = require('./documentCacheService');
const canvasService = require('./canvasService');
const cheerio = require('cheerio');

/**
 * Centralized document reading service for all AI tools
 * Handles reading documents from Google Docs API and Canvas materials
 */
class DocumentReaderService {
  /**
   * Extract text content from HTML
   * @param {string} html - HTML content
   * @returns {string} Plain text extracted from HTML
   */
  extractTextFromHTML(html) {
    try {
      if (!html || typeof html !== 'string') {
        return '';
      }

      // Load HTML with cheerio
      const $ = cheerio.load(html);

      // Remove script and style elements
      $('script, style, noscript, iframe').remove();

      // Get text content
      let text = $('body').text() || $.root().text();

      // Clean up whitespace
      text = text
        .replace(/\s+/g, ' ') // Replace multiple spaces with single space
        .replace(/\n\s*\n/g, '\n') // Remove empty lines
        .trim();

      return text;
    } catch (error) {
      console.error('Error extracting text from HTML:', error);
      return '';
    }
  }
  /**
   * Validate that documents exist in Firebase before attempting to read them
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs to validate
   * @returns {Promise<Object>} Object with valid and invalid document IDs
   */
  async validateDocumentsExist(uid, documentIds) {
    // Parallelize document validation with Promise.all
    const results = await Promise.all(
      documentIds.map(async (docId) => {
        try {
          // Check if document exists as Google Doc
          const googleDoc = await firebaseService.getGoogleDocById(uid, docId);

          if (googleDoc) {
            return {
              valid: true,
              document: {
                id: docId,
                name: googleDoc.title || 'Untitled Document',
                type: googleDoc.type || 'note'
              }
            };
          }

          // Check if document exists as uploaded file
          const uploadedFile = await firebaseService.getUploadedFileById(uid, docId);

          if (uploadedFile) {
            return {
              valid: true,
              document: {
                id: docId,
                name: uploadedFile.fileName || 'Untitled File',
                type: uploadedFile.type || 'note'
              }
            };
          }

          // Check if document exists as a lecture note
          const lectureNote = await firebaseService.getLectureNoteById(uid, docId);

          if (lectureNote) {
            return {
              valid: true,
              document: {
                id: docId,
                name: lectureNote.title || 'Untitled Lecture Notes',
                type: 'lecture_notes'
              }
            };
          }

          // Check if document exists as material
          const materials = await firebaseService.getMaterialsByIds(uid, [docId]);
          const material = materials.find(m => m.id.toString() === docId.toString());

          if (material) {
            return {
              valid: true,
              document: {
                id: docId,
                name: material.name || material.filename || 'Untitled Material',
                type: 'material'
              }
            };
          } else {
            return {
              valid: false,
              invalid: {
                id: docId,
                reason: 'Document not found in Firebase collections (googleDocs, uploadedFiles, lectureNotes, or materials)'
              }
            };
          }
        } catch (error) {
          return {
            valid: false,
            invalid: {
              id: docId,
              reason: error.message
            }
          };
        }
      })
    );

    // Separate valid and invalid documents
    const validDocuments = results.filter(r => r.valid).map(r => r.document);
    const invalidDocuments = results.filter(r => !r.valid).map(r => r.invalid);

    return {
      valid: validDocuments,
      invalid: invalidDocuments,
      allValid: invalidDocuments.length === 0
    };
  }

  /**
   * Read documents by their IDs and return standardized document objects
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs to read
   * @param {string} authToken - Authentication token for Google Docs API
   * @param {boolean} validateFirst - Whether to validate documents exist before reading (default: true)
   * @returns {Promise<Array>} Array of document objects with content
   */
  async readDocuments(uid, documentIds, authToken, validateFirst = true) {
    if (!uid) {
      throw new Error('User ID is required');
    }

    if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
      throw new Error('Document IDs are required and must be a non-empty array');
    }

    if (!authToken) {
      throw new Error('Authentication token is required to fetch document content');
    }

    console.log(`🔍 [DocumentReaderService] Reading ${documentIds.length} documents for user: ${uid}`);
    console.log(`🔍 [DocumentReaderService] Document IDs: ${JSON.stringify(documentIds)}`);

    // Validate documents exist first if requested
    if (validateFirst) {
      console.log(`🔍 [DocumentReaderService] Validating documents exist in Firebase...`);
      const validation = await this.validateDocumentsExist(uid, documentIds);

      if (!validation.allValid) {
        const invalidDocs = validation.invalid.map(d => `"${d.id}"`).join(', ');
        const errorMessage = `The following ${validation.invalid.length} document(s) are no longer available or accessible: ${invalidDocs}. Please refresh the page and select different documents.`;
        console.error(`🔍 [DocumentReaderService] Validation failed:`, validation.invalid);
        throw new Error(errorMessage);
      }

      console.log(`🔍 [DocumentReaderService] All ${validation.valid.length} documents validated successfully`);
    }

    // Process all documents in parallel with Promise.all
    const results = await Promise.all(
      documentIds.map(async (docId) => {
        try {
          console.log(`🔍 [DocumentReaderService] Processing document ID: ${docId}`);

          // Try to get from cache first
          const cachedDocument = documentCache.get(uid, docId);
          if (cachedDocument) {
            console.log(`🔍 [DocumentReaderService] Using cached document: ${cachedDocument.name}`);
            return {
              success: true,
              document: cachedDocument
            };
          }

          // First, try to get document metadata from Firebase to determine document type and info
          const googleDoc = await firebaseService.getGoogleDocById(uid, docId);

        if (googleDoc) {
          console.log(`🔍 [DocumentReaderService] Found Google Doc: ${googleDoc.title}`);

          // Fetch fresh content directly from Google Docs API
          try {
            console.log(`🔍 [DocumentReaderService] Fetching fresh content from Google Docs API for: ${docId}`);
            const freshContent = await googleDocsService.getDocumentContent(uid, docId, authToken);

            if (freshContent && freshContent.trim() !== '') {
              console.log(`🔍 [DocumentReaderService] Successfully fetched ${freshContent.length} characters from Google Docs API`);

              // Get course information to use proper course name
              let courseName = `Course ${googleDoc.courseId}`;
              try {
                const courses = await firebaseService.getUserCourses(uid);
                const course = courses.find(c => c.id.toString() === googleDoc.courseId.toString());
                if (course) {
                  courseName = course.name;
                }
              } catch (courseError) {
                console.warn(`🔍 [DocumentReaderService] Could not fetch course name for ${googleDoc.courseId}:`, courseError.message);
              }

              const document = {
                id: docId,
                name: googleDoc.title || 'Untitled Document',
                content: freshContent,
                courseId: googleDoc.courseId,
                courseName: courseName,
                type: googleDoc.type || 'note'
              };

              // Store in cache
              documentCache.set(uid, docId, document);

              return {
                success: true,
                document
              };
            } else {
              console.error(`🔍 [DocumentReaderService] Empty content returned from Google Docs API for document: ${docId}`, {
                userId: uid,
                documentId: docId,
                documentType: googleDoc.type || 'unknown',
                documentTitle: googleDoc.title || 'Untitled Document',
                reason: 'Empty content from Google Docs API'
              });

              throw new Error(`Document "${googleDoc.title || docId}" has empty content and cannot be processed`);
            }
          } catch (contentError) {
            console.error(`🔍 [DocumentReaderService] Error fetching content from Google Docs API for document: ${docId}`, contentError.message);

            // Log detailed error information and throw explicit error
            console.error(`🔍 [DocumentReaderService] Failed to retrieve content for document: ${docId}`, {
              userId: uid,
              documentId: docId,
              documentType: googleDoc.type || 'unknown',
              documentTitle: googleDoc.title || 'Untitled Document',
              reason: 'Google Docs API error',
              error: contentError.message
            });

            throw new Error(`Unable to read content from document "${googleDoc.title || docId}": ${contentError.message}`);
          }
        } else {
          // Try to find as an uploaded file
          console.log(`🔍 [DocumentReaderService] Document ${docId} not found as Google Doc, checking uploaded files...`);
          const uploadedFile = await firebaseService.getUploadedFileById(uid, docId);

          if (uploadedFile) {
            console.log(`🔍 [DocumentReaderService] Found uploaded file: ${uploadedFile.fileName}`);
            console.log(`🔍 [DocumentReaderService] File type: ${uploadedFile.mimeType}`);

            let fileContent = '';

            // Handle different file types based on MIME type
            const mimeType = uploadedFile.mimeType || '';
            const fileName = uploadedFile.fileName || '';
            const fileUrl = uploadedFile.publicUrl || `https://drive.google.com/file/d/${docId}/view`;

            try {
              // Handle PDFs
              if (mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) {
                console.log(`🔍 [DocumentReaderService] Extracting text from PDF: ${fileName}`);

                try {
                  // Convert Google Drive view URL to download URL
                  const downloadUrl = `https://drive.google.com/uc?export=download&id=${docId}`;
                  const extractedContent = await pdfExtractionService.extractTextFromURL(downloadUrl);
                  fileContent = extractedContent.text || '';

                  console.log(`🔍 [DocumentReaderService] Successfully extracted ${fileContent.length} characters from PDF`);
                } catch (pdfError) {
                  console.error(`🔍 [DocumentReaderService] Failed to extract PDF content:`, pdfError.message);
                  // Use file name as fallback content
                  fileContent = `File: ${fileName}\nType: PDF Document\nNote: Content extraction failed, but this file was selected for processing.`;
                }
              }
              // Handle Google Docs (application/vnd.google-apps.document)
              else if (mimeType === 'application/vnd.google-apps.document') {
                console.log(`🔍 [DocumentReaderService] Fetching Google Doc content for uploaded file: ${fileName}`);
                fileContent = await googleDocsService.getDocumentContent(uid, docId, authToken);
              }
              // Handle plain text files
              else if (mimeType === 'text/plain' || fileName.toLowerCase().endsWith('.txt')) {
                console.log(`🔍 [DocumentReaderService] Reading plain text file: ${fileName}`);

                try {
                  // Convert Google Drive view URL to download URL
                  const downloadUrl = `https://drive.google.com/uc?export=download&id=${docId}`;

                  // Fetch and read as UTF-8 text
                  const response = await fetch(downloadUrl);
                  if (!response.ok) {
                    throw new Error(`Failed to fetch text file: ${response.status} ${response.statusText}`);
                  }

                  // Try UTF-8 first (most common)
                  const textBuffer = await response.buffer();
                  fileContent = textBuffer.toString('utf8');

                  // Validate we got actual text content
                  if (!fileContent || fileContent.trim().length === 0) {
                    throw new Error('Text file appears to be empty');
                  }

                  console.log(`🔍 [DocumentReaderService] Successfully read ${fileContent.length} characters from text file`);

                } catch (txtError) {
                  console.error(`🔍 [DocumentReaderService] Failed to read text file:`, txtError.message);
                  fileContent = `Text File: ${fileName}\nNote: Failed to read file content. Error: ${txtError.message}`;
                }
              }
              // Handle Word documents
              else if (mimeType === 'application/msword' ||
                       mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                       fileName.toLowerCase().endsWith('.doc') ||
                       fileName.toLowerCase().endsWith('.docx')) {
                console.log(`🔍 [DocumentReaderService] Extracting text from Word document: ${fileName}`);

                try {
                  // Convert Google Drive view URL to download URL
                  const downloadUrl = `https://drive.google.com/uc?export=download&id=${docId}`;
                  const extractedContent = await wordDocumentService.extractTextFromURL(downloadUrl);
                  fileContent = extractedContent.text || '';

                  // Log any warnings from mammoth
                  if (extractedContent.warnings && extractedContent.warnings.length > 0) {
                    console.warn(`🔍 [DocumentReaderService] Word extraction warnings:`, extractedContent.warnings);
                  }

                  console.log(`🔍 [DocumentReaderService] Successfully extracted ${fileContent.length} characters from Word document`);

                } catch (wordError) {
                  console.error(`🔍 [DocumentReaderService] Failed to extract Word content:`, wordError.message);
                  // Provide helpful fallback message
                  const isLegacyFormat = fileName.toLowerCase().endsWith('.doc');
                  fileContent = `Word Document: ${fileName}\nNote: Content extraction failed. ${isLegacyFormat ? 'Legacy .doc format may have limited support. Consider converting to .docx or Google Doc.' : 'Please try converting to Google Doc or PDF for better text extraction.'}`;
                }
              }
              // Handle images (for OCR in the future)
              else if (mimeType.startsWith('image/')) {
                console.log(`🔍 [DocumentReaderService] Image file detected: ${fileName}`);
                fileContent = `Image File: ${fileName}\nType: ${mimeType}\nNote: OCR text extraction from images not yet implemented. Please use the OCR Scanner tool or convert to PDF.`;
              }
              // Unknown file type
              else {
                console.warn(`🔍 [DocumentReaderService] Unsupported file type: ${mimeType} for file: ${fileName}`);
                fileContent = `File: ${fileName}\nType: ${mimeType || 'Unknown'}\nNote: This file type is not yet supported for content extraction. Supported types: PDF, Google Docs, plain text.`;
              }

              if (fileContent && fileContent.trim() !== '') {
                // Get course information
                let courseName = uploadedFile.courseName || `Course ${uploadedFile.courseId}`;
                if (uploadedFile.courseId) {
                  try {
                    const courses = await firebaseService.getUserCourses(uid);
                    const course = courses.find(c => c.id.toString() === uploadedFile.courseId.toString());
                    if (course) {
                      courseName = course.name;
                    }
                  } catch (courseError) {
                    console.warn(`🔍 [DocumentReaderService] Could not fetch course name for ${uploadedFile.courseId}:`, courseError.message);
                  }
                }

                const document = {
                  id: docId,
                  name: uploadedFile.fileName || 'Untitled File',
                  content: fileContent,
                  courseId: uploadedFile.courseId || 'unknown',
                  courseName: courseName,
                  type: uploadedFile.type || 'note'
                };

                // Store in cache
                documentCache.set(uid, docId, document);

                return {
                  success: true,
                  document
                };
              } else {
                console.error(`🔍 [DocumentReaderService] Empty content from uploaded file: ${docId}`);
                throw new Error(`Uploaded file "${uploadedFile.fileName || docId}" has empty content and cannot be processed`);
              }
            } catch (contentError) {
              console.error(`🔍 [DocumentReaderService] Error processing uploaded file: ${docId}`, contentError.message);
              throw new Error(`Unable to read content from uploaded file "${uploadedFile.fileName || docId}": ${contentError.message}`);
            }
          } else {
            // Try to find as a lecture note
            console.log(`🔍 [DocumentReaderService] Document ${docId} not found as uploaded file, checking lecture notes...`);
            const lectureNote = await firebaseService.getLectureNoteById(uid, docId);

            if (lectureNote) {
              console.log(`🔍 [DocumentReaderService] Found lecture note: ${lectureNote.title}`);

              // Build content from lecture note fields
              const notes = lectureNote.generatedNotes || lectureNote.notes || {};
              let contentParts = [];

              contentParts.push(`# ${lectureNote.title || 'Lecture Notes'}\n`);

              if (notes.summary) {
                contentParts.push(`## Summary\n${notes.summary}\n`);
              }

              if (notes.keyPoints && notes.keyPoints.length > 0) {
                contentParts.push(`## Key Points\n${notes.keyPoints.map(p => `- ${p}`).join('\n')}\n`);
              }

              if (notes.detailedNotes) {
                contentParts.push(`## Detailed Notes\n${notes.detailedNotes}\n`);
              }

              if (notes.definitions && notes.definitions.length > 0) {
                const defs = notes.definitions.map(d => {
                  if (typeof d === 'string') return `- ${d}`;
                  return `- **${d.term || d.word || ''}**: ${d.definition || d.meaning || ''}`;
                }).join('\n');
                contentParts.push(`## Definitions\n${defs}\n`);
              }

              if (notes.studyQuestions && notes.studyQuestions.length > 0) {
                contentParts.push(`## Study Questions\n${notes.studyQuestions.map(q => `- ${q}`).join('\n')}\n`);
              }

              const lectureContent = contentParts.join('\n');

              if (lectureContent.trim().length > 0) {
                const document = {
                  id: docId,
                  name: lectureNote.title || 'Untitled Lecture Notes',
                  content: lectureContent,
                  courseId: lectureNote.courseId || 'unknown',
                  courseName: lectureNote.courseName || `Course ${lectureNote.courseId || 'Unknown'}`,
                  type: 'lecture_notes'
                };

                documentCache.set(uid, docId, document);

                return {
                  success: true,
                  document
                };
              } else {
                console.warn(`🔍 [DocumentReaderService] Lecture note ${docId} has no generated notes content yet`);
                throw new Error(`Lecture note "${lectureNote.title || docId}" has no generated notes content yet. Please generate notes first.`);
              }
            }

            // Try to find as a material (Canvas file)
            console.log(`🔍 [DocumentReaderService] Document ${docId} not found as lecture note, checking materials...`);

            try {
              // Get material metadata from Firebase using the correct method
              const materials = await firebaseService.getMaterialsByIds(uid, [docId]);
              const material = materials.find(m => m.id.toString() === docId.toString());

              if (material) {
                console.log(`🔍 [DocumentReaderService] Found material: ${material.name}`);

                let materialContent = '';

                // Handle different material types
                if (material.content_type === 'application/pdf' ||
                    material.mime_class === 'pdf' ||
                    (material.filename && material.filename.toLowerCase().endsWith('.pdf'))) {
                  console.log(`🔍 [DocumentReaderService] Extracting PDF content from material: ${material.name}`);

                  try {
                    const extractedContent = await pdfExtractionService.extractTextFromURL(material.url);
                    materialContent = extractedContent.text || '';

                    console.log(`🔍 [DocumentReaderService] Successfully extracted ${materialContent.length} characters from PDF`);
                  } catch (pdfError) {
                    console.error(`🔍 [DocumentReaderService] Failed to extract PDF content:`, pdfError.message);
                    // Use material name as fallback content
                    materialContent = `Material: ${material.name}\nType: PDF Document\nNote: Content extraction failed, but this material was selected for processing.`;
                  }
                } else if (material.content_type === 'text/plain' ||
                           (material.filename && material.filename.toLowerCase().endsWith('.txt'))) {
                  // Handle plain text materials
                  console.log(`🔍 [DocumentReaderService] Reading plain text material: ${material.name}`);

                  try {
                    const response = await fetch(material.url);
                    if (!response.ok) {
                      throw new Error(`Failed to fetch: ${response.status}`);
                    }

                    const textBuffer = await response.buffer();
                    materialContent = textBuffer.toString('utf8');

                    console.log(`🔍 [DocumentReaderService] Successfully read ${materialContent.length} characters from text material`);
                  } catch (txtError) {
                    console.error(`🔍 [DocumentReaderService] Failed to read text material:`, txtError.message);
                    materialContent = `Material: ${material.name}\nType: Plain Text\nNote: Failed to read content. ${txtError.message}`;
                  }
                } else if (material.content_type === 'application/msword' ||
                           material.content_type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                           (material.filename && (material.filename.toLowerCase().endsWith('.doc') || material.filename.toLowerCase().endsWith('.docx')))) {
                  // Handle Word document materials
                  console.log(`🔍 [DocumentReaderService] Extracting Word document material: ${material.name}`);

                  try {
                    const extractedContent = await wordDocumentService.extractTextFromURL(material.url);
                    materialContent = extractedContent.text || '';

                    if (extractedContent.warnings && extractedContent.warnings.length > 0) {
                      console.warn(`🔍 [DocumentReaderService] Word extraction warnings for material:`, extractedContent.warnings);
                    }

                    console.log(`🔍 [DocumentReaderService] Successfully extracted ${materialContent.length} characters from Word material`);
                  } catch (wordError) {
                    console.error(`🔍 [DocumentReaderService] Failed to extract Word material:`, wordError.message);
                    materialContent = `Material: ${material.name}\nType: Word Document\nNote: Extraction failed. ${wordError.message}`;
                  }
                } else if (material.type === 'assignment') {
                  // Handle Canvas assignments - use Canvas API to fetch description
                  console.log(`🔍 [DocumentReaderService] Fetching Canvas assignment content: ${material.name}`);

                  try {
                    // Get Canvas credentials for this user
                    const canvasCredentials = await firebaseService.getCanvasCredentials(uid);

                    if (!canvasCredentials || !canvasCredentials.canvasUrl || !canvasCredentials.canvasApiKey) {
                      console.warn(`🔍 [DocumentReaderService] No Canvas credentials found for user ${uid}`);
                      materialContent = `Assignment: ${material.name}\n\nNote: Canvas credentials not configured. Cannot fetch assignment content without Canvas authentication.`;
                    } else {
                      console.log(`🔍 [DocumentReaderService] Canvas credentials found, fetching assignment ${material.id} from course ${material.course_id}`);

                      // Fetch assignment details from Canvas API
                      const assignmentData = await canvasService.getAssignmentDetails(
                        material.course_id,
                        material.id,
                        {
                          canvasUrl: canvasCredentials.canvasUrl,
                          canvasApiKey: canvasCredentials.canvasApiKey,
                          includeSubmission: false
                        }
                      );

                      if (assignmentData && assignmentData.description) {
                        // Extract text from HTML description
                        materialContent = this.extractTextFromHTML(assignmentData.description);

                        if (!materialContent || materialContent.trim().length < 10) {
                          // Assignment has no description
                          materialContent = `Assignment: ${material.name}\n\nThis assignment has no description or instructions.`;
                        } else {
                          console.log(`🔍 [DocumentReaderService] Successfully extracted ${materialContent.length} characters from assignment description`);
                        }
                      } else {
                        materialContent = `Assignment: ${material.name}\n\nThis assignment has no description.`;
                      }
                    }
                  } catch (canvasError) {
                    console.error(`🔍 [DocumentReaderService] Error fetching assignment from Canvas:`, canvasError.message);
                    materialContent = `Assignment: ${material.name}\n\nNote: Failed to fetch assignment content from Canvas. Error: ${canvasError.message}`;
                  }
                } else if (material.type === 'page') {
                  // Handle Canvas pages - use Canvas API to fetch page body
                  console.log(`🔍 [DocumentReaderService] Fetching Canvas page content: ${material.name}`);

                  try {
                    // Get Canvas credentials for this user
                    const canvasCredentials = await firebaseService.getCanvasCredentials(uid);

                    if (!canvasCredentials || !canvasCredentials.canvasUrl || !canvasCredentials.canvasApiKey) {
                      console.warn(`🔍 [DocumentReaderService] No Canvas credentials found for user ${uid}`);
                      materialContent = `Page: ${material.name}\n\nNote: Canvas credentials not configured. Cannot fetch page content without Canvas authentication.`;
                    } else {
                      console.log(`🔍 [DocumentReaderService] Canvas credentials found, fetching page from course ${material.course_id}`);

                      // Use page_url (the page identifier) or fall back to the material ID
                      const pageIdentifier = material.page_url || material.id;
                      console.log(`🔍 [DocumentReaderService] Using page identifier: ${pageIdentifier}`);

                      // Fetch page from Canvas API
                      const pageData = await canvasService.getCoursePage(
                        material.course_id,
                        pageIdentifier,
                        {
                          canvasUrl: canvasCredentials.canvasUrl,
                          canvasApiKey: canvasCredentials.canvasApiKey
                        }
                      );

                      if (pageData && pageData.body) {
                        // Extract text from HTML body
                        materialContent = this.extractTextFromHTML(pageData.body);

                        if (!materialContent || materialContent.trim().length < 10) {
                          materialContent = `Page: ${material.name}\n\nThis page has no content.`;
                        } else {
                          console.log(`🔍 [DocumentReaderService] Successfully extracted ${materialContent.length} characters from page body`);
                        }
                      } else {
                        materialContent = `Page: ${material.name}\n\nThis page has no content.`;
                      }
                    }
                  } catch (canvasError) {
                    console.error(`🔍 [DocumentReaderService] Error fetching page from Canvas:`, canvasError.message);
                    materialContent = `Page: ${material.name}\n\nNote: Failed to fetch page content from Canvas. Error: ${canvasError.message}`;
                  }
                } else if (material.content_type && material.content_type.includes('html') ||
                           material.mime_class === 'html') {
                  // Handle other HTML content (non-Canvas pages/assignments)
                  console.log(`🔍 [DocumentReaderService] Fetching HTML content from material: ${material.name} (type: ${material.type})`);

                  const fetchUrl = material.url;

                  if (!fetchUrl) {
                    console.warn(`🔍 [DocumentReaderService] No URL available for HTML material: ${material.name}`);
                    materialContent = `Material: ${material.name}\n\nNote: No URL available to fetch content.`;
                  } else {
                    try {
                      console.log(`🔍 [DocumentReaderService] Attempting to fetch from: ${fetchUrl}`);

                      const response = await fetch(fetchUrl, {
                        headers: {
                          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
                        },
                        redirect: 'follow'
                      });

                      if (!response.ok) {
                        throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`);
                      }

                      const htmlContent = await response.text();
                      materialContent = this.extractTextFromHTML(htmlContent);

                      if (!materialContent || materialContent.trim().length < 50) {
                        materialContent = `Material: ${material.name}\n\nNote: Content could not be extracted from HTML.`;
                      } else {
                        console.log(`🔍 [DocumentReaderService] Successfully extracted ${materialContent.length} characters from HTML content`);
                      }
                    } catch (htmlError) {
                      console.error(`🔍 [DocumentReaderService] Failed to fetch HTML content:`, htmlError.message);
                      materialContent = `Material: ${material.name}\n\nNote: Failed to fetch HTML content. ${htmlError.message}`;
                    }
                  }
                } else if (material.content_type && material.content_type.startsWith('image/')) {
                  // Handle images
                  console.log(`🔍 [DocumentReaderService] Image material detected: ${material.name}`);
                  materialContent = `Image: ${material.name}\nType: ${material.content_type}\n\nNote: This is an image file. OCR text extraction is not yet supported for Canvas materials. Consider using the OCR Scanner tool to extract text from images.`;
                } else {
                  // For other unsupported materials, provide helpful metadata
                  console.warn(`🔍 [DocumentReaderService] Unsupported material type: ${material.content_type} for material: ${material.name}`);
                  materialContent = `Material: ${material.name}\nType: ${material.content_type || material.type || 'Unknown'}\n\nNote: This file type is not yet supported for content extraction. Supported types: PDF, Word documents, plain text, HTML pages, Canvas assignments, and Canvas pages.`;
                }

                if (materialContent && materialContent.trim() !== '') {
                  // Get course information to use proper course name
                  let courseName = `Course ${material.course_id || 'Unknown'}`;
                  try {
                    const courses = await firebaseService.getUserCourses(uid);
                    const course = courses.find(c => c.id.toString() === material.course_id?.toString());
                    if (course) {
                      courseName = course.name;
                    }
                  } catch (courseError) {
                    console.warn(`🔍 [DocumentReaderService] Could not fetch course name for material ${material.course_id}:`, courseError.message);
                  }

                  const document = {
                    id: docId,
                    name: material.name || material.filename || 'Untitled Material',
                    content: materialContent,
                    courseId: material.course_id?.toString() || 'unknown',
                    courseName: courseName,
                    type: 'material'
                  };

                  // Store in cache
                  documentCache.set(uid, docId, document);

                  return {
                    success: true,
                    document
                  };
                } else {
                  console.error(`🔍 [DocumentReaderService] No content extracted from material: ${docId}`);
                  throw new Error(`Material "${material.name || docId}" has no extractable content for processing`);
                }
              } else {
                // Document not found in any collection
                console.error(`🔍 [DocumentReaderService] Document not found in any collection: ${docId}`, {
                  userId: uid,
                  documentId: docId,
                  reason: 'Document not found in Firebase collections (Google Docs, Uploaded Files, or Materials)'
                });

                throw new Error(`Document with ID "${docId}" not found or not accessible`);
              }
            } catch (materialError) {
              console.error(`🔍 [DocumentReaderService] Error processing material ${docId}:`, materialError.message);
              throw materialError;
            }
          }
        }
        } catch (error) {
          console.error(`🔍 [DocumentReaderService] Error processing document ${docId}:`, error.message);

          // Return failure information
          return {
            success: false,
            failed: {
              id: docId,
              error: error.message
            }
          };
        }
      })
    );

    // Separate successful documents from failures
    const documents = results.filter(r => r.success).map(r => r.document);
    const failedDocuments = results.filter(r => !r.success).map(r => r.failed);

    // Check if we have any valid documents
    if (documents.length === 0) {
      console.error('🔍 [DocumentReaderService] No valid documents found');
      console.error('🔍 [DocumentReaderService] Original document IDs:', documentIds);
      console.error('🔍 [DocumentReaderService] Failed documents:', failedDocuments);

      // Provide detailed error message based on failures
      if (failedDocuments.length > 0) {
        const errorDetails = failedDocuments.map(fd => `"${fd.id}": ${fd.error}`).join('; ');
        throw new Error(`Failed to read all ${failedDocuments.length} selected document(s). Errors: ${errorDetails}`);
      } else {
        throw new Error('No valid documents with readable content found. Please ensure the selected documents exist and are accessible.');
      }
    }

    // Check if some documents failed but we have at least one valid document
    if (failedDocuments.length > 0) {
      console.warn(`🔍 [DocumentReaderService] Successfully read ${documents.length} documents, but ${failedDocuments.length} failed`);
      console.warn('🔍 [DocumentReaderService] Failed documents:', failedDocuments);

      // If more than half failed, throw an error with details
      if (failedDocuments.length >= documents.length) {
        const errorDetails = failedDocuments.map(fd => `"${fd.id}": ${fd.error}`).join('; ');
        throw new Error(`Failed to read ${failedDocuments.length} out of ${documentIds.length} documents. Errors: ${errorDetails}. Please check the documents and try again.`);
      }
    }

    console.log(`🔍 [DocumentReaderService] Successfully read ${documents.length} documents`);

    // Log document contents for debugging
    documents.forEach((doc, index) => {
      console.log(`🔍 [DocumentReaderService] Document ${index + 1}:`, {
        id: doc.id,
        name: doc.name,
        type: doc.type,
        contentLength: doc.content?.length || 0,
        contentPreview: doc.content?.substring(0, 100) + '...'
      });
    });

    return documents;
  }

  /**
   * Read a single document by ID
   * @param {string} uid - User ID
   * @param {string} documentId - Document ID to read
   * @param {string} authToken - Authentication token for Google Docs API
   * @returns {Promise<Object>} Document object with content
   */
  async readDocument(uid, documentId, authToken) {
    const documents = await this.readDocuments(uid, [documentId], authToken);
    return documents[0];
  }

  /**
   * Validate document IDs before processing
   * @param {Array<string>} documentIds - Array of document IDs to validate
   * @returns {Array<string>} Filtered array of valid document IDs
   */
  validateDocumentIds(documentIds) {
    if (!documentIds || !Array.isArray(documentIds)) {
      return [];
    }

    return documentIds.filter(id => id && typeof id === 'string' && id.trim() !== '');
  }

  /**
   * Get document metadata without content (for listing purposes)
   * @param {string} uid - User ID
   * @param {Array<string>} documentIds - Array of document IDs
   * @returns {Promise<Array>} Array of document metadata objects
   */
  async getDocumentMetadata(uid, documentIds) {
    const validIds = this.validateDocumentIds(documentIds);

    // Parallelize metadata retrieval with Promise.all
    const metadataPromises = validIds.map(async (docId) => {
      try {
        // Try Google Doc first
        const googleDoc = await firebaseService.getGoogleDocById(uid, docId);

        if (googleDoc) {
          const course = await firebaseService.getCourseById(uid, googleDoc.courseId);
          const courseName = course?.name || `Course ${googleDoc.courseId}`;

          return {
            id: docId,
            name: googleDoc.title || 'Untitled Document',
            type: googleDoc.type || 'note',
            courseId: googleDoc.courseId,
            courseName: courseName,
            createdDate: googleDoc.createdAt
          };
        } else {
          // Try material
          const material = await firebaseService.getMaterialById(uid, docId);

          if (material) {
            return {
              id: docId,
              name: material.name || material.filename || 'Untitled Material',
              type: 'material',
              courseId: material.course_id?.toString() || 'unknown',
              courseName: `Course ${material.course_id || 'Unknown'}`,
              contentType: material.content_type,
              size: material.size
            };
          }
        }

        return null; // Document not found
      } catch (error) {
        console.warn(`Failed to get metadata for document ${docId}:`, error.message);
        return null;
      }
    });

    const results = await Promise.all(metadataPromises);

    // Filter out null values (documents that weren't found or had errors)
    return results.filter(meta => meta !== null);
  }
}

module.exports = new DocumentReaderService();
