const referralService = require('../services/referralService');

/**
 * Referral Controller
 * Thin handlers that delegate to referralService
 * Follows project pattern of keeping business logic in services
 */

const referralController = {
  /**
   * GET /api/referral/code
   * Get or create user's referral code
   */
  getReferralCode: async (req, res) => {
    try {
      const userId = req.user.uid;

      const code = await referralService.generateReferralCode(userId);

      res.json({
        success: true,
        code: code
      });

    } catch (error) {
      console.error('Error in getReferralCode:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  },

  /**
   * POST /api/referral/track-click
   * Track referral link click (public endpoint, no auth)
   * Body: { referralCode, ipAddress, userAgent }
   */
  trackClick: async (req, res) => {
    try {
      const { referralCode, ipAddress, userAgent } = req.body;

      if (!referralCode) {
        return res.status(400).json({
          success: false,
          error: 'REFERRAL_CODE_REQUIRED'
        });
      }

      const clickData = {
        ipAddress: ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
        userAgent: userAgent || req.headers['user-agent'] || 'unknown'
      };

      const result = await referralService.trackReferralClick(referralCode, clickData);

      res.json({
        success: true,
        sessionId: result.sessionId,
        referralCode: result.referralCode,
        expiresAt: result.expiresAt
      });

    } catch (error) {
      console.error('Error in trackClick:', error);

      if (error.message === 'INVALID_REFERRAL_CODE') {
        return res.status(404).json({
          success: false,
          error: 'INVALID_REFERRAL_CODE'
        });
      }

      if (error.message === 'REFERRAL_CODE_INACTIVE') {
        return res.status(400).json({
          success: false,
          error: 'REFERRAL_CODE_INACTIVE'
        });
      }

      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  },

  /**
   * POST /api/referral/validate
   * Validate referral code during signup (public endpoint)
   * Body: { code, sessionId }
   */
  validateCode: async (req, res) => {
    try {
      const { code, sessionId } = req.body;

      if (!code || !sessionId) {
        return res.status(400).json({
          success: false,
          error: 'CODE_AND_SESSION_REQUIRED'
        });
      }

      const result = await referralService.validateReferralForSignup(code, sessionId);

      res.json({
        success: true,
        ...result
      });

    } catch (error) {
      console.error('Error in validateCode:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  },

  /**
   * GET /api/referral/stats
   * Get user's referral statistics
   */
  getStats: async (req, res) => {
    try {
      const userId = req.user.uid;

      const stats = await referralService.getReferralStats(userId);

      res.json({
        success: true,
        stats: stats
      });

    } catch (error) {
      console.error('Error in getStats:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  },

  /**
   * GET /api/referral/history
   * Get user's referral history
   * Query params: ?limit=20
   */
  getHistory: async (req, res) => {
    try {
      const userId = req.user.uid;
      const limit = parseInt(req.query.limit) || 20;

      const history = await referralService.getReferralHistory(userId, limit);

      res.json({
        success: true,
        history: history,
        count: history.length
      });

    } catch (error) {
      console.error('Error in getHistory:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
};

module.exports = referralController;
