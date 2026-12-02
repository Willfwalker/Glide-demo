const VideoRecommenderService = require('../services/videoRecommenderService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Controller for video recommendation endpoints
 */
class VideoRecommenderController {
  constructor() {
    this.videoService = new VideoRecommenderService();
  }

  /**
   * Get video recommendations based on search parameters
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getVideoRecommendations = async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const {
        topic,
        academicLevel = 'undergraduate',
        videoType = 'educational',
        maxResults = 10
      } = req.body;

      console.log(`[Video Recommender Controller] User ${uid} requesting videos for topic: ${topic}`);

      // Validate required parameters
      if (!topic || topic.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Topic is required'
        });
      }

      // Validate academic level
      const validLevels = ['high school', 'undergraduate', 'graduate', 'professional'];
      if (!validLevels.includes(academicLevel)) {
        return res.status(400).json({
          success: false,
          error: `Invalid academic level. Must be one of: ${validLevels.join(', ')}`
        });
      }

      // Validate video type
      const validTypes = ['educational', 'tutorial', 'lecture', 'explanation', 'demonstration'];
      if (!validTypes.includes(videoType)) {
        return res.status(400).json({
          success: false,
          error: `Invalid video type. Must be one of: ${validTypes.join(', ')}`
        });
      }

      // Validate max results
      const maxResultsNum = parseInt(maxResults);
      if (isNaN(maxResultsNum) || maxResultsNum < 1 || maxResultsNum > 50) {
        return res.status(400).json({
          success: false,
          error: 'Max results must be a number between 1 and 50'
        });
      }

      // Get video recommendations
      const recommendations = await this.videoService.getVideoRecommendations(
        topic.trim(),
        academicLevel,
        videoType,
        maxResultsNum
      );

      console.log(`[Video Recommender Controller] Successfully found ${recommendations.videos.length} videos for user ${uid}`);

      // Track successful recommendation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.VIDEO_RECOMMENDER,
        {
          success: true,
          duration,
          metadata: {
            topic,
            academicLevel,
            videoType,
            videosFound: recommendations.videos.length
          }
        }
      ).catch(err => console.error('[VideoRecommenderController] Analytics tracking error:', err));

      res.json(recommendations);

    } catch (error) {
      console.error('[Video Recommender Controller] Error getting video recommendations:', error);

      // Track failure
      const uid = req.user?.uid || 'anonymous';
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.VIDEO_RECOMMENDER,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[VideoRecommenderController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to get video recommendations',
        details: error.message
      });
    }
  };

  /**
   * Get popular educational topics for suggestions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getPopularTopics = async (req, res) => {
    try {
      const { uid } = req.user;
      console.log(`[Video Recommender Controller] User ${uid} requesting popular topics`);

      // Return curated list of popular educational topics
      const popularTopics = {
        success: true,
        categories: {
          'Mathematics': [
            'Calculus', 'Linear Algebra', 'Statistics', 'Differential Equations',
            'Discrete Mathematics', 'Number Theory', 'Geometry', 'Trigonometry'
          ],
          'Science': [
            'Physics', 'Chemistry', 'Biology', 'Organic Chemistry',
            'Quantum Mechanics', 'Thermodynamics', 'Genetics', 'Ecology'
          ],
          'Computer Science': [
            'Data Structures', 'Algorithms', 'Machine Learning', 'Web Development',
            'Database Systems', 'Operating Systems', 'Computer Networks', 'Artificial Intelligence'
          ],
          'Engineering': [
            'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering',
            'Chemical Engineering', 'Software Engineering', 'Control Systems'
          ],
          'Business': [
            'Economics', 'Finance', 'Marketing', 'Management',
            'Accounting', 'Business Strategy', 'Entrepreneurship'
          ],
          'Humanities': [
            'History', 'Philosophy', 'Literature', 'Psychology',
            'Sociology', 'Political Science', 'Art History'
          ]
        }
      };

      res.json(popularTopics);

    } catch (error) {
      console.error('[Video Recommender Controller] Error getting popular topics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get popular topics',
        details: error.message
      });
    }
  };

  /**
   * Get search suggestions based on partial input
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getSearchSuggestions = async (req, res) => {
    try {
      const { uid } = req.user;
      const { partial } = req.query;

      console.log(`[Video Recommender Controller] User ${uid} requesting suggestions for: ${partial}`);

      if (!partial || partial.length < 2) {
        return res.json({
          success: true,
          suggestions: []
        });
      }

      // Generate suggestions based on partial input
      const suggestions = this.generateTopicSuggestions(partial.toLowerCase());

      res.json({
        success: true,
        suggestions,
        partial
      });

    } catch (error) {
      console.error('[Video Recommender Controller] Error getting search suggestions:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get search suggestions',
        details: error.message
      });
    }
  };

  /**
   * Generate topic suggestions based on partial input
   * @param {string} partial - Partial input string
   * @returns {Array} Array of suggestions
   */
  generateTopicSuggestions(partial) {
    const allTopics = [
      // Mathematics
      'calculus', 'linear algebra', 'statistics', 'differential equations',
      'discrete mathematics', 'number theory', 'geometry', 'trigonometry',
      'probability', 'algebra', 'mathematical analysis',
      
      // Science
      'physics', 'chemistry', 'biology', 'organic chemistry',
      'quantum mechanics', 'thermodynamics', 'genetics', 'ecology',
      'biochemistry', 'molecular biology', 'cell biology',
      
      // Computer Science
      'data structures', 'algorithms', 'machine learning', 'web development',
      'database systems', 'operating systems', 'computer networks',
      'artificial intelligence', 'programming', 'software engineering',
      'cybersecurity', 'data science', 'deep learning',
      
      // Engineering
      'electrical engineering', 'mechanical engineering', 'civil engineering',
      'chemical engineering', 'control systems', 'signal processing',
      
      // Business
      'economics', 'finance', 'marketing', 'management',
      'accounting', 'business strategy', 'entrepreneurship',
      
      // Humanities
      'history', 'philosophy', 'literature', 'psychology',
      'sociology', 'political science', 'art history'
    ];

    // Filter topics that start with or contain the partial string
    const suggestions = allTopics
      .filter(topic => topic.includes(partial))
      .sort((a, b) => {
        // Prioritize topics that start with the partial string
        const aStarts = a.startsWith(partial);
        const bStarts = b.startsWith(partial);
        
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        
        return a.localeCompare(b);
      })
      .slice(0, 8); // Limit to 8 suggestions

    return suggestions;
  }

  /**
   * Test video recommender functionality
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  testVideoRecommender = async (req, res) => {
    try {
      const { uid } = req.user;
      console.log(`[Video Recommender Controller] User ${uid} testing video recommender`);

      // Test with a simple topic
      const testTopic = 'machine learning basics';
      const testResults = await this.videoService.getVideoRecommendations(
        testTopic,
        'undergraduate',
        'educational',
        5
      );

      res.json({
        success: true,
        message: 'Video recommender test completed successfully',
        testTopic,
        resultsCount: testResults.videos.length,
        testResults
      });

    } catch (error) {
      console.error('[Video Recommender Controller] Error testing video recommender:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to test video recommender',
        details: error.message
      });
    }
  };

}

module.exports = new VideoRecommenderController();
