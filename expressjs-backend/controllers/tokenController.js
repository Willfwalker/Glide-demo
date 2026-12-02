const tokenService = require('../services/tokenService');
const stripeService = require('../services/stripeService');

/**
 * Token Controller
 * Handles all token-related API endpoints
 */

const tokenController = {
  /**
   * Get current token balance
   * GET /api/tokens/balance
   */
  getBalance: async (req, res) => {
    try {
      const { uid } = req.user;

      const balance = await tokenService.checkBalance(uid);

      return res.json({
        success: true,
        balance: balance
      });

    } catch (error) {
      console.error('Error getting token balance:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to get token balance',
        message: error.message
      });
    }
  },

  /**
   * Get token transaction history
   * GET /api/tokens/history?limit=50
   */
  getHistory: async (req, res) => {
    try {
      const { uid } = req.user;
      const limit = parseInt(req.query.limit) || 50;

      // Validate limit
      if (limit < 1 || limit > 100) {
        return res.status(400).json({
          error: 'Invalid limit',
          message: 'Limit must be between 1 and 100'
        });
      }

      const transactions = await tokenService.getTokenHistory(uid, limit);

      return res.json({
        success: true,
        transactions: transactions,
        count: transactions.length
      });

    } catch (error) {
      console.error('Error getting token history:', error);
      return res.status(500).json({
        error: 'Failed to get token history',
        message: error.message
      });
    }
  },

  /**
   * Create Stripe Checkout Session for token purchase
   * POST /api/tokens/purchase
   * Body: { pack: 'starter' | 'standard' | 'power' | 'mega' }
   */
  purchaseTokens: async (req, res) => {
    try {
      const { pack } = req.body;
      const { uid, email } = req.user;

      // Define token packs
      const tokenPacks = {
        starter: {
          priceId: process.env.STRIPE_PRICE_TOKEN_STARTER,
          tokens: 25,
          name: 'Starter Pack'
        },
        standard: {
          priceId: process.env.STRIPE_PRICE_TOKEN_STANDARD,
          tokens: 50,
          name: 'Standard Pack'
        },
        power: {
          priceId: process.env.STRIPE_PRICE_TOKEN_POWER,
          tokens: 100,
          name: 'Power Pack'
        },
        mega: {
          priceId: process.env.STRIPE_PRICE_TOKEN_MEGA,
          tokens: 250,
          name: 'Mega Pack'
        }
      };

      // Validate pack
      if (!pack || !tokenPacks[pack]) {
        return res.status(400).json({
          error: 'Invalid token pack',
          message: 'Pack must be one of: starter, standard, power, mega'
        });
      }

      const selectedPack = tokenPacks[pack];

      if (!selectedPack.priceId) {
        return res.status(500).json({
          error: 'Configuration error',
          message: `Price ID not configured for pack: ${pack}`
        });
      }

      const session = await stripeService.createTokenCheckoutSession(
        uid,
        email,
        selectedPack.priceId,
        selectedPack.tokens,
        pack
      );

      return res.json({
        success: true,
        sessionId: session.id,
        url: session.url,
        pack: {
          name: selectedPack.name,
          tokens: selectedPack.tokens
        }
      });

    } catch (error) {
      console.error('Error creating token purchase session:', error);
      return res.status(500).json({
        error: 'Failed to create token purchase session',
        message: error.message
      });
    }
  },

  /**
   * Check if user has sufficient tokens for a cost
   * GET /api/tokens/check?cost=10
   */
  checkSufficient: async (req, res) => {
    try {
      const { uid } = req.user;
      const cost = parseInt(req.query.cost);

      if (!cost || cost < 1) {
        return res.status(400).json({
          error: 'Invalid cost',
          message: 'Cost must be a positive integer'
        });
      }

      const balance = await tokenService.checkBalance(uid);
      const sufficient = balance.total >= cost;

      return res.json({
        success: true,
        sufficient: sufficient,
        available: balance.total,
        monthly: balance.monthlyBalance,
        addon: balance.addonBalance,
        required: cost,
        shortfall: sufficient ? 0 : cost - balance.total
      });

    } catch (error) {
      console.error('Error checking token sufficiency:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to check token sufficiency',
        message: error.message
      });
    }
  },

  /**
   * Deduct tokens for an AI operation
   * POST /api/tokens/deduct
   * Body: { cost: number, toolName: string, metadata?: object }
   *
   * This endpoint is called by the AI Tools backend to deduct tokens
   * before processing AI operations
   */
  deductTokens: async (req, res) => {
    try {
      const { uid } = req.user;
      const { cost, toolName, metadata = {} } = req.body;

      // Validate input
      if (!cost || cost < 1) {
        return res.status(400).json({
          error: 'Invalid cost',
          message: 'Cost must be a positive integer'
        });
      }

      if (!toolName) {
        return res.status(400).json({
          error: 'Invalid request',
          message: 'Tool name is required'
        });
      }

      // Attempt to deduct tokens
      try {
        const result = await tokenService.deductTokens(uid, cost, toolName, metadata);

        return res.json({
          success: true,
          newBalance: result.newBalance,
          monthlyBalance: result.monthlyBalance,
          addonBalance: result.addonBalance,
          tokensDeducted: cost,
          toolName: toolName
        });

      } catch (deductError) {
        if (deductError.message === 'INSUFFICIENT_TOKENS') {
          // Get current balance for error response
          const balance = await tokenService.checkBalance(uid);

          return res.status(402).json({
            error: 'Insufficient tokens',
            code: 'INSUFFICIENT_TOKENS',
            message: `This operation requires ${cost} tokens, but you only have ${balance.total}`,
            required: cost,
            available: balance.total,
            balance: {
              monthly: balance.monthlyBalance,
              addon: balance.addonBalance,
              total: balance.total
            }
          });
        }

        // Re-throw other errors
        throw deductError;
      }

    } catch (error) {
      console.error('Error deducting tokens:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to deduct tokens',
        message: error.message
      });
    }
  },

  /**
   * Refund tokens to user (for failed operations)
   * POST /api/tokens/refund
   * Body: { amount: number, reason: string, metadata?: object }
   *
   * This endpoint should be called by AI Tools backend when an operation fails
   * after tokens have been deducted (e.g., server error, AI API failure, etc.)
   */
  refundTokens: async (req, res) => {
    try {
      const { uid } = req.user;
      const { amount, reason, metadata = {} } = req.body;

      // Validate input
      if (!amount || amount < 1) {
        return res.status(400).json({
          error: 'Invalid amount',
          message: 'Amount must be a positive integer'
        });
      }

      if (!reason) {
        return res.status(400).json({
          error: 'Invalid request',
          message: 'Reason is required for refunds'
        });
      }

      // Refund the tokens
      const result = await tokenService.refundTokens(uid, amount, reason, metadata);

      return res.json({
        success: true,
        refunded: result.refunded,
        newBalance: result.newBalance,
        reason: result.reason
      });

    } catch (error) {
      console.error('Error refunding tokens:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to refund tokens',
        message: error.message
      });
    }
  }
};

module.exports = tokenController;
