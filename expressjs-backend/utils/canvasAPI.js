const axios = require('axios');
const { ultraOptimizedHttpsAgent } = require('./assignmentSemesterOptimizer');

/**
 * Create an ultra-optimized Canvas API client with connection pooling
 * @param {Object} credentials - Canvas API credentials
 * @returns {Object} - Axios instance configured for Canvas API with optimizations
 */
function createCanvasClient(credentials = {}) {
  const { canvasUrl, canvasApiKey } = credentials;

  // Use provided credentials or throw an error
  if (!canvasUrl || !canvasApiKey) {
    throw new Error('Canvas URL and API key are required');
  }

  // Create ultra-optimized Axios instance with connection pooling
  return axios.create({
    baseURL: canvasUrl,
    headers: {
      'Authorization': `Bearer ${canvasApiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive'
    },
    httpsAgent: ultraOptimizedHttpsAgent,
    timeout: 30000,
    maxRedirects: 3,
    maxContentLength: 100 * 1024 * 1024, // 100MB
    maxBodyLength: 100 * 1024 * 1024 // 100MB
  });
}

/**
 * Function to handle paginated API requests with ultra-optimized pagination
 * @param {string} url - API endpoint URL
 * @param {Object} options - Options for the request
 * @returns {Promise<Array|Object>} - Resolved data from all pages
 */
async function fetchAllPages(url, options = {}) {
  const {
    silentErrors = false,
    maxPages = 10,
    logTiming = true, // Enable timing by default for performance debugging
    canvasUrl,
    canvasApiKey
  } = options;

  const startTime = Date.now();

  // Create ultra-optimized Canvas API client with connection pooling
  const canvasClient = createCanvasClient({ canvasUrl, canvasApiKey });

  let allData = [];
  let nextUrl = url;
  let pageCount = 0;
  let timings = [];
  let totalBytes = 0;

  while (nextUrl && pageCount < maxPages) {
    const pageStartTime = Date.now();
    pageCount++;

    try {
      // Don't use cache buster for GET requests - it defeats our caching strategy
      const response = await canvasClient.get(nextUrl);
      const data = response.data;
      
      // Track response size for performance debugging
      const responseSize = JSON.stringify(data).length;
      totalBytes += responseSize;

      const pageEndTime = Date.now();
      const pageDuration = pageEndTime - pageStartTime;

      if (logTiming) {
        timings.push({
          page: pageCount,
          url: nextUrl,
          durationMs: pageDuration,
          dataSize: Array.isArray(data) ? data.length : 1,
          responseSize: responseSize,
          rateLimit: response.headers['x-rate-limit-remaining'],
          rateLimitReset: response.headers['x-rate-limit-reset']
        });
      }

      if (Array.isArray(data)) {
        allData = [...allData, ...data];

        // If we got fewer items than the page size, we're probably at the end
        // This helps avoid an extra request in many cases
        if (data.length === 0 || (url.includes('per_page=') && data.length < parseInt(url.match(/per_page=(\d+)/)[1]))) {
          break;
        }
      } else {
        // If response is not an array, just return it
        return data;
      }

      // Check for pagination links in the Link header
      const linkHeader = response.headers.link;
      if (linkHeader) {
        const nextLink = linkHeader.split(',').find(link => link.includes('rel="next"'));
        if (nextLink) {
          const match = nextLink.match(/<([^>]+)>/);
          if (match) {
            // Extract just the path from the full URL
            const fullNextUrl = match[1];
            nextUrl = fullNextUrl.replace(canvasUrl, '');
          } else {
            nextUrl = null;
          }
        } else {
          nextUrl = null;
        }
      } else {
        nextUrl = null;
      }
    } catch (error) {
      if (error.response && error.response.status === 401) {
        const expiredError = new Error('Canvas API key expired or invalid');
        expiredError.code = 'CANVAS_API_KEY_EXPIRED';
        expiredError.status = 401;
        throw expiredError;
      } else if (error.response && error.response.status === 403) {
        return silentErrors ? [] : { error: 'Permission denied', status: 403 };
      } else if (error.response && error.response.status === 404) {
        const notFoundError = new Error('Resource not found in Canvas');
        notFoundError.code = 'CANVAS_RESOURCE_NOT_FOUND';
        notFoundError.status = 404;
        throw notFoundError;
      } else {
        if (silentErrors) {
          return [];
        } else {
          throw error;
        }
      }
    }
  }

  return allData;
}

/**
 * Function to handle single Canvas API requests (POST, PUT, DELETE)
 * @param {string} url - API endpoint URL
 * @param {Object} requestOptions - Request options (method, body, headers)
 * @param {Object} credentials - Canvas API credentials
 * @returns {Promise<Object>} - Response data
 */
async function fetchCanvasAPI(url, requestOptions = {}, credentials = {}) {
  const { canvasUrl, canvasApiKey } = credentials;

  if (!canvasUrl || !canvasApiKey) {
    throw new Error('Canvas URL and API key are required');
  }

  const {
    method = 'GET',
    body = null,
    headers = {}
  } = requestOptions;

  try {
    const response = await fetch(`${canvasUrl}${url}`, {
      method,
      headers: {
        'Authorization': `Bearer ${canvasApiKey}`,
        'Accept': 'application/json',
        ...headers
      },
      body
    });

    if (!response.ok) {
      const errorText = await response.text();

      // Handle specific Canvas API errors
      if (response.status === 401) {
        // Canvas API key is invalid or expired
        const error = new Error('Canvas API key expired or invalid');
        error.code = 'CANVAS_API_KEY_EXPIRED';
        error.status = 401;
        throw error;
      } else if (response.status === 403) {
        // Check for require_initial_post error
        if (errorText.includes('require_initial_post')) {
          const error = new Error('Initial post required before viewing discussion');
          error.code = 'REQUIRE_INITIAL_POST';
          error.status = 403;
          throw error;
        }
      }

      throw new Error(`Canvas API error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

module.exports = { fetchAllPages, fetchCanvasAPI };
