const stripeService = require('../services/stripeService');
const tokenService = require('../services/tokenService');
const { db } = require('../config/firebase');
const admin = require('firebase-admin');

/**
 * Subscription Controller
 * Handles all subscription-related API endpoints
 */

const subscriptionController = {
  /**
   * Create Stripe Checkout Session for subscription
   * POST /api/stripe/create-checkout-session
   */
  createCheckoutSession: async (req, res) => {
    try {
      const { plan, billingInterval = 'month', promotionCode } = req.body;
      const { uid, email } = req.user;

      // Validate plan
      const validPlans = ['glide', 'pro', 'ultimate'];
      if (!plan || !validPlans.includes(plan)) {
        return res.status(400).json({
          error: 'Invalid plan',
          message: 'Plan must be one of: glide, pro, ultimate'
        });
      }

      // Validate billing interval
      const validIntervals = ['month', 'year'];
      if (!validIntervals.includes(billingInterval)) {
        return res.status(400).json({
          error: 'Invalid billing interval',
          message: 'Billing interval must be either month or year'
        });
      }

      // Check if user already has a PAID subscription (not free lifetime)
      const userDoc = await db.collection('users').doc(uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        const existingSubscription = userData.subscription;

        // If user has a paid subscription (with stripeSubscriptionId), they should use updatePlan instead
        if (existingSubscription?.stripeSubscriptionId && existingSubscription?.status === 'active') {
          return res.status(400).json({
            error: 'Active subscription exists',
            message: 'You already have an active paid subscription. Use the update plan endpoint to change your plan.'
          });
        }
      }

      // Map plan to price ID based on billing interval
      const priceIds = {
        month: {
          glide: process.env.STRIPE_PRICE_GLIDE_MONTHLY || process.env.STRIPE_PRICE_GLIDE,
          pro: process.env.STRIPE_PRICE_PRO_MONTHLY || process.env.STRIPE_PRICE_PRO,
          ultimate: process.env.STRIPE_PRICE_ULTIMATE_MONTHLY || process.env.STRIPE_PRICE_ULTIMATE
        },
        year: {
          glide: process.env.STRIPE_PRICE_GLIDE_ANNUAL,
          pro: process.env.STRIPE_PRICE_PRO_ANNUAL,
          ultimate: process.env.STRIPE_PRICE_ULTIMATE_ANNUAL
        }
      };

      const priceId = priceIds[billingInterval][plan];
      if (!priceId) {
        return res.status(500).json({
          error: 'Configuration error',
          message: `Price ID not configured for plan: ${plan} with ${billingInterval}ly billing`
        });
      }

      const session = await stripeService.createCheckoutSession(
        uid,
        email,
        priceId,
        plan,
        promotionCode
      );

      return res.json({
        success: true,
        sessionId: session.id,
        url: session.url
      });

    } catch (error) {
      console.error('Error creating checkout session:', error);
      return res.status(500).json({
        error: 'Failed to create checkout session',
        message: error.message
      });
    }
  },

  /**
   * Get current subscription status
   * GET /api/stripe/subscription
   */
  getSubscription: async (req, res) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscription = userData.subscription || null;
      const tokens = userData.tokens || null;

      return res.json({
        subscription: subscription,
        tokens: tokens
      });

    } catch (error) {
      console.error('Error getting subscription:', error);
      return res.status(500).json({
        error: 'Failed to get subscription',
        message: error.message
      });
    }
  },

  /**
   * Create Customer Portal session
   * POST /api/stripe/create-portal-session
   */
  createPortalSession: async (req, res) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const customerId = userDoc.data()?.stripeCustomerId;

      if (!customerId) {
        return res.status(400).json({
          error: 'No Stripe customer found',
          message: 'Please create a subscription first'
        });
      }

      const session = await stripeService.createPortalSession(customerId);

      return res.json({
        success: true,
        url: session.url
      });

    } catch (error) {
      console.error('Error creating portal session:', error);
      return res.status(500).json({
        error: 'Failed to create portal session',
        message: error.message
      });
    }
  },

  /**
   * Cancel subscription at period end
   * POST /api/stripe/cancel
   */
  cancelSubscription: async (req, res) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const subscriptionId = userDoc.data()?.subscription?.stripeSubscriptionId;

      if (!subscriptionId) {
        return res.status(400).json({
          error: 'No active subscription',
          message: 'No subscription found to cancel'
        });
      }

      await stripeService.cancelSubscription(subscriptionId);

      // Update Firestore (webhook will also update)
      await db.collection('users').doc(uid).update({
        'subscription.cancelAtPeriodEnd': true,
        'subscription.updatedAt': new Date()
      });

      return res.json({
        success: true,
        message: 'Subscription will cancel at period end'
      });

    } catch (error) {
      console.error('Error canceling subscription:', error);
      return res.status(500).json({
        error: 'Failed to cancel subscription',
        message: error.message
      });
    }
  },

  /**
   * Reactivate a cancelled subscription
   * POST /api/stripe/reactivate
   */
  reactivateSubscription: async (req, res) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscriptionId = userData?.subscription?.stripeSubscriptionId;

      if (!subscriptionId) {
        return res.status(400).json({
          error: 'No subscription found'
        });
      }

      if (!userData.subscription.cancelAtPeriodEnd) {
        return res.status(400).json({
          error: 'Subscription is not scheduled for cancellation'
        });
      }

      await stripeService.reactivateSubscription(subscriptionId);

      // Update Firestore
      await db.collection('users').doc(uid).update({
        'subscription.cancelAtPeriodEnd': false,
        'subscription.updatedAt': new Date()
      });

      return res.json({
        success: true,
        message: 'Subscription reactivated successfully'
      });

    } catch (error) {
      console.error('Error reactivating subscription:', error);
      return res.status(500).json({
        error: 'Failed to reactivate subscription',
        message: error.message
      });
    }
  },

  /**
   * Upgrade/downgrade subscription
   * POST /api/stripe/update-plan
   */
  updatePlan: async (req, res) => {
    try {
      const { newPlan, billingInterval: newBillingInterval } = req.body;
      const { uid } = req.user;

      // Validate plan
      const validPlans = ['glide', 'pro', 'ultimate'];
      if (!newPlan || !validPlans.includes(newPlan)) {
        return res.status(400).json({
          error: 'Invalid plan',
          message: 'Plan must be one of: glide, pro, ultimate'
        });
      }

      // Validate billing interval if provided
      const validIntervals = ['month', 'year'];
      if (newBillingInterval && !validIntervals.includes(newBillingInterval)) {
        return res.status(400).json({
          error: 'Invalid billing interval',
          message: 'Billing interval must be either month or year'
        });
      }

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscriptionId = userData?.subscription?.stripeSubscriptionId;
      const currentPlan = userData?.subscription?.plan;
      const currentPriceId = userData?.subscription?.stripePriceId;

      // If user has no Stripe subscription (e.g., free membership), redirect to checkout
      if (!subscriptionId) {
        // Map plan to price ID based on billing interval
        const priceIds = {
          month: {
            glide: process.env.STRIPE_PRICE_GLIDE_MONTHLY || process.env.STRIPE_PRICE_GLIDE,
            pro: process.env.STRIPE_PRICE_PRO_MONTHLY || process.env.STRIPE_PRICE_PRO,
            ultimate: process.env.STRIPE_PRICE_ULTIMATE_MONTHLY || process.env.STRIPE_PRICE_ULTIMATE
          },
          year: {
            glide: process.env.STRIPE_PRICE_GLIDE_ANNUAL,
            pro: process.env.STRIPE_PRICE_PRO_ANNUAL,
            ultimate: process.env.STRIPE_PRICE_ULTIMATE_ANNUAL
          }
        };

        const billingInterval = newBillingInterval || 'month';
        const priceId = priceIds[billingInterval][newPlan];

        if (!priceId) {
          return res.status(500).json({
            error: 'Configuration error',
            message: `Price ID not configured for plan: ${newPlan} with ${billingInterval}ly billing`
          });
        }

        // Create checkout session for users without existing Stripe subscription
        const session = await stripeService.createCheckoutSession(
          uid,
          req.user.email,
          priceId,
          newPlan
        );

        return res.json({
          success: true,
          requiresCheckout: true,
          sessionId: session.id,
          url: session.url,
          message: 'Please complete checkout to upgrade your plan'
        });
      }

      // Determine current billing interval
      const currentPrice = await stripeService.stripe.prices.retrieve(currentPriceId);
      const currentBillingInterval = currentPrice.recurring.interval; // 'month' or 'year'

      // Use provided billing interval or keep current one
      const billingInterval = newBillingInterval || currentBillingInterval;

      // Check if same plan and billing interval
      if (currentPlan === newPlan && currentBillingInterval === billingInterval) {
        return res.status(400).json({
          error: 'Same plan',
          message: 'You are already on this plan and billing interval'
        });
      }

      // Map plan to price ID based on billing interval
      const priceIds = {
        month: {
          glide: process.env.STRIPE_PRICE_GLIDE_MONTHLY || process.env.STRIPE_PRICE_GLIDE,
          pro: process.env.STRIPE_PRICE_PRO_MONTHLY || process.env.STRIPE_PRICE_PRO,
          ultimate: process.env.STRIPE_PRICE_ULTIMATE_MONTHLY || process.env.STRIPE_PRICE_ULTIMATE
        },
        year: {
          glide: process.env.STRIPE_PRICE_GLIDE_ANNUAL,
          pro: process.env.STRIPE_PRICE_PRO_ANNUAL,
          ultimate: process.env.STRIPE_PRICE_ULTIMATE_ANNUAL
        }
      };

      const newPriceId = priceIds[billingInterval][newPlan];

      if (!newPriceId) {
        return res.status(500).json({
          error: 'Configuration error',
          message: `Price ID not configured for plan: ${newPlan} with ${billingInterval}ly billing`
        });
      }

      // Determine if upgrade or downgrade
      const planHierarchy = { glide: 1, pro: 2, ultimate: 3 };

      // Consider it an upgrade if:
      // 1. Moving to a higher plan tier, OR
      // 2. Moving from monthly to annual (longer commitment), OR
      // 3. Same plan but switching to annual
      const isPlanUpgrade = planHierarchy[newPlan] > planHierarchy[currentPlan];
      const isBillingUpgrade = currentBillingInterval === 'month' && billingInterval === 'year';
      const isUpgrade = isPlanUpgrade || isBillingUpgrade;

      // Get subscription details to get current period end
      const subscription = await stripeService.getSubscription(subscriptionId);

      if (isUpgrade) {
        // UPGRADE: Immediate with proration
        await stripeService.updateSubscription(subscriptionId, newPriceId);

        // Give full token allocation immediately (user decision)
        await tokenService.initializeTokens(uid, newPlan, true);

        // Update Firestore immediately (webhook will also update)
        await db.collection('users').doc(uid).update({
          'subscription.plan': newPlan,
          'subscription.stripePriceId': newPriceId,
          'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp()
        });

        console.log(`✅ Upgraded ${uid} from ${currentPlan} to ${newPlan} (immediate)`);

        return res.json({
          success: true,
          message: `Upgraded to ${newPlan} plan`,
          immediate: true,
          tokensAllocated: tokenService.TOKEN_ALLOCATION[newPlan],
          newPlan: newPlan
        });

      } else {
        // DOWNGRADE: Schedule for period end
        const schedule = await stripeService.updateSubscriptionWithSchedule(subscriptionId, newPriceId);

        // Store scheduled change in Firestore
        await db.collection('users').doc(uid).update({
          'subscription.scheduledChange': {
            newPlan: newPlan,
            newPriceId: newPriceId,
            effectiveDate: admin.firestore.Timestamp.fromDate(
              new Date(subscription.current_period_end * 1000)
            ),
            scheduleId: schedule.id
          },
          'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp()
        });

        console.log(`✅ Scheduled downgrade ${uid} from ${currentPlan} to ${newPlan} (effective at period end)`);

        return res.json({
          success: true,
          message: `Downgrade to ${newPlan} scheduled`,
          immediate: false,
          effectiveDate: new Date(subscription.current_period_end * 1000),
          newPlan: newPlan,
          currentPlan: currentPlan
        });
      }

    } catch (error) {
      console.error('Error updating plan:', error);
      return res.status(500).json({
        error: 'Failed to update plan',
        message: error.message
      });
    }
  },

  /**
   * Cancel scheduled plan change
   * POST /api/stripe/cancel-scheduled-change
   */
  cancelScheduledChange: async (req, res) => {
    try {
      const { uid } = req.user;

      const userDoc = await db.collection('users').doc(uid).get();

      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const userData = userDoc.data();
      const subscriptionId = userData?.subscription?.stripeSubscriptionId;
      const scheduledChange = userData?.subscription?.scheduledChange;

      if (!subscriptionId) {
        return res.status(400).json({
          error: 'No active subscription'
        });
      }

      if (!scheduledChange) {
        return res.status(400).json({
          error: 'No scheduled change found',
          message: 'No scheduled plan change to cancel'
        });
      }

      // Cancel the Stripe schedule
      await stripeService.cancelScheduledChange(subscriptionId);

      // Clear scheduledChange from Firestore
      await db.collection('users').doc(uid).update({
        'subscription.scheduledChange': admin.firestore.FieldValue.delete(),
        'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp()
      });

      console.log(`✅ Cancelled scheduled change for user ${uid}`);

      return res.json({
        success: true,
        message: 'Scheduled plan change cancelled successfully'
      });

    } catch (error) {
      console.error('Error cancelling scheduled change:', error);
      return res.status(500).json({
        error: 'Failed to cancel scheduled change',
        message: error.message
      });
    }
  }
};

module.exports = subscriptionController;
