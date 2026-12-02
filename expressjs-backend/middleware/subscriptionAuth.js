const { db } = require('../config/firebase');

/**
 * Subscription Auth Middleware
 * Middleware for verifying active subscriptions
 */

/**
 * Middleware to require an active subscription
 * @returns {Function} Express middleware function
 */
function requireActiveSubscription() {
  return async (req, res, next) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscription = userData.subscription;

      // Check if user has a subscription
      if (!subscription) {
        return res.status(402).json({
          error: 'Subscription required',
          code: 'NO_SUBSCRIPTION',
          message: 'This feature requires an active subscription'
        });
      }

      // Check if subscription is active or trialing
      const activeStatuses = ['trialing', 'active'];
      if (!activeStatuses.includes(subscription.status)) {
        return res.status(402).json({
          error: 'Subscription required',
          code: 'INACTIVE_SUBSCRIPTION',
          message: 'Your subscription is not active',
          status: subscription.status
        });
      }

      // Attach subscription to request for use in route handlers
      req.subscription = subscription;

      next();

    } catch (error) {
      console.error('Error checking subscription:', error);
      return res.status(500).json({
        error: 'Failed to verify subscription',
        message: error.message
      });
    }
  };
}

/**
 * Middleware to require a specific plan or higher
 * @param {string|string[]} requiredPlans - Plan(s) required (e.g., 'pro' or ['pro', 'ultimate'])
 * @returns {Function} Express middleware function
 */
function requirePlan(requiredPlans) {
  // Normalize to array
  const plans = Array.isArray(requiredPlans) ? requiredPlans : [requiredPlans];

  return async (req, res, next) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscription = userData.subscription;

      // Check if user has active subscription
      const activeStatuses = ['trialing', 'active'];
      const isActive = subscription && activeStatuses.includes(subscription.status);

      if (!isActive) {
        return res.status(402).json({
          error: 'Subscription required',
          code: 'SUBSCRIPTION_REQUIRED',
          message: 'This feature requires an active subscription',
          requiredPlans: plans
        });
      }

      // Define plan hierarchy
      const planHierarchy = {
        'glide': 1,
        'pro': 2,
        'ultimate': 3
      };

      const userPlanLevel = planHierarchy[subscription.plan] || 0;
      const requiredLevel = Math.min(...plans.map(p => planHierarchy[p] || 999));

      if (userPlanLevel < requiredLevel) {
        return res.status(402).json({
          error: 'Upgrade required',
          code: 'UPGRADE_REQUIRED',
          message: `This feature requires ${plans.join(' or ')} plan`,
          currentPlan: subscription.plan,
          requiredPlans: plans
        });
      }

      // Attach subscription to request
      req.subscription = subscription;

      next();

    } catch (error) {
      console.error('Error checking plan:', error);
      return res.status(500).json({
        error: 'Failed to verify plan',
        message: error.message
      });
    }
  };
}

module.exports = {
  requireActiveSubscription,
  requirePlan
};
