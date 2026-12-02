const outlineService = require('../services/outlineService');

const outlineController = {
  /**
   * Improve outline structure and content using AI
   */
  improveOutline: async (req, res) => {
    try {
      const { uid } = req.user;
      const { outline } = req.body;

      console.log('Improving outline for user:', uid);

      if (!outline) {
        return res.status(400).json({
          success: false,
          error: 'Outline data is required'
        });
      }

      // Validate outline structure
      if (!outline.title && !outline.introduction && !outline.thesis && 
          (!outline.points || outline.points.length === 0) && !outline.conclusion) {
        return res.status(400).json({
          success: false,
          error: 'Outline must contain at least some content to analyze'
        });
      }

      console.log('Outline data received:', {
        hasTitle: !!outline.title,
        hasIntroduction: !!outline.introduction,
        hasThesis: !!outline.thesis,
        pointsCount: outline.points?.length || 0,
        hasConclusion: !!outline.conclusion
      });

      // Generate improvements using Gemini
      const improvements = await outlineService.improveOutline(outline);

      console.log('Generated outline improvements successfully');

      res.json({
        success: true,
        improvements
      });
    } catch (error) {
      console.error('Error improving outline:', error);
      res.status(500).json({
        success: false,
        error: `Failed to improve outline: ${error.message}`
      });
    }
  },

  /**
   * Get saved outlines for the authenticated user
   */
  getSavedOutlines: async (req, res) => {
    try {
      const { uid } = req.user;
      console.log('Getting saved outlines for user:', uid);

      // For now, return empty data structure since we don't have outline saving implemented yet
      // This matches the expected structure from the frontend
      const outlinesByClass = {};

      res.json({
        success: true,
        outlinesByClass,
        message: 'Outline saving feature coming soon'
      });
    } catch (error) {
      console.error('Error getting saved outlines:', error);
      res.status(500).json({
        success: false,
        error: `Failed to get saved outlines: ${error.message}`
      });
    }
  }
};

module.exports = outlineController;
