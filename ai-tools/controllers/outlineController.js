const outlineService = require('../services/outlineService');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { AI_TOOL_NAMES } = require('../utils/constants');

const outlineController = {
  /**
   * Improve outline with AI suggestions
   */
  improveOutline: async (req, res) => {
    const startTime = Date.now();

    try {
      const { uid } = req.user;
      const { outlineText } = req.body;

      console.log('Improving outline for user:', uid);

      if (!outlineText || typeof outlineText !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Invalid outline text provided'
        });
      }

      const improvements = await outlineService.improveOutline(outlineText, uid);

      // Track successful generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.OUTLINE_BUILDER,
        {
          success: true,
          duration,
          metadata: {
            outlineLength: outlineText.length
          }
        }
      ).catch(err => console.error('[OutlineController] Analytics tracking error:', err));

      res.json({
        success: true,
        improvements
      });
    } catch (error) {
      console.error('Error improving outline:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.OUTLINE_BUILDER,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message
          }
        }
      ).catch(err => console.error('[OutlineController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to improve outline',
        details: error.message
      });
    }
  }
};

module.exports = outlineController;

