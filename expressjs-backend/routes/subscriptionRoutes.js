const express = require('express');
const subscriptionController = require('../controllers/subscriptionController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * Subscription Routes
 * All routes require authentication via Firebase JWT
 */

// Create Stripe Checkout Session for subscription
router.post('/create-checkout-session', authMiddleware, subscriptionController.createCheckoutSession);

// Get current subscription status and token balance
router.get('/subscription', authMiddleware, subscriptionController.getSubscription);

// Create Stripe Customer Portal session
router.post('/create-portal-session', authMiddleware, subscriptionController.createPortalSession);

// Cancel subscription at period end
router.post('/cancel', authMiddleware, subscriptionController.cancelSubscription);

// Reactivate a cancelled subscription
router.post('/reactivate', authMiddleware, subscriptionController.reactivateSubscription);

// Upgrade/downgrade subscription plan
router.post('/update-plan', authMiddleware, subscriptionController.updatePlan);

// Cancel scheduled plan change
router.post('/cancel-scheduled-change', authMiddleware, subscriptionController.cancelScheduledChange);

module.exports = router;
