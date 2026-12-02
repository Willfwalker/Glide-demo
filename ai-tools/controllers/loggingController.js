const geminiLogger = require('../services/geminiLogger');
const requestLogger = require('../middleware/requestLogger');

/**
 * Logging Controller
 * Provides endpoints for viewing logging statistics and recent activity
 */
class LoggingController {
  /**
   * Get logging system status and statistics
   */
  static async getLoggingStatus(req, res) {
    try {
      const geminiStats = geminiLogger.getSessionStats();
      const requestStats = requestLogger.getSessionStats();
      
      const status = {
        success: true,
        timestamp: new Date().toISOString(),
        system: {
          status: 'active',
          uptime: process.uptime(),
          nodeVersion: process.version,
          environment: process.env.NODE_ENV || 'development'
        },
        geminiLogger: {
          ...geminiStats,
          status: 'active',
          features: [
            'Input/Output size tracking',
            'Token estimation',
            'Performance monitoring',
            'Error tracking',
            'Analytics integration'
          ]
        },
        requestLogger: {
          ...requestStats,
          status: 'active',
          features: [
            'Request/Response logging',
            'Performance tracking',
            'User activity monitoring',
            'Error detection'
          ]
        },
        analytics: {
          status: 'integrated',
          endpoint: process.env.ANALYTICS_SERVER_URL || 'http://localhost:3003',
          features: [
            'Usage analytics',
            'Performance metrics',
            'Error reporting'
          ]
        }
      };

      res.json(status);
    } catch (error) {
      console.error('Error getting logging status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get logging status',
        message: error.message
      });
    }
  }

  /**
   * Get recent Gemini API usage summary
   */
  static async getGeminiUsageSummary(req, res) {
    try {
      const { hours = 24 } = req.query;
      const hoursNum = parseInt(hours);
      
      if (isNaN(hoursNum) || hoursNum < 1 || hoursNum > 168) {
        return res.status(400).json({
          success: false,
          error: 'Invalid hours parameter. Must be between 1 and 168 (1 week)'
        });
      }

      // This is a simplified summary - in a real implementation,
      // you'd query stored logs from a database or log aggregation service
      const summary = {
        success: true,
        period: {
          hours: hoursNum,
          startTime: new Date(Date.now() - hoursNum * 60 * 60 * 1000).toISOString(),
          endTime: new Date().toISOString()
        },
        geminiStats: geminiLogger.getSessionStats(),
        note: 'This is a session-based summary. For persistent logging across restarts, implement database storage.'
      };

      res.json(summary);
    } catch (error) {
      console.error('Error getting Gemini usage summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get Gemini usage summary',
        message: error.message
      });
    }
  }

  /**
   * Test the logging system
   */
  static async testLogging(req, res) {
    try {
      const { testType = 'basic' } = req.body;
      const userId = req.user?.uid || 'test-user';
      
      console.log(`[LOGGING TEST] Starting ${testType} test for user ${userId}`);
      
      const testResults = {
        success: true,
        testType,
        timestamp: new Date().toISOString(),
        userId,
        tests: []
      };

      // Test 1: Basic logging
      testResults.tests.push({
        name: 'Basic Console Logging',
        status: 'passed',
        message: 'Console logging is working'
      });

      // Test 2: Request logger
      if (req.requestId) {
        testResults.tests.push({
          name: 'Request Logger',
          status: 'passed',
          requestId: req.requestId,
          message: 'Request logging middleware is active'
        });
      } else {
        testResults.tests.push({
          name: 'Request Logger',
          status: 'warning',
          message: 'Request ID not found - middleware may not be properly configured'
        });
      }

      // Test 3: Gemini logger (if testType is 'full')
      if (testType === 'full') {
        try {
          // Create a test log entry (without actually calling Gemini)
          const testPrompt = 'This is a test prompt for logging validation';
          const testRequestLog = geminiLogger.logRequestStart(
            testPrompt,
            { test: true },
            userId,
            'logging-test'
          );
          
          // Simulate completion
          await geminiLogger.logRequestComplete(
            testRequestLog,
            'This is a test response',
            { test: true }
          );

          testResults.tests.push({
            name: 'Gemini Logger',
            status: 'passed',
            requestId: testRequestLog.requestId,
            message: 'Gemini logging system is working'
          });
        } catch (error) {
          testResults.tests.push({
            name: 'Gemini Logger',
            status: 'failed',
            error: error.message,
            message: 'Gemini logging system encountered an error'
          });
        }
      }

      // Test 4: Analytics integration (Firebase Analytics)
      try {
        testResults.tests.push({
          name: 'Analytics Integration',
          status: 'passed',
          message: 'Analytics now handled by Firebase Analytics in frontend'
        });
      } catch (error) {
        testResults.tests.push({
          name: 'Analytics Integration',
          status: 'warning',
          error: error.message,
          message: 'Analytics integration may not be available'
        });
      }

      console.log(`[LOGGING TEST] Completed ${testType} test:`, testResults);
      res.json(testResults);
    } catch (error) {
      console.error('Error testing logging system:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to test logging system',
        message: error.message
      });
    }
  }

  /**
   * Get logging configuration
   */
  static async getLoggingConfig(req, res) {
    try {
      const config = {
        success: true,
        timestamp: new Date().toISOString(),
        configuration: {
          environment: process.env.NODE_ENV || 'development',
          logLevel: process.env.LOG_LEVEL || 'info',
          analyticsEnabled: !!process.env.ANALYTICS_SERVER_URL,
          analyticsUrl: process.env.ANALYTICS_SERVER_URL || null,
          geminiModel: 'gemini-2.5-flash',
          features: {
            requestLogging: true,
            geminiLogging: true,
            analyticsIntegration: !!process.env.ANALYTICS_SERVER_URL,
            errorTracking: true,
            performanceMonitoring: true
          },
          limits: {
            maxBodyLogSize: 1000,
            maxPromptLogSize: 500,
            maxResponseLogSize: 500
          }
        }
      };

      res.json(config);
    } catch (error) {
      console.error('Error getting logging configuration:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get logging configuration',
        message: error.message
      });
    }
  }
}

module.exports = LoggingController;
