const canvasService = require('../services/canvasService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');

/**
 * Controller for course details data (for comprehensive course details page)
 */
const courseDetailsController = {
  /**
   * Get specific section data for a course (lazy loading)
   * Supports sections: home, people, modules, pages, files, syllabus, settings
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCourseDetailSection: async (req, res) => {
    try {
      const { courseId } = req.params;
      const { section } = req.query; // 'home', 'people', 'modules', 'pages', 'files', 'syllabus', 'settings'
      const { uid } = req.user;

      // Validate section parameter
      const validSections = ['home', 'people', 'modules', 'pages', 'files', 'syllabus', 'settings'];
      if (!section || !validSections.includes(section)) {
        return res.status(400).json({
          status: 'error',
          error: 'Invalid or missing section parameter',
          validSections
        });
      }

      // Get user's Canvas credentials
      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      let data;
      const startTime = Date.now();

      // Fetch data based on requested section
      switch(section) {
        case 'home':
          try {
            data = await canvasService.getCourseHomePage(courseId, { uid, ...credentials });
          } catch (e) {
            if (e.status === 404 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = null;
            } else {
              throw e;
            }
          }
          break;

        case 'people':
          try {
            data = await canvasService.getCourseUsers(courseId, { uid, ...credentials });
          } catch (e) {
            if (e.status === 404 || e.status === 403 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = [];
            } else {
              throw e;
            }
          }
          break;

        case 'modules':
          try {
            data = await canvasService.getCourseModules(courseId, { uid, ...credentials });
          } catch (e) {
            if (e.status === 404 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = [];
            } else {
              throw e;
            }
          }
          break;

        case 'pages':
          try {
            data = await canvasService.getCoursePages(courseId, { uid, ...credentials });
          } catch (e) {
            if (e.status === 404 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = []; // Pages not enabled for this course
            } else {
              throw e;
            }
          }
          break;

        case 'files':
          // Fetch both files and folders in parallel
          try {
            const [files, folders] = await Promise.all([
              canvasService.getCourseFiles(courseId, { uid, ...credentials }).catch(() => []),
              canvasService.getCourseFolders(courseId, { uid, ...credentials }).catch(() => [])
            ]);
            data = { files, folders };
          } catch (e) {
            if (e.status === 404 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = { files: [], folders: [] };
            } else {
              throw e;
            }
          }
          break;

        case 'syllabus':
          try {
            const course = await canvasService.getCourseSyllabus(courseId, { uid, ...credentials });
            data = course?.syllabus_body || null;
          } catch (e) {
            if (e.status === 404 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = null;
            } else {
              throw e;
            }
          }
          break;

        case 'settings':
          // Fetch both settings and tabs in parallel
          try {
            const [settings, tabs] = await Promise.all([
              canvasService.getCourseSettings(courseId, { uid, ...credentials }).catch(() => null),
              canvasService.getCourseTabs(courseId, { uid, ...credentials }).catch(() => [])
            ]);
            data = { settings, tabs };
          } catch (e) {
            if (e.status === 404 || e.status === 403 || e.code === 'CANVAS_RESOURCE_NOT_FOUND') {
              data = { settings: null, tabs: [] };
            } else {
              throw e;
            }
          }
          break;

        default:
          return res.status(400).json({
            status: 'error',
            error: 'Invalid section'
          });
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      res.json({
        status: 'success',
        data,
        section,
        timing: {
          durationMs: duration,
          durationSec: (duration / 1000).toFixed(2)
        }
      });

    } catch (error) {
      console.error(`Error fetching course section:`, error);

      // Check for Canvas API specific errors
      if (error.message && error.message.includes('401')) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas API key expired or invalid',
          message: error.message
        });
      }

      if (error.message && error.message.includes('404')) {
        return res.status(404).json({
          status: 'error',
          error: 'Course or section not found',
          message: error.message
        });
      }

      if (error.message && error.message.includes('403')) {
        return res.status(403).json({
          status: 'error',
          error: 'Permission denied. You may not have access to this course section.',
          message: error.message
        });
      }

      res.status(500).json({
        status: 'error',
        error: 'Failed to fetch section data',
        message: error.message
      });
    }
  },

  /**
   * Mark a module item as done (must_mark_done completion requirement)
   */
  markModuleItemDone: async (req, res) => {
    try {
      const { courseId, moduleId, itemId } = req.params;

      let credentials;
      try {
        credentials = await getCanvasCredentialsFromRequest(req);
      } catch (credError) {
        return res.status(401).json({
          status: 'error',
          error: 'Canvas credentials not found. Please set up your Canvas credentials.'
        });
      }

      const result = await canvasService.markModuleItemDone(courseId, moduleId, itemId, { uid: req.user.uid, ...credentials });

      res.json({
        status: 'success',
        data: result
      });
    } catch (error) {
      console.error('Error marking module item as done:', error);

      const status = error.status || (error.message?.startsWith('Canvas API error: ') ? parseInt(error.message.split(':')[1]) : null);
      if (status === 401) {
        return res.status(401).json({ status: 'error', error: 'Canvas API key expired or invalid' });
      }
      if (status === 403) {
        return res.status(403).json({ status: 'error', error: 'Permission denied' });
      }
      if (status === 404) {
        return res.status(404).json({ status: 'error', error: 'Module item not found or does not require mark-as-done' });
      }

      res.status(500).json({
        status: 'error',
        error: 'Failed to mark module item as done',
        message: error.message
      });
    }
  }
};

module.exports = courseDetailsController;
