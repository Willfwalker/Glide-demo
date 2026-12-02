const canvasService = require('../services/canvasService');
const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const cacheService = require('../services/cacheService');
const { db } = require('../config/firebase');

// ============================================================================
// HELPER FUNCTIONS - DRY patterns extracted from repeated code
// ============================================================================

/**
 * Get Canvas credentials from request with standard error handling
 * @param {Object} req - Express request object
 * @returns {Promise<Object|null>} Credentials or null if not found
 */
async function getCredentials(req) {
  try {
    const credentials = await getCanvasCredentialsFromRequest(req);
    console.log('[MATERIALS API] getCredentials result:', {
      canvasUrl: credentials?.canvasUrl ? credentials.canvasUrl.substring(0, 30) + '...' : 'missing',
      canvasApiKey: credentials?.canvasApiKey ? 'present' : 'missing'
    });
    return credentials || null;
  } catch (error) {
    console.error('Error getting Canvas credentials:', error);
    return null;
  }
}

/**
 * Send credential error response
 * @param {Object} res - Express response object
 */
function sendCredentialError(res) {
  return res.status(401).json({
    error: 'Canvas credentials not found. Please set up your Canvas credentials.',
    status: 'error'
  });
}

/**
 * Validate numeric ID parameter
 * @param {string} id - The ID to validate
 * @param {string} name - Name for error message (e.g., 'class', 'material', 'folder')
 * @param {Object} res - Express response object
 * @returns {boolean} True if valid, false if error response was sent
 */
function validateNumericId(id, name, res) {
  if (!id || isNaN(id)) {
    res.status(400).json({
      error: `Invalid ${name} ID provided`,
      status: 'error'
    });
    return false;
  }
  return true;
}

/**
 * Handle Canvas API errors with standard 404/403/500 responses
 * @param {Error} error - The error object
 * @param {Object} res - Express response object
 * @param {string} resourceType - Type of resource for error message (e.g., 'material file', 'folder', 'page')
 * @param {Object} fallbackData - Optional fallback data to return on non-critical errors
 * @returns {boolean} True if error was handled and response sent
 */
function handleCanvasError(error, res, resourceType = 'resource', fallbackData = null) {
  const message = error.message || '';

  if (message.includes('404')) {
    res.status(404).json({
      error: `${resourceType} not found or you do not have access`,
      status: 'error'
    });
    return true;
  }

  if (message.includes('403')) {
    res.status(403).json({
      error: `You do not have permission to access this ${resourceType}`,
      status: 'error'
    });
    return true;
  }

  // For other errors, check if we have fallback data
  if (fallbackData) {
    return false; // Let caller handle fallback
  }

  res.status(500).json({
    error: `Failed to fetch ${resourceType}`,
    status: 'error',
    message: error.message
  });
  return true;
}

/**
 * Authenticate user for view endpoints (supports test mode and token auth)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @returns {Promise<string|null>} User ID or null if auth failed (response already sent)
 */
async function authenticateForView(req, res) {
  const { token, testMode, canvasUrl, apiKey } = req.query;

  console.log('[MATERIALS API] authenticateForView called with query params:', {
    token: token ? 'present' : 'missing',
    testMode,
    canvasUrl: canvasUrl ? canvasUrl.substring(0, 30) + '...' : 'missing',
    apiKey: apiKey ? 'present' : 'missing'
  });

  // Check for test mode via query params
  if (testMode === 'true' && canvasUrl && apiKey) {
    const uid = 'test-user-' + canvasUrl.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '-');
    // Set up req.user to mimic auth middleware behavior so getCanvasCredentialsFromRequest works
    req.user = {
      uid,
      email: 'test@glide.dev',
      emailVerified: true,
      isTestMode: true,
      testCanvasUrl: canvasUrl,
      testApiKey: apiKey
    };
    console.log(`[MATERIALS API] Test mode authentication SUCCESS for user ${uid}`);
    return uid;
  }

  // Check for user from auth middleware
  if (req.user) {
    return req.user.uid;
  }

  // Check for token in query params (for iframe access)
  if (token) {
    const admin = require('firebase-admin');
    try {
      const decodedToken = await admin.auth().verifyIdToken(token);
      // Set req.user so getCanvasCredentialsFromRequest can look up credentials
      req.user = { uid: decodedToken.uid, email: decodedToken.email };
      return decodedToken.uid;
    } catch (tokenError) {
      res.status(401).json({
        status: 'error',
        error: 'Invalid authentication token'
      });
      return null;
    }
  }

  res.status(401).json({
    status: 'error',
    error: 'Authentication required'
  });
  return null;
}

// ============================================================================
// MATERIALS CONTROLLER
// ============================================================================

/**
 * Materials controller for handling class materials/files routes
 */
const materialsController = {
  /**
   * Get materials for a specific class
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getClassMaterials: async (req, res) => {
    try {
      const { classId } = req.params;
      const { uid } = req.user;
      const { force_refresh } = req.query;

      console.log(`[MATERIALS API] Getting materials for class ${classId}, user ${uid}, force_refresh: ${force_refresh}`);

      // Validate classId
      if (!validateNumericId(classId, 'class', res)) return;

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Check if materials data exists in Firestore and is fresh (unless force refresh is requested)
      const materialsData = await getMaterialsFromFirestore(uid, classId);
      const isDataFresh = force_refresh !== 'true' && await isMaterialsDataFresh(uid, classId);

      // Check if cached data includes module materials (new feature)
      const hasModuleData = materialsData && materialsData.some(material => material.source === 'module');

      if (materialsData && isDataFresh && hasModuleData) {
        console.log(`[MATERIALS API] Returning fresh data from Firestore for class ${classId}`);
        return res.json({
          materials: materialsData,
          count: materialsData.length,
          source: 'firestore',
          class_id: parseInt(classId),
          status: 'success'
        });
      } else if (materialsData && isDataFresh && !hasModuleData) {
        console.log(`[MATERIALS API] Cached data lacks module materials, fetching fresh data for class ${classId}`);
      }

      // Fetch fresh data from Canvas API with caching
      console.log(`[MATERIALS API] Fetching fresh data from Canvas for class ${classId}`);

      const cacheKey = `materials_${uid}_${classId}`;
      const materialsFromCanvas = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          let files = [];
          let folders = [];
          let syllabus = null;
          let modules = [];

          // Get course files, folders, syllabus, and modules from Canvas
          [files, folders, syllabus, modules] = await Promise.all([
            canvasService.getCourseFiles(classId, credentials),
            canvasService.getCourseFolders(classId, credentials),
            canvasService.getCourseSyllabus(classId, credentials),
            canvasService.getCourseModules(classId, credentials)
          ]);

          return { files, folders, syllabus, modules };
        },
        1800, // 30 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid,
          classId: classId
        }
      );

      let { files, folders, syllabus, modules } = materialsFromCanvas;

      try {

        // Validate and sanitize the response data
        // If Canvas API returns error objects due to 403/404, convert them to expected types
        if (!Array.isArray(files)) {
          console.log(`[MATERIALS API] Files response is not an array (likely permission error), using empty array`);
          files = [];
        }
        if (!Array.isArray(folders)) {
          console.log(`[MATERIALS API] Folders response is not an array (likely permission error), using empty array`);
          folders = [];
        }
        if (syllabus && typeof syllabus === 'object' && syllabus.error) {
          console.log(`[MATERIALS API] Syllabus response is an error object (likely permission error), using null`);
          syllabus = null;
        }
        if (!Array.isArray(modules)) {
          console.log(`[MATERIALS API] Modules response is not an array (likely permission error), using empty array`);
          modules = [];
        }

        console.log(`[MATERIALS API] Retrieved ${files.length} files, ${folders.length} folders, ${modules.length} modules, and syllabus from Canvas`);
      } catch (canvasError) {
        console.error('Error fetching from Canvas:', canvasError);
        
        // Check if it's a 404 (course not found) or 403 (no permission)
        if (canvasError.message.includes('404')) {
          return res.status(404).json({
            error: 'Class not found or you do not have access to this class',
            status: 'error'
          });
        } else if (canvasError.message.includes('403')) {
          return res.status(403).json({
            error: 'You do not have permission to access materials for this class',
            status: 'error'
          });
        }
        
        // For other errors, return the cached data if available
        if (materialsData) {
          console.log(`[MATERIALS API] Canvas error, returning cached data for class ${classId}`);
          return res.json({
            materials: materialsData,
            count: materialsData.length,
            source: 'firestore_fallback',
            class_id: parseInt(classId),
            status: 'success',
            warning: 'Using cached data due to Canvas API error'
          });
        }
        
        return res.status(500).json({
          error: 'Failed to fetch materials from Canvas and no cached data available',
          status: 'error'
        });
      }

      // Process and combine files, folders, modules, and syllabus into materials
      const materials = processMaterialsData(files, folders, modules, syllabus, classId);

      // Store in Firestore for future requests
      try {
        await storeMaterialsInFirestore(uid, classId, materials);
        console.log(`[MATERIALS API] Stored ${materials.length} materials in Firestore for class ${classId}`);
      } catch (storeError) {
        console.error('Error storing materials in Firestore:', storeError);
        // Continue even if storage fails
      }



      res.json({
        materials,
        count: materials.length,
        source: 'canvas',
        class_id: parseInt(classId),
        status: 'success'
      });

    } catch (error) {
      console.error('Error in getClassMaterials:', error);
      res.status(500).json({
        error: 'Failed to fetch class materials',
        status: 'error',
        message: error.message
      });
    }
  },

  /**
   * Get material metadata by ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getMaterialById: async (req, res) => {
    try {
      const { classId, materialId } = req.params;
      const { uid } = req.user;

      console.log(`[MATERIALS API] Getting material ${materialId} for class ${classId}, user ${uid}`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;
      if (!validateNumericId(materialId, 'material', res)) return;

      // Get materials data from Firestore first
      const materialsData = await getMaterialsFromFirestore(uid, classId);

      if (materialsData && materialsData.length > 0) {
        // Find the specific material by ID
        const material = materialsData.find(m => m.id.toString() === materialId.toString());

        if (material) {
          console.log(`[MATERIALS API] Found material ${materialId} in Firestore`);
          return res.json({
            ...material,
            status: 'success',
            source: 'firestore'
          });
        }
      }

      // If not found in Firestore, fetch from Canvas
      console.log(`[MATERIALS API] Material ${materialId} not found in Firestore, fetching from Canvas`);

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Fetch specific material from Canvas with caching
      const cacheKey = `material_${uid}_${classId}_${materialId}`;
      const materialFromCanvas = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          let files = [];
          let folders = [];

          // Get files from Canvas
          const canvasFiles = await canvasService.getCourseFiles(classId, credentials);
          files = canvasFiles.map(file => ({
            id: file.id,
            name: file.display_name || file.filename,
            type: 'file',
            size: file.size,
            content_type: file['content-type'],
            mime_class: file.mime_class,
            filename: file.filename,
            url: file.url,
            created_at: file.created_at,
            updated_at: file.updated_at
          }));

          // Find the specific material
          const material = files.find(f => f.id.toString() === materialId.toString());

          if (material) {
            return { found: true, material, type: 'file' };
          }

          // Check if it's a folder
          const canvasFolders = await canvasService.getCourseFolders(classId, credentials);
          folders = canvasFolders.map(folder => ({
            id: folder.id,
            name: folder.name,
            type: 'folder',
            files_count: folder.files_count,
            folders_count: folder.folders_count,
            created_at: folder.created_at,
            updated_at: folder.updated_at
          }));

          const folder = folders.find(f => f.id.toString() === materialId.toString());

          if (folder) {
            return { found: true, material: folder, type: 'folder' };
          }

          return { found: false, material: null, type: null };
        },
        1800, // 30 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid,
          classId: classId,
          materialId: materialId
        }
      );

      if (materialFromCanvas.found) {
        console.log(`[MATERIALS API] Found material ${materialId} in Canvas ${materialFromCanvas.type}s`);
        return res.json({
          ...materialFromCanvas.material,
          status: 'success',
          source: 'canvas'
        });
      }

      try {

      } catch (canvasError) {
        console.error(`[MATERIALS API] Error fetching from Canvas:`, canvasError);
        return res.status(500).json({
          status: 'error',
          error: 'Failed to fetch material from Canvas'
        });
      }

      // Material not found
      return res.status(404).json({
        status: 'error',
        error: 'Material not found'
      });

    } catch (error) {
      console.error(`[MATERIALS API] Error getting material by ID:`, error);
      return res.status(500).json({
        status: 'error',
        error: 'Internal server error while fetching material'
      });
    }
  },

  /**
   * Download a material file
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  downloadMaterialFile: async (req, res) => {
    try {
      const { classId, materialId } = req.params;
      const { uid } = req.user;

      console.log(`[MATERIALS API] Downloading material file ${materialId} for class ${classId}, user ${uid}`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;
      if (!validateNumericId(materialId, 'material', res)) return;

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Download the file from Canvas using the existing downloadSubmissionFile method
      // This works for any Canvas file, not just submission files
      const fileData = await canvasService.downloadSubmissionFile(materialId, credentials);

      console.log('Material file data received:', {
        filename: fileData.filename,
        contentType: fileData.contentType,
        size: fileData.size,
        bufferSize: fileData.buffer ? fileData.buffer.length : 'no buffer'
      });

      // Set appropriate headers for file download
      res.setHeader('Content-Type', fileData.contentType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileData.filename}"`);

      // Send the file buffer
      res.send(fileData.buffer);

    } catch (error) {
      console.error('Error in downloadMaterialFile:', error);
      handleCanvasError(error, res, 'material file');
    }
  },

  /**
   * View a material file in browser (inline)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  viewMaterialFile: async (req, res) => {
    try {
      const { classId, materialId } = req.params;

      // Authenticate user (supports test mode and token auth for iframe access)
      const uid = await authenticateForView(req, res);
      if (!uid) return; // Response already sent

      console.log(`[MATERIALS API] Viewing material file ${materialId} for class ${classId}, user ${uid}`);
      console.log(`[MATERIALS API] Material ID type: ${typeof materialId}, value: "${materialId}"`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;

      // Don't validate materialId as numeric since external URLs might have non-numeric IDs
      if (!materialId) {
        return res.status(400).json({
          error: 'Invalid material ID provided',
          status: 'error'
        });
      }

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // First, try to get the material metadata to check if it's an external URL
      let isExternalUrl = false;
      let externalUrl = null;



      try {
        // Get the materials for this class to find the specific material
        const materialsData = await getMaterialsFromFirestore(uid, classId);
        let materials = [];

        if (materialsData && materialsData.length > 0) {
          materials = materialsData;

        } else {
          // Fetch fresh data from Canvas
          materials = await getMaterialsFromCanvas(classId, credentials);
        }

        // Find the specific material by ID
        const findMaterialById = (materials, targetId) => {
          for (const material of materials) {
            if (material.id && material.id.toString() === targetId.toString()) {
              return material;
            }
            // Check in nested materials if it's a folder
            if (material.materials && Array.isArray(material.materials)) {
              const found = findMaterialById(material.materials, targetId);
              if (found) return found;
            }
          }
          return null;
        };

        const material = findMaterialById(materials, materialId);

        if (material && material.type === 'externalurl' && material.external_url) {

          isExternalUrl = true;
          externalUrl = material.external_url;
        }

      } catch (materialError) {
        console.warn('Could not check material metadata for external URL, proceeding with file download:', materialError.message);
      }

      if (isExternalUrl && externalUrl) {
        console.log(`[MATERIALS API] Fetching external URL content: ${externalUrl}`);

        try {
          // Fetch the external URL content
          const response = await fetch(externalUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; Glide-Education-Platform/1.0)',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.5',
              'Accept-Encoding': 'gzip, deflate',
              'Connection': 'keep-alive'
            },
            timeout: 10000 // 10 second timeout
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const htmlContent = await response.text();

          // Process the HTML content to fix relative URLs
          const processedHtml = htmlContent.replace(
            /(href|src)="(?!https?:\/\/|\/\/|#)([^"]+)"/g,
            (match, attr, url) => {
              // Convert relative URLs to absolute URLs
              const baseUrl = new URL(externalUrl).origin;
              const absoluteUrl = new URL(url, externalUrl).href;
              return `${attr}="${absoluteUrl}"`;
            }
          );

          // Set appropriate headers for HTML viewing
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Disposition', 'inline');

          // Add CORS headers for browser viewing
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

          // Send the processed HTML content
          res.send(processedHtml);
          return;

        } catch (fetchError) {
          console.error('Failed to fetch external URL content:', fetchError);
          // Fall back to showing an error message in HTML format
          const errorHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <title>External Link</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 20px; text-align: center; }
                .error { color: #d32f2f; margin: 20px 0; }
                .link { color: #1976d2; text-decoration: none; }
                .link:hover { text-decoration: underline; }
              </style>
            </head>
            <body>
              <h2>External Link</h2>
              <p class="error">Unable to load content from external source.</p>
              <p>You can visit the link directly:</p>
              <p><a href="${externalUrl}" target="_blank" class="link">${externalUrl}</a></p>
            </body>
            </html>
          `;

          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.send(errorHtml);
          return;
        }
      }

      // Download the file from Canvas (for actual files, not external URLs)
      const fileData = await canvasService.downloadSubmissionFile(materialId, credentials);

      console.log('Material file data received for viewing:', {
        filename: fileData.filename,
        contentType: fileData.contentType,
        size: fileData.size,
        bufferSize: fileData.buffer ? fileData.buffer.length : 'no buffer'
      });

      // Check if the content is HTML (which indicates Canvas auth failure)
      const contentString = fileData.buffer.toString('utf8');
      const isHtmlContent = contentString.includes('<html') ||
                           contentString.includes('<!DOCTYPE') ||
                           contentString.includes('<title>') ||
                           contentString.trim().toLowerCase().startsWith('<!doctype html') ||
                           contentString.trim().toLowerCase().startsWith('<html');

      if (isHtmlContent) {
        console.error('Received HTML instead of file content - Canvas authentication failed');
        console.log('This usually means Canvas returned a login page instead of the file');

        // Return error instead of serving HTML login pages
        const errorHtml = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
              <h2>File Access Error</h2>
              <p>Unable to access this file from Canvas.</p>
              <p>This may be due to file permissions or Canvas authentication issues.</p>
              <p>Please try refreshing the page or contact support if the issue persists.</p>
            </body>
          </html>
        `;

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.send(errorHtml);
        return;
      }

      // Set appropriate headers for inline viewing (for non-HTML files)
      // For certain file types, don't set Content-Disposition to prevent auto-download
      const contentType = fileData.contentType || 'application/octet-stream';

      // Add CORS headers for browser viewing
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');

      // Handle Range requests for video/audio files (required for proper playback)
      const isMediaFile = contentType.startsWith('video/') || contentType.startsWith('audio/');
      const rangeHeader = req.headers.range;
      const fileSize = fileData.buffer.length;

      if (isMediaFile && rangeHeader) {
        // Parse Range header (e.g., "bytes=0-" or "bytes=100-200")
        const parts = rangeHeader.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        // Validate range
        if (start >= fileSize || end >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
          return res.end();
        }

        const chunkSize = end - start + 1;

        console.log(`[MATERIALS API] Serving video range: ${start}-${end}/${fileSize} (${chunkSize} bytes)`);

        res.status(206);
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', chunkSize);
        res.setHeader('Content-Disposition', `inline; filename="${fileData.filename}"`);

        // Send the requested chunk
        res.send(fileData.buffer.slice(start, end + 1));
        return;
      }

      // For media files without Range header, send full file with Accept-Ranges
      if (isMediaFile) {
        res.setHeader('Content-Type', contentType);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', fileSize);
        res.setHeader('Content-Disposition', `inline; filename="${fileData.filename}"`);
        res.send(fileData.buffer);
        return;
      }

      // For non-media files, use original logic
      res.setHeader('Content-Type', contentType);

      // Only set Content-Disposition for file types that browsers can display natively
      // Avoid setting it for Office documents to prevent auto-download
      const shouldSetDisposition = !contentType.includes('officedocument') &&
                                   !contentType.includes('msword') &&
                                   !contentType.includes('ms-powerpoint') &&
                                   !contentType.includes('ms-excel');

      if (shouldSetDisposition) {
        res.setHeader('Content-Disposition', `inline; filename="${fileData.filename}"`);
      }

      // Send the file buffer
      res.send(fileData.buffer);

    } catch (error) {
      console.error('Error in viewMaterialFile:', error);
      handleCanvasError(error, res, 'material file');
    }
  },

  /**
   * Get a preview URL for an office document (uses Canvas public_url + Google Docs Viewer)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getPreviewUrl: async (req, res) => {
    try {
      const { classId, materialId } = req.params;

      // Authenticate user (supports test mode and token auth for iframe access)
      const uid = await authenticateForView(req, res);
      if (!uid) return;

      if (!validateNumericId(classId, 'class', res)) return;
      if (!materialId) {
        return res.status(400).json({ error: 'Invalid material ID', status: 'error' });
      }

      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Get a signed public URL from Canvas
      const publicUrlData = await canvasService.getFilePublicUrl(materialId, credentials);

      if (!publicUrlData || !publicUrlData.public_url) {
        return res.status(404).json({ error: 'Preview not available for this file', status: 'error' });
      }

      // Construct Google Docs Viewer URL with the signed public URL
      const viewerUrl = `https://docs.google.com/gview?url=${encodeURIComponent(publicUrlData.public_url)}&embedded=true`;

      res.json({ previewUrl: viewerUrl, publicUrl: publicUrlData.public_url });
    } catch (error) {
      console.error('Error getting preview URL:', error);
      handleCanvasError(error, res, 'preview URL');
    }
  },

  /**
   * Get contents of a folder (files and subfolders)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getFolderContents: async (req, res) => {
    try {
      const { classId, folderId } = req.params;
      const { uid } = req.user;

      console.log(`[MATERIALS API] Getting folder contents for folder ${folderId} in class ${classId}, user ${uid}`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;
      if (!validateNumericId(folderId, 'folder', res)) return;

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Get all course materials (from Firestore or Canvas)
      // Then filter by folder_id to get contents of specific folder
      let allMaterials = await getMaterialsFromFirestore(uid, classId);

      if (!allMaterials || allMaterials.length === 0) {
        console.log(`[MATERIALS API] No materials in Firestore, fetching from Canvas...`);
        // Fetch fresh from Canvas
        allMaterials = await getMaterialsFromCanvas(classId, credentials);

        // Store for future use
        if (allMaterials.length > 0) {
          try {
            await storeMaterialsInFirestore(uid, classId, allMaterials);
          } catch (storeError) {
            console.error('Error storing materials:', storeError);
          }
        }
      }

      // Filter to get files in this folder and subfolders of this folder
      const folderIdNum = parseInt(folderId);
      const materials = [];

      // Debug: Log material counts and unique folder IDs
      const fileCount = allMaterials.filter(m => m.type === 'file').length;
      const folderCount = allMaterials.filter(m => m.type === 'folder').length;
      const uniqueFolderIds = [...new Set(allMaterials.filter(m => m.type === 'file').map(m => m.folder_id))];
      const uniqueParentFolderIds = [...new Set(allMaterials.filter(m => m.type === 'folder').map(m => m.parent_folder_id))];

      console.log(`[MATERIALS API] Total materials: ${allMaterials.length} (${fileCount} files, ${folderCount} folders)`);
      console.log(`[MATERIALS API] Looking for folder_id=${folderIdNum}`);
      console.log(`[MATERIALS API] Unique folder_ids in files: ${JSON.stringify(uniqueFolderIds.slice(0, 10))}`);
      console.log(`[MATERIALS API] Unique parent_folder_ids in folders: ${JSON.stringify(uniqueParentFolderIds.slice(0, 10))}`);

      allMaterials.forEach(material => {
        // Files: check if folder_id matches (handle both string and number)
        const materialFolderId = material.folder_id ? parseInt(material.folder_id) : null;
        const materialParentFolderId = material.parent_folder_id ? parseInt(material.parent_folder_id) : null;

        if (material.type === 'file' && materialFolderId === folderIdNum) {
          materials.push(material);
        }
        // Folders: check if parent_folder_id matches
        else if (material.type === 'folder' && materialParentFolderId === folderIdNum) {
          materials.push(material);
        }
      });

      console.log(`[MATERIALS API] Found ${materials.length} items in folder ${folderId}`);

      res.json({
        materials,
        count: materials.length,
        folder_id: folderIdNum,
        class_id: parseInt(classId),
        status: 'success'
      });

    } catch (error) {
      console.error('Error in getFolderContents:', error);
      handleCanvasError(error, res, 'folder');
    }
  },

  /**
   * Get Canvas page content
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getPageContent: async (req, res) => {
    try {
      const { classId, pageUrl } = req.params;
      const { uid } = req.user;

      console.log(`[MATERIALS API] Getting page ${pageUrl} for class ${classId}, user ${uid}`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;

      if (!pageUrl) {
        return res.status(400).json({
          error: 'Page URL or ID is required',
          status: 'error'
        });
      }

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Get page content from Canvas with caching
      const cacheKey = `page_content_${uid}_${classId}_${pageUrl}`;
      const pageData = await cacheService.getCachedOrFetch(
        'courses',
        cacheKey,
        async () => {
          const page = await canvasService.getCoursePage(classId, pageUrl, credentials);

          if (!page || page.error) {
            throw new Error(page?.error || 'Page not found');
          }

          return {
            page_id: page.page_id,
            url: page.url,
            title: page.title,
            body: page.body || '',
            created_at: page.created_at,
            updated_at: page.updated_at,
            published: page.published,
            editing_roles: page.editing_roles
          };
        },
        1800, // 30 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid,
          classId: classId,
          pageUrl: pageUrl
        }
      );

      // Process video iframes in the page body - replace Canvas media iframes with native video tags
      let processedBody = pageData.body;
      if (processedBody) {
        // Log all iframes for debugging
        const allIframes = processedBody.match(/<iframe[^>]*>/gi) || [];
        if (allIframes.length > 0) {
          console.log(`[MATERIALS API] Found ${allIframes.length} iframe(s) in page ${pageUrl}:`);
          allIframes.forEach((iframe, i) => console.log(`  iframe ${i}:`, iframe.substring(0, 300)));
        }

        // Match iframes with data-media-id, media_objects_iframe, or media_attachments_iframe in src
        const mediaIframeRegex = /<iframe[^>]*(?:data-media-id=["']([^"']+)["']|src=["'][^"']*\/media_(?:objects|attachments)_iframe\/([^?"']+)[^"']*["'])[^>]*>[\s\S]*?<\/iframe>/gi;
        const matches = [...processedBody.matchAll(mediaIframeRegex)];

        if (matches.length > 0) {
          console.log(`[MATERIALS API] Found ${matches.length} media iframe(s) to process`);
          const replacements = await Promise.all(
            matches.map(async (match) => {
              const mediaId = match[1] || match[2];
              console.log(`[MATERIALS API] Processing media iframe, mediaId: ${mediaId}`);
              if (!mediaId) return { original: match[0], replacement: match[0] };

              try {
                const mediaObject = await canvasService.getMediaObject(mediaId, credentials);
                const sources = mediaObject?.media_sources || [];

                if (sources.length === 0) return { original: match[0], replacement: match[0] };

                // Pick the best source - prefer mp4, then highest resolution
                const mp4Sources = sources.filter(s => s.content_type === 'video/mp4');
                const bestSource = mp4Sources.length > 0
                  ? mp4Sources.reduce((a, b) => (parseInt(b.height) || 0) > (parseInt(a.height) || 0) ? b : a)
                  : sources[0];

                // Extract dimensions from original iframe
                const widthMatch = match[0].match(/width[:\s]*["']?(\d+)/);
                const heightMatch = match[0].match(/height[:\s]*["']?(\d+)/);
                const width = widthMatch ? widthMatch[1] : '100%';
                const height = heightMatch ? heightMatch[1] : 'auto';

                const titleMatch = match[0].match(/title=["']([^"']+)["']/);
                const title = titleMatch ? titleMatch[1] : 'Video';

                const videoHtml = `<video controls style="width: ${width}${String(width).includes('%') ? '' : 'px'}; max-width: 100%; border-radius: 8px;" title="${title}">` +
                  sources
                    .filter(s => s.url)
                    .map(s => `<source src="${s.url}" type="${s.content_type || 'video/mp4'}">`)
                    .join('') +
                  'Your browser does not support the video tag.</video>';

                return { original: match[0], replacement: videoHtml };
              } catch (err) {
                console.error(`[MATERIALS API] Failed to resolve media ${mediaId}:`, err.message);
                return { original: match[0], replacement: match[0] };
              }
            })
          );

          for (const { original, replacement } of replacements) {
            processedBody = processedBody.replace(original, replacement);
          }
        }
      }

      res.json({
        ...pageData,
        body: processedBody,
        class_id: parseInt(classId),
        status: 'success'
      });

    } catch (error) {
      console.error('Error in getPageContent:', error);
      handleCanvasError(error, res, 'page');
    }
  },

  /**
   * View syllabus content
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  viewSyllabus: async (req, res) => {
    try {
      const { classId } = req.params;

      // Authenticate user (supports test mode and token auth for iframe access)
      const uid = await authenticateForView(req, res);
      if (!uid) return; // Response already sent

      console.log(`[MATERIALS API] Viewing syllabus for class ${classId}, user ${uid}`);

      // Validate parameters
      if (!validateNumericId(classId, 'class', res)) return;

      // Get user's Canvas credentials
      const credentials = await getCredentials(req);
      if (!credentials) return sendCredentialError(res);

      // Get syllabus content from Canvas
      const syllabus = await canvasService.getCourseSyllabus(classId, credentials);

      if (!syllabus || !syllabus.syllabus_body || !syllabus.syllabus_body.trim()) {
        return res.status(404).json({
          error: 'Syllabus not found or empty for this course',
          status: 'error'
        });
      }

      console.log('Syllabus content retrieved for viewing:', {
        courseId: classId,
        contentLength: syllabus.syllabus_body.length,
        hasContent: !!syllabus.syllabus_body.trim()
      });

      // Check if syllabus_body is just a link to a PDF file
      let syllabusContent = syllabus.syllabus_body;
      const isPdfLink = syllabusContent.includes('instructure_file_link') &&
                       (syllabusContent.includes('.pdf') || syllabusContent.includes('.docx'));

      if (isPdfLink) {
        console.log('Syllabus appears to be a link to a PDF/DOCX file, attempting to extract file URL...');

        // Extract the file URL from the HTML
        const urlMatch = syllabusContent.match(/href="([^"]*files\/[^"]*)/);
        if (urlMatch) {
          const fileUrl = urlMatch[1];
          console.log('Extracted file URL:', fileUrl);

          try {
            // Fetch the file content from Canvas
            const fileResponse = await canvasService.makeCanvasRequest(fileUrl, credentials);

            if (fileResponse && fileResponse.url) {
              // Get the direct download URL
              const downloadUrl = fileResponse.url;
              console.log('Got direct download URL:', downloadUrl);

              // For now, we'll display a message indicating this is a PDF/DOCX file
              // In the future, we could implement PDF text extraction here
              syllabusContent = `
                <div style="padding: 20px; font-family: Arial, sans-serif; line-height: 1.6;">
                  <h2>Course Syllabus</h2>
                  <p><strong>Note:</strong> This syllabus is available as a downloadable file.</p>
                  <p>The complete syllabus content including course communication policies, grading information, and other important details is contained in the attached document.</p>
                  <div style="margin: 20px 0; padding: 15px; background-color: #f0f8ff; border-left: 4px solid #4169E1; border-radius: 4px;">
                    <p><strong>📄 Download the complete syllabus:</strong></p>
                    <a href="${downloadUrl}" target="_blank" style="color: #4169E1; text-decoration: none; font-weight: bold;">
                      📥 Download Syllabus Document
                    </a>
                  </div>
                  <p><em>Please download and review the complete syllabus document for all course policies, communication guidelines, and requirements.</em></p>
                </div>
              `;
            }
          } catch (fileError) {
            console.error('Error fetching syllabus file:', fileError);
            // Fall back to original content if file fetch fails
          }
        }
      }

      // Set appropriate headers for HTML content
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="syllabus-${classId}.html"`);

      // Add CORS headers for browser viewing
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      // Clean up duplicate content in syllabus HTML
      let cleanedSyllabusContent = syllabusContent;

      // Remove duplicate sections by checking for repeated patterns
      // Split by common Canvas syllabus section markers
      const sections = cleanedSyllabusContent.split(/<h1[^>]*>Syllabus<\/h1>/i);

      if (sections.length > 2) {
        // If we have more than 2 sections (empty + content + duplicate), keep only the first content section
        cleanedSyllabusContent = sections[0] + '<h1 class="ic-Action-header__Heading">Syllabus</h1>' + sections[1];
      }

      // Replace Canvas file URLs with our internal URLs to prevent redirects
      // Pattern: https://canvas.instructure.com/courses/{courseId}/files/{fileId}?verifier=...
      const canvasFileUrlPattern = /https:\/\/canvas\.instructure\.com\/courses\/(\d+)\/files\/(\d+)(\?[^"'\s]*)?/g;
      cleanedSyllabusContent = cleanedSyllabusContent.replace(canvasFileUrlPattern, (match, courseId, fileId, queryParams) => {
        // Replace with our internal material view URL
        const baseUrl = process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL || 'https://your-domain.com' : 'http://localhost:3001';
        return `${baseUrl}/api/classes/${courseId}/materials/${fileId}/view?token=${encodeURIComponent(token || '')}`;
      });

      // Add JavaScript to handle link clicks and open in parent window's MaterialViewer
      const linkHandlerScript = `
        <script>
          document.addEventListener('DOMContentLoaded', function() {
            // Find all links that point to our internal material URLs
            const materialLinks = document.querySelectorAll('a[href*="/api/classes/"][href*="/materials/"]');

            materialLinks.forEach(function(link) {
              link.addEventListener('click', function(e) {
                e.preventDefault();

                // Extract material ID from the URL
                const href = link.getAttribute('href');
                const match = href.match(/\\/materials\\/(\\d+)\\/view/);

                if (match && window.parent) {
                  const materialId = match[1];

                  // Post message to parent window to open material
                  window.parent.postMessage({
                    type: 'OPEN_MATERIAL',
                    materialId: materialId,
                    classId: '${classId}',
                    materialName: link.textContent || 'Document'
                  }, '*');
                }
              });
            });
          });
        </script>
      `;

      // Add the script to the content
      cleanedSyllabusContent = cleanedSyllabusContent + linkHandlerScript;

      // Send the cleaned syllabus HTML content
      res.send(cleanedSyllabusContent);

    } catch (error) {
      console.error('Error in viewSyllabus:', error);
      handleCanvasError(error, res, 'syllabus');
    }
  }
};

/**
 * Get materials from Firestore
 * @param {string} uid - User ID
 * @param {string} classId - Class ID
 * @returns {Promise<Array|null>} Materials data or null
 */
async function getMaterialsFromFirestore(uid, classId) {
  try {
    const userMaterialsRef = db.collection('users').doc(uid).collection('materials');
    const materialsSnapshot = await userMaterialsRef.where('course_id', '==', parseInt(classId)).get();

    if (materialsSnapshot.empty) {
      return null;
    }

    const materials = [];
    materialsSnapshot.forEach(doc => {
      materials.push({ id: doc.id, ...doc.data() });
    });

    return materials;
  } catch (error) {
    console.error('Error getting materials from Firestore:', error);
    return null;
  }
}

/**
 * Get materials from Canvas API
 * @param {string} classId - Class ID
 * @param {Object} credentials - Canvas credentials
 * @returns {Promise<Array>} Materials array
 */
async function getMaterialsFromCanvas(classId, credentials) {
  try {
    let files = [];
    let folders = [];
    let syllabus = null;
    let modules = [];

    [files, folders, syllabus, modules] = await Promise.all([
      canvasService.getCourseFiles(classId, credentials),
      canvasService.getCourseFolders(classId, credentials),
      canvasService.getCourseSyllabus(classId, credentials),
      canvasService.getCourseModules(classId, credentials)
    ]);

    // Validate and sanitize the response data
    if (!Array.isArray(files)) files = [];
    if (!Array.isArray(folders)) folders = [];
    if (syllabus && typeof syllabus === 'object' && syllabus.error) syllabus = null;
    if (!Array.isArray(modules)) modules = [];

    return processMaterialsData(files, folders, modules, syllabus, classId);
  } catch (error) {
    console.error('Error getting materials from Canvas:', error);
    return [];
  }
}

/**
 * Check if materials data is fresh (less than 10 minutes old)
 * @param {string} uid - User ID
 * @param {string} classId - Class ID
 * @returns {Promise<boolean>} Whether data is fresh
 */
async function isMaterialsDataFresh(uid, classId) {
  try {
    const metadataRef = db.collection('users').doc(uid).collection('materials').doc('_metadata');
    const metadataDoc = await metadataRef.get();

    if (!metadataDoc.exists) {
      return false;
    }

    const metadata = metadataDoc.data();
    const lastSync = metadata[`course_${classId}_last_sync`];

    if (!lastSync) {
      return false;
    }

    // Reduced from 1 hour to 10 minutes for more frequent updates
    // This ensures users get fresh module data when clicking Materials tab
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    return lastSync.toDate() > tenMinutesAgo;
  } catch (error) {
    console.error('Error checking materials data freshness:', error);
    return false;
  }
}

/**
 * Process and combine files, folders, modules, and syllabus into materials format
 * @param {Array} files - Canvas files
 * @param {Array} folders - Canvas folders
 * @param {Array} modules - Canvas modules with items
 * @param {Object} syllabus - Canvas course with syllabus content
 * @param {string} classId - Class ID
 * @returns {Array} Processed materials
 */
function processMaterialsData(files, folders, modules, syllabus, classId) {
  const materials = [];

  // Ensure files, folders, and modules are arrays (defensive programming)
  const safeFiles = Array.isArray(files) ? files : [];
  const safeFolders = Array.isArray(folders) ? folders : [];
  const safeModules = Array.isArray(modules) ? modules : [];

  // Add syllabus as the first item if it exists and has content
  let syllabusFileCreated = false;
  if (syllabus && syllabus.syllabus_body && syllabus.syllabus_body.trim()) {
    // Clean up duplicate content in syllabus HTML
    let cleanedSyllabusContent = syllabus.syllabus_body;

    // Check if syllabus_body is just a link to a PDF/DOCX file and enhance it
    const isPdfLink = cleanedSyllabusContent.includes('instructure_file_link') &&
                     (cleanedSyllabusContent.includes('.pdf') || cleanedSyllabusContent.includes('.docx'));

    if (isPdfLink) {
      console.log('[MATERIALS] Syllabus appears to be a link to a PDF/DOCX file, extracting file ID...');

      // Extract the file name from the HTML
      const fileNameMatch = cleanedSyllabusContent.match(/title="([^"]*\.(?:pdf|docx)[^"]*)"/i);
      const fileName = fileNameMatch ? fileNameMatch[1] : 'Course Syllabus.pdf';

      // Extract the file ID from Canvas URL pattern
      // Pattern: https://canvas.instructure.com/courses/{courseId}/files/{fileId}?verifier=...
      const canvasFileIdMatch = cleanedSyllabusContent.match(/\/files\/(\d+)(?:\?|&|")/);
      const fileId = canvasFileIdMatch ? parseInt(canvasFileIdMatch[1]) : null;

      if (fileId) {
        console.log('[MATERIALS] Extracted file ID:', fileId);
        console.log('[MATERIALS] Extracted file name:', fileName);

        // Instead of creating HTML content, create a proper file material
        // This will allow the PDF to be viewed directly in MaterialViewer
        materials.push({
          id: fileId,
          type: 'file',
          name: 'Course Syllabus',
          filename: fileName,
          size: 0, // Size will be determined when file is accessed
          content_type: fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          mime_class: fileName.toLowerCase().endsWith('.pdf') ? 'pdf' : 'doc',
          url: null, // Will be fetched from Canvas when needed
          created_at: syllabus.created_at || new Date().toISOString(),
          updated_at: syllabus.updated_at || new Date().toISOString(),
          folder_id: null,
          course_id: parseInt(classId),
          locked: false,
          hidden: false,
          thumbnail_url: null,
          is_syllabus_file: true // Flag to indicate this came from syllabus
        });

        // Mark that we created a file material from the syllabus
        syllabusFileCreated = true;
      } else {
        console.log('[MATERIALS] Could not extract file ID from syllabus content, falling back to HTML display');
        // Fall back to the original HTML content creation if we can't extract file ID
        // Extract the file URL from the HTML
        const urlMatch = cleanedSyllabusContent.match(/href="([^"]*files\/[^"]*)/);
        const fileUrl = urlMatch ? urlMatch[1] : null;

        if (fileUrl) {
          console.log('[MATERIALS] Extracted file URL:', fileUrl);
          console.log('[MATERIALS] Extracted file name:', fileName);

          // Create enhanced content that explains this is a downloadable syllabus
          cleanedSyllabusContent = `
            <div style="padding: 30px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #1f2937; margin-bottom: 10px; font-size: 2.5em; font-weight: 600;">Course Syllabus</h1>
                <p style="color: #6b7280; font-size: 1.1em;">Complete course information and policies</p>
              </div>

              <div style="background: linear-gradient(135deg, #4169E1 0%, #3b5998 100%); color: white; padding: 25px; border-radius: 12px; margin-bottom: 30px; text-align: center; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <div style="font-size: 3em; margin-bottom: 15px;">📄</div>
                <h2 style="margin: 0 0 10px 0; font-size: 1.4em; font-weight: 600;">Downloadable Syllabus</h2>
                <p style="margin: 0 0 20px 0; opacity: 0.9; font-size: 1.1em;">The complete syllabus including course communication policies, grading information, and all course requirements is available in the document below.</p>
                <a href="${fileUrl}" target="_blank" style="display: inline-block; background: rgba(255, 255, 255, 0.2); color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 1.1em; border: 2px solid rgba(255, 255, 255, 0.3); transition: all 0.3s ease;">
                  📥 Download ${fileName}
                </a>
              </div>

              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
                <h3 style="color: #1f2937; margin: 0 0 15px 0; font-size: 1.2em; font-weight: 600;">� What's Included in the Syllabus:</h3>
                <ul style="color: #4b5563; margin: 0; padding-left: 20px; line-height: 1.8;">
                  <li><strong>Course Communication:</strong> Email response times and feedback policies</li>
                  <li><strong>Grading Policies:</strong> Assignment weights and grading criteria</li>
                  <li><strong>Course Schedule:</strong> Important dates and deadlines</li>
                  <li><strong>Academic Policies:</strong> Attendance, late work, and academic integrity</li>
                  <li><strong>Course Objectives:</strong> Learning outcomes and expectations</li>
                </ul>
              </div>

              <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 15px; text-align: center;">
                <p style="margin: 0; color: #92400e; font-weight: 500;">
                  � <strong>Important:</strong> Please download and review the complete syllabus document for all course policies and requirements.
                </p>
              </div>
            </div>
          `;
        }
      }
    }

    // Remove duplicate sections by checking for repeated patterns
    const sections = cleanedSyllabusContent.split(/<h1[^>]*>Syllabus<\/h1>/i);

    if (sections.length > 2) {
      // If we have more than 2 sections (empty + content + duplicate), keep only the first content section
      cleanedSyllabusContent = sections[0] + '<h1 class="ic-Action-header__Heading">Syllabus</h1>' + sections[1];
    }

    // Replace Canvas file URLs with our internal URLs to prevent redirects
    // Pattern: https://canvas.instructure.com/courses/{courseId}/files/{fileId}?verifier=...
    const canvasFileUrlPattern = /https:\/\/canvas\.instructure\.com\/courses\/(\d+)\/files\/(\d+)(\?[^"'\s]*)?/g;
    cleanedSyllabusContent = cleanedSyllabusContent.replace(canvasFileUrlPattern, (match, courseId, fileId, queryParams) => {
      // Replace with our internal material view URL (token will be added by frontend)
      const baseUrl = process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL || 'https://your-domain.com' : 'http://localhost:3001';
      return `${baseUrl}/api/classes/${courseId}/materials/${fileId}/view`;
    });

    // Add JavaScript to handle link clicks and open in parent window's MaterialViewer
    const linkHandlerScript = `
      <script>
        document.addEventListener('DOMContentLoaded', function() {
          // Find all links that point to our internal material URLs
          const materialLinks = document.querySelectorAll('a[href*="/api/classes/"][href*="/materials/"]');

          materialLinks.forEach(function(link) {
            link.addEventListener('click', function(e) {
              e.preventDefault();

              // Extract material ID from the URL
              const href = link.getAttribute('href');
              const match = href.match(/\\/materials\\/(\\d+)\\/view/);

              if (match && window.parent) {
                const materialId = match[1];

                // Post message to parent window to open material
                window.parent.postMessage({
                  type: 'OPEN_MATERIAL',
                  materialId: materialId,
                  classId: '${classId}',
                  materialName: link.textContent || 'Document'
                }, '*');
              }
            });
          });
        });
      </script>
    `;

    // Add the script to the content
    cleanedSyllabusContent = cleanedSyllabusContent + linkHandlerScript;

    // Only create HTML syllabus material if we didn't create a file material from the syllabus
    if (!syllabusFileCreated) {
      materials.push({
        id: `syllabus_${classId}`,
        type: 'syllabus',
        name: 'Course Syllabus',
        content: cleanedSyllabusContent,
        size: cleanedSyllabusContent.length,
        content_type: 'text/html',
        mime_class: 'html',
        course_id: parseInt(classId),
        created_at: syllabus.created_at || new Date().toISOString(),
        updated_at: syllabus.updated_at || new Date().toISOString(),
        locked: false,
        hidden: false
      });
    }
  }

  // Check if we have an official course syllabus (either HTML or file)
  const hasOfficialSyllabus = (syllabus && syllabus.syllabus_body && syllabus.syllabus_body.trim()) || syllabusFileCreated;

  // Process files
  safeFiles.forEach(file => {
    const fileName = file.display_name || file.filename;

    // Skip files with "syllabus" in the name if we already have an official course syllabus
    if (hasOfficialSyllabus && fileName.toLowerCase().includes('syllabus')) {
      return;
    }

    materials.push({
      id: file.id,
      type: 'file',
      name: fileName,
      filename: file.filename,
      size: file.size,
      content_type: file['content-type'],
      mime_class: file.mime_class,
      url: file.url,
      created_at: file.created_at,
      updated_at: file.updated_at,
      folder_id: file.folder_id,
      course_id: parseInt(classId),
      locked: file.locked || false,
      hidden: file.hidden || false,
      thumbnail_url: file.thumbnail_url
    });
  });
  
  // Process folders
  safeFolders.forEach(folder => {
    materials.push({
      id: folder.id,
      type: 'folder',
      name: folder.name,
      full_name: folder.full_name,
      files_count: folder.files_count,
      folders_count: folder.folders_count,
      parent_folder_id: folder.parent_folder_id,
      course_id: parseInt(classId),
      created_at: folder.created_at,
      updated_at: folder.updated_at,
      locked: folder.locked || false,
      hidden: folder.hidden || false,
      for_submissions: folder.for_submissions || false
    });
  });

  // Process modules and their items
  safeModules.forEach(module => {
    if (module.items && Array.isArray(module.items)) {
      module.items.forEach(item => {
        // Only process file-type module items
        if (item.type === 'File' && item.content_id) {
          // Improve content type detection based on filename
          const filename = item.title || '';

          // Skip files with "syllabus" in the name if we already have an official course syllabus
          if (hasOfficialSyllabus && filename.toLowerCase().includes('syllabus')) {
            return;
          }

          const detectedContentType = detectContentTypeFromFilename(filename);
          const detectedMimeClass = detectMimeClassFromContentType(detectedContentType);

          materials.push({
            id: item.content_id,
            type: 'file',
            name: item.title,
            filename: item.title,
            size: item.content_details?.size || 0,
            content_type: item.content_details?.content_type || detectedContentType,
            mime_class: item.content_details?.mime_class || detectedMimeClass,
            url: item.url,
            html_url: item.html_url,
            external_url: item.external_url,
            created_at: item.content_details?.created_at || new Date().toISOString(),
            updated_at: item.content_details?.updated_at || new Date().toISOString(),
            course_id: parseInt(classId),
            module_id: module.id,
            module_name: module.name,
            locked: item.content_details?.locked_for_user || false,
            hidden: false,
            source: 'module'
          });
        }
        // Process other types of module items (Pages, Assignments, etc.) as materials
        else if (['Page', 'Assignment', 'Quiz', 'Discussion', 'ExternalUrl', 'ExternalTool'].includes(item.type)) {
          const itemTitle = item.title || '';

          // Skip items with "syllabus" in the name if we already have an official course syllabus
          if (hasOfficialSyllabus && itemTitle.toLowerCase().includes('syllabus')) {
            return;
          }

          // Create material object with only defined values
          // For external URLs, use the item.id instead of content_id
          const materialId = item.type === 'ExternalUrl' ? item.id : (item.content_id || item.id);

          const materialData = {
            id: materialId,
            type: item.type.toLowerCase(),
            name: item.title,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            course_id: parseInt(classId),
            module_id: module.id,
            module_name: module.name,
            locked: item.content_details?.locked_for_user || false,
            hidden: false,
            source: 'module'
          };



          // Only add URL fields if they are defined
          if (item.url) materialData.url = item.url;
          if (item.html_url) materialData.html_url = item.html_url;
          if (item.external_url) materialData.external_url = item.external_url;
          if (item.page_url) materialData.page_url = item.page_url;



          materials.push(materialData);
        }
      });
    }
  });

  return materials;
}

/**
 * Store materials in Firestore
 * @param {string} uid - User ID
 * @param {string} classId - Class ID
 * @param {Array} materials - Materials to store
 */
async function storeMaterialsInFirestore(uid, classId, materials) {
  const batch = db.batch();
  const userMaterialsRef = db.collection('users').doc(uid).collection('materials');
  
  // Clear existing materials for this course
  const existingSnapshot = await userMaterialsRef.where('course_id', '==', parseInt(classId)).get();
  existingSnapshot.forEach(doc => {
    batch.delete(doc.ref);
  });
  
  // Add new materials
  materials.forEach(material => {
    const docRef = userMaterialsRef.doc(`${classId}_${material.type}_${material.id}`);

    // Clean the material data to remove undefined values
    const cleanMaterial = Object.fromEntries(
      Object.entries({
        ...material,
        lastSyncedAt: new Date(),
        dataSource: 'canvas'
      }).filter(([key, value]) => value !== undefined)
    );

    batch.set(docRef, cleanMaterial);
  });
  
  // Update metadata
  const metadataRef = userMaterialsRef.doc('_metadata');
  batch.set(metadataRef, {
    [`course_${classId}_last_sync`]: new Date(),
    [`course_${classId}_count`]: materials.length
  }, { merge: true });
  
  await batch.commit();
}

/**
 * Detect content type from filename extension
 * @param {string} filename - The filename
 * @returns {string} Detected content type
 */
function detectContentTypeFromFilename(filename) {
  if (!filename) return 'application/octet-stream';

  const extension = filename.split('.').pop()?.toLowerCase();

  const contentTypeMap = {
    // Documents
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ppt': 'application/vnd.ms-powerpoint',
    'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'txt': 'text/plain',
    'rtf': 'application/rtf',
    'odt': 'application/vnd.oasis.opendocument.text',
    'ods': 'application/vnd.oasis.opendocument.spreadsheet',
    'odp': 'application/vnd.oasis.opendocument.presentation',

    // Images
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'svg': 'image/svg+xml',
    'webp': 'image/webp',
    'tiff': 'image/tiff',
    'tif': 'image/tiff',

    // Videos
    'mp4': 'video/mp4',
    'avi': 'video/x-msvideo',
    'mov': 'video/quicktime',
    'wmv': 'video/x-ms-wmv',
    'flv': 'video/x-flv',
    'webm': 'video/webm',
    'mkv': 'video/x-matroska',

    // Audio
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'ogg': 'audio/ogg',
    'aac': 'audio/aac',
    'flac': 'audio/flac',
    'm4a': 'audio/mp4',

    // Archives
    'zip': 'application/zip',
    'rar': 'application/x-rar-compressed',
    '7z': 'application/x-7z-compressed',
    'tar': 'application/x-tar',
    'gz': 'application/gzip',

    // Web
    'html': 'text/html',
    'htm': 'text/html',
    'css': 'text/css',
    'js': 'application/javascript',
    'json': 'application/json',
    'xml': 'application/xml'
  };

  return contentTypeMap[extension] || 'application/octet-stream';
}

/**
 * Detect mime class from content type
 * @param {string} contentType - The content type
 * @returns {string} Detected mime class
 */
function detectMimeClassFromContentType(contentType) {
  if (!contentType) return 'file';

  if (contentType.startsWith('image/')) return 'image';
  if (contentType.startsWith('video/')) return 'video';
  if (contentType.startsWith('audio/')) return 'audio';
  if (contentType.startsWith('text/')) return 'text';
  if (contentType === 'application/pdf') return 'pdf';
  if (contentType.includes('document') || contentType.includes('msword') ||
      contentType.includes('spreadsheet') || contentType.includes('presentation')) return 'doc';

  return 'file';
}

/**
 * Background fetch and store materials for a course
 * Used during user setup to preload materials
 * @param {string} uid - User ID
 * @param {string} classId - Class ID
 * @param {Object} credentials - Canvas credentials
 */
materialsController.backgroundFetchAndStoreMaterials = async (uid, classId, credentials) => {
  try {
    console.log(`[BACKGROUND MATERIALS] Fetching materials for class ${classId}, user ${uid}`);

    // Fetch materials from Canvas API
    let files = [];
    let folders = [];
    let syllabus = null;
    let modules = [];

    try {
      [files, folders, syllabus, modules] = await Promise.all([
        canvasService.getCourseFiles(classId, credentials),
        canvasService.getCourseFolders(classId, credentials),
        canvasService.getCourseSyllabus(classId, credentials),
        canvasService.getCourseModules(classId, credentials)
      ]);
    } catch (canvasError) {
      console.error(`[BACKGROUND MATERIALS] Canvas API error for class ${classId}:`, canvasError.message);
      // Don't throw - just skip this course
      return;
    }

    // Validate and sanitize the response data
    if (!Array.isArray(files)) files = [];
    if (!Array.isArray(folders)) folders = [];
    if (syllabus && typeof syllabus === 'object' && syllabus.error) syllabus = null;
    if (!Array.isArray(modules)) modules = [];

    console.log(`[BACKGROUND MATERIALS] Retrieved ${files.length} files, ${folders.length} folders, ${modules.length} modules for class ${classId}`);

    // Process and combine materials
    const materials = processMaterialsData(files, folders, modules, syllabus, classId);

    // Store in Firestore
    if (materials.length > 0) {
      await storeMaterialsInFirestore(uid, classId, materials);
      console.log(`[BACKGROUND MATERIALS] Stored ${materials.length} materials in Firestore for class ${classId}`);
    } else {
      console.log(`[BACKGROUND MATERIALS] No materials to store for class ${classId}`);
    }
  } catch (error) {
    console.error(`[BACKGROUND MATERIALS] Error fetching materials for class ${classId}:`, error);
    // Don't throw - just log the error
  }
};

module.exports = materialsController;
