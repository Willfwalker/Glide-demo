const tokenService = require('../services/tokenService');

/**
 * Token Middleware
 * Middleware for checking and deducting tokens before AI operations
 */

/**
 * Middleware to require tokens for an operation
 * Checks balance, deducts if sufficient, returns 402 if not
 * @param {number} cost - Number of tokens required
 * @param {string} toolName - Name of the AI tool (optional, will use route path if not provided)
 * @returns {Function} Express middleware function
 */
function requireTokens(cost, toolName = null) {
  return async (req, res, next) => {
    try {
      const { uid } = req.user;

      // Determine tool name from route if not provided
      const tool = toolName || req.path || 'unknown';

      // Check balance first
      const balance = await tokenService.checkBalance(uid);
      const totalAvailable = balance.monthlyBalance + balance.addonBalance;

      if (totalAvailable < cost) {
        return res.status(402).json({
          error: 'Insufficient tokens',
          code: 'INSUFFICIENT_TOKENS',
          message: `This operation requires ${cost} tokens, but you only have ${totalAvailable}`,
          required: cost,
          available: totalAvailable,
          shortfall: cost - totalAvailable,
          balance: {
            monthly: balance.monthlyBalance,
            addon: balance.addonBalance,
            total: totalAvailable
          }
        });
      }

      // Deduct tokens (atomic transaction)
      try {
        const result = await tokenService.deductTokens(uid, cost, tool, {
          endpoint: req.path,
          method: req.method
        });

        // Attach token info to request for logging/response
        req.tokenTransaction = {
          cost: cost,
          newBalance: result.newBalance,
          monthlyBalance: result.monthlyBalance,
          addonBalance: result.addonBalance
        };

        // Continue to route handler
        next();

      } catch (deductError) {
        if (deductError.message === 'INSUFFICIENT_TOKENS') {
          // Race condition: balance changed between check and deduct
          return res.status(402).json({
            error: 'Insufficient tokens',
            code: 'INSUFFICIENT_TOKENS',
            message: 'Token balance changed. Please try again.'
          });
        }
        throw deductError;
      }

    } catch (error) {
      console.error('Error in token middleware:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to process token transaction',
        message: error.message
      });
    }
  };
}

/**
 * Middleware to check if user has sufficient tokens (without deducting)
 * Use this for pre-flight checks or displaying UI
 * @param {number} cost - Number of tokens required
 * @returns {Function} Express middleware function
 */
function checkTokenBalance(cost) {
  return async (req, res, next) => {
    try {
      const { uid } = req.user;

      const balance = await tokenService.checkBalance(uid);
      const totalAvailable = balance.monthlyBalance + balance.addonBalance;
      const sufficient = totalAvailable >= cost;

      // Attach balance info to request
      req.tokenBalance = {
        sufficient: sufficient,
        required: cost,
        available: totalAvailable,
        monthly: balance.monthlyBalance,
        addon: balance.addonBalance
      };

      next();

    } catch (error) {
      console.error('Error checking token balance:', error);

      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.status(500).json({
        error: 'Failed to check token balance',
        message: error.message
      });
    }
  };
}

module.exports = {
  requireTokens,
  checkTokenBalance
};
