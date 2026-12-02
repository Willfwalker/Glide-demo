const freeTrialService = require('../services/freeTrialService');

/**
 * Free Trial Controller
 * Handles free trial-related API endpoints
 */

const freeTrialController = {
  /**
   * Initialize free trial for a user
   * POST /api/free-trial/initialize
   * Body: { referralCode?: string, sessionId?: string }
   */
  initializeFreeTrial: async (req, res) => {
    try {
      const { uid } = req.user;
      const { referralCode, sessionId } = req.body;

      const result = await freeTrialService.initializeFreeTrial(uid, referralCode, sessionId);

      if (!result.success) {
        return res.status(400).json({
          error: 'Free trial already exists',
          message: result.message
        });
      }

      return res.json({
        success: true,
        message: `Free ${freeTrialService.FREE_TRIAL_DAYS}-day trial started!`,
        subscription: result.subscription,
        tokens: result.tokens,
        trialEndsAt: result.trialEndsAt
      });

    } catch (error) {
      console.error('Error initializing free trial:', error);
      return res.status(500).json({
        error: 'Failed to initialize free trial',
        message: error.message
      });
    }
  },

  /**
   * Check trial status
   * GET /api/free-trial/status
   */
  checkTrialStatus: async (req, res) => {
    try {
      const { uid } = req.user;

      const status = await freeTrialService.checkTrialExpiration(uid);

      return res.json({
        success: true,
        ...status
      });

    } catch (error) {
      console.error('Error checking trial status:', error);
      return res.status(500).json({
        error: 'Failed to check trial status',
        message: error.message
      });
    }
  }
};

module.exports = freeTrialController;
