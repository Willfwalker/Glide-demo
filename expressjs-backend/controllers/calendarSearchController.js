const calendarSearchService = require('../services/calendarSearchService');
const cacheService = require('../services/cacheService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');

/**
 * Calendar Search Controller
 * Handles API endpoints for comprehensive class schedule search
 */
const calendarSearchController = {
  /**
   * Search for class schedules across all sources
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  searchClassSchedules: async (req, res) => {
    try {
      const { uid } = req.user;
      const options = req.body || {};

      console.log('Calendar search request from user:', uid);

      // Cache key includes serialized options to handle different search parameters
      const optionsKey = JSON.stringify(options).replace(/[^a-zA-Z0-9]/g, '_');
      const cacheKey = `calendar_search_${uid}_${optionsKey}`;

      // Perform comprehensive schedule search with caching
      const searchResults = await cacheService.getCachedOrFetch(
        'calendar',
        cacheKey,
        async () => {
          return await calendarSearchService.searchClassSchedules(uid, options);
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      // Format response
      const response = {
        success: true,
        message: `Found ${searchResults.consolidatedSchedule.length} class schedules`,
        data: {
          consolidatedSchedule: searchResults.consolidatedSchedule,
          sources: {
            canvas: {
              found: searchResults.sources.canvas.found,
              count: searchResults.sources.canvas.data.length,
              error: searchResults.sources.canvas.error
            },
            syllabus: {
              found: searchResults.sources.syllabus.found,
              count: searchResults.sources.syllabus.data.length,
              error: searchResults.sources.syllabus.error
            },
            classFiles: {
              found: searchResults.sources.classFiles.found,
              count: searchResults.sources.classFiles.data.length,
              error: searchResults.sources.classFiles.error
            }
          },
          searchTimestamp: searchResults.searchTimestamp
        }
      };

      // Include detailed source data if requested
      if (options.includeSourceDetails) {
        response.data.sourceDetails = {
          canvas: searchResults.sources.canvas.data,
          syllabus: searchResults.sources.syllabus.data,
          classFiles: searchResults.sources.classFiles.data
        };
      }

      res.json(response);

    } catch (error) {
      console.error('Error in calendar search controller:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search class schedules: ' + error.message
      });
    }
  },

  /**
   * Search Canvas specifically for class schedules
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  searchCanvasSchedules: async (req, res) => {
    try {
      const { uid } = req.user;
      const options = req.body || {};

      console.log('Canvas schedule search request from user:', uid);

      const optionsKey = JSON.stringify(options).replace(/[^a-zA-Z0-9]/g, '_');
      const cacheKey = `canvas_schedules_${uid}_${optionsKey}`;

      const canvasResults = await cacheService.getCachedOrFetch(
        'calendar',
        cacheKey,
        async () => {
          return await calendarSearchService.searchCanvasSchedules(uid, options);
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      res.json({
        success: true,
        message: `Found ${canvasResults.data.length} Canvas schedules`,
        data: canvasResults
      });

    } catch (error) {
      console.error('Error in Canvas schedule search:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search Canvas schedules: ' + error.message
      });
    }
  },

  /**
   * Search syllabus documents for class schedules
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  searchSyllabusSchedules: async (req, res) => {
    try {
      const { uid } = req.user;
      const options = req.body || {};

      console.log('Syllabus schedule search request from user:', uid);

      const optionsKey = JSON.stringify(options).replace(/[^a-zA-Z0-9]/g, '_');
      const cacheKey = `syllabus_schedules_${uid}_${optionsKey}`;

      const syllabusResults = await cacheService.getCachedOrFetch(
        'calendar',
        cacheKey,
        async () => {
          return await calendarSearchService.searchSyllabusSchedules(uid, options);
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      res.json({
        success: true,
        message: `Found ${syllabusResults.data.length} syllabus schedules`,
        data: syllabusResults
      });

    } catch (error) {
      console.error('Error in syllabus schedule search:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search syllabus schedules: ' + error.message
      });
    }
  },

  /**
   * Search Canvas course files for schedules
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  searchClassFileSchedules: async (req, res) => {
    try {
      const { uid } = req.user;
      const options = req.body || {};

      console.log('Canvas file schedule search request from user:', uid);

      const optionsKey = JSON.stringify(options).replace(/[^a-zA-Z0-9]/g, '_');
      const cacheKey = `file_schedules_${uid}_${optionsKey}`;

      const fileResults = await cacheService.getCachedOrFetch(
        'calendar',
        cacheKey,
        async () => {
          return await calendarSearchService.searchClassFileSchedules(uid, options);
        },
        600, // 10 minutes TTL
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      res.json({
        success: true,
        message: `Found ${fileResults.data.length} schedules in Canvas files`,
        data: {
          ...fileResults,
          summary: {
            schedulesFound: fileResults.data.length,
            coursesSearched: fileResults.searchedCourses,
            filesProcessed: fileResults.totalFilesProcessed,
            source: 'canvas_files'
          }
        }
      });

    } catch (error) {
      console.error('Error in Canvas file schedule search:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search Canvas file schedules: ' + error.message
      });
    }
  },

  /**
   * Get schedule search status and capabilities
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getSearchCapabilities: async (req, res) => {
    try {
      const { uid } = req.user;

      const cacheKey = `search_capabilities_${uid}`;
      const capabilities = await cacheService.getCachedOrFetch(
        'user',
        cacheKey,
        async () => {
          // Check what sources are available for this user
          const caps = {
            canvas: {
              available: false,
              error: null
            },
            syllabus: {
              available: false,
              error: null
            },
            classFiles: {
              available: false,
              error: null
            }
          };

          // Check Canvas availability
          try {
            await getCanvasCredentialsFromRequest(req);
            caps.canvas.available = true;
          } catch (error) {
            caps.canvas.error = 'Canvas credentials not configured';
          }

          // Check Google Drive availability
          try {
            const googleService = require('../services/googleService');
            // This would check if user has Google OAuth set up
            caps.syllabus.available = true;
            caps.classFiles.available = true;
          } catch (error) {
            caps.syllabus.error = 'Google Drive access not configured';
            caps.classFiles.error = 'Google Drive access not configured';
          }

          return caps;
        },
        1800, // 30 minutes TTL - capabilities rarely change
        {
          endpoint: req.route.path,
          method: req.method,
          userId: uid
        }
      );

      res.json({
        success: true,
        capabilities: capabilities,
        supportedFormats: {
          timeFormats: ['12-hour (AM/PM)', '24-hour', 'Military time'],
          dayFormats: ['Full names', 'Abbreviations', 'Single letters', 'Combined (MW, TR, etc.)'],
          locationFormats: ['Building + Room', 'Room numbers', 'Online/Virtual indicators']
        }
      });

    } catch (error) {
      console.error('Error getting search capabilities:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get search capabilities: ' + error.message
      });
    }
  }
};

module.exports = calendarSearchController;
