/**
 * Stripe Service
 * Handles all Stripe operations including checkout, subscriptions, and customer management
 */

// Initialize default instances
let stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
let db = require('../config/firebase').db;

/**
 * Set custom Stripe instance (for testing)
 * @param {Object} stripeInstance - Custom Stripe instance
 */
function setStripeInstance(stripeInstance) {
  stripe = stripeInstance;
}

/**
 * Get current Stripe instance
 * @returns {Object} Current Stripe instance
 */
function getStripeInstance() {
  return stripe;
}

/**
 * Set custom database instance (for testing)
 * @param {Object} dbInstance - Custom database instance
 */
function setDbInstance(dbInstance) {
  db = dbInstance;
}

/**
 * Get current database instance
 * @returns {Object} Current database instance
 */
function getDbInstance() {
  return db;
}

/**
 * Get or create Stripe customer for a user
 * @param {string} userId - Firebase UID
 * @param {string} email - User email
 * @returns {Promise<string>} Stripe customer ID
 */
async function getOrCreateCustomer(userId, email) {
  try {
    // Check if customer exists in Firestore
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();

    if (userData?.stripeCustomerId) {
      // Verify the customer exists in the current Stripe mode (test/live)
      try {
        await stripe.customers.retrieve(userData.stripeCustomerId);
        console.log(`✅ Found existing Stripe customer: ${userData.stripeCustomerId}`);
        return userData.stripeCustomerId;
      } catch (retrieveError) {
        // Customer doesn't exist in current mode (likely switched from live to test or vice versa)
        if (retrieveError.code === 'resource_missing') {
          console.log(`⚠️ Customer ${userData.stripeCustomerId} not found in current mode, creating new one...`);
          // Continue to create new customer below
        } else {
          throw retrieveError;
        }
      }
    }

    // Create new customer
    const customer = await stripe.customers.create({
      email: email,
      metadata: {
        userId: userId
      }
    });

    // Store customer ID in Firestore
    await db.collection('users').doc(userId).update({
      stripeCustomerId: customer.id
    });

    console.log(`✅ Created new Stripe customer: ${customer.id}`);
    return customer.id;

  } catch (error) {
    console.error('Error getting/creating Stripe customer:', error);
    throw error;
  }
}

/**
 * Get active sale discount configuration
 * @param {string} type - 'subscription' or 'token'
 * @returns {Object|null} Discount configuration or null if sale disabled
 */
function getSaleDiscount(type = 'subscription') {
  const saleEnabled = process.env.SALE_ENABLED === 'true';
  if (!saleEnabled) return null;

  const couponId = type === 'subscription'
    ? process.env.STRIPE_COUPON_ID_SUBSCRIPTIONS
    : process.env.STRIPE_COUPON_ID_TOKENS;

  if (!couponId) {
    console.warn(`⚠️ Sale enabled but no coupon ID configured for ${type}`);
    return null;
  }

  return { coupon: couponId };
}

/**
 * Create Stripe Checkout Session for subscription
 * @param {string} userId - Firebase UID
 * @param {string} email - User email
 * @param {string} priceId - Stripe price ID
 * @param {string} plan - Plan name (glide, pro, ultimate)
 * @param {string} promotionCode - Optional Stripe promotion code ID
 * @returns {Promise<Object>} Checkout session
 */
async function createCheckoutSession(userId, email, priceId, plan, promotionCode = null) {
  try {
    const customerId = await getOrCreateCustomer(userId, email);

    const sessionConfig = {
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      subscription_data: {
        trial_period_days: 14,
        metadata: {
          userId: userId,
          plan: plan
        }
      },
      success_url: `${process.env.FRONTEND_URL}/settings?tab=subscription&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/settings?tab=subscription`,
      metadata: {
        userId: userId,
        plan: plan,
        type: 'subscription'
      },
      allow_promotion_codes: true // Allow users to enter promo codes at checkout
    };

    // Apply sale discount (takes priority over promo codes)
    const saleDiscount = getSaleDiscount('subscription');
    if (saleDiscount) {
      sessionConfig.discounts = [saleDiscount];
      sessionConfig.allow_promotion_codes = false; // Prevent stacking
    } else if (promotionCode) {
      sessionConfig.discounts = [{
        promotion_code: promotionCode
      }];
    }

    const session = await stripe.checkout.sessions.create(sessionConfig);

    console.log(`✅ Created checkout session for ${plan} plan (userId: ${userId})`);
    return session;

  } catch (error) {
    console.error('Error creating checkout session:', error);
    throw error;
  }
}

/**
 * Create Stripe Checkout Session for one-time token purchase
 * @param {string} userId - Firebase UID
 * @param {string} email - User email
 * @param {string} priceId - Stripe price ID for token pack
 * @param {number} tokens - Number of tokens in the pack
 * @param {string} packName - Name of token pack (starter, standard, power, mega)
 * @returns {Promise<Object>} Checkout session
 */
async function createTokenCheckoutSession(userId, email, priceId, tokens, packName) {
  try {
    const customerId = await getOrCreateCustomer(userId, email);

    const saleDiscount = getSaleDiscount('token');
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      discounts: saleDiscount ? [saleDiscount] : undefined,
      success_url: `${process.env.FRONTEND_URL}/settings?tab=subscription&token_purchase=success`,
      cancel_url: `${process.env.FRONTEND_URL}/settings?tab=subscription`,
      metadata: {
        userId: userId,
        type: 'token_purchase',
        tokens: tokens.toString(),
        packName: packName
      }
    });

    console.log(`✅ Created token purchase session: ${packName} (${tokens} tokens, userId: ${userId})`);
    return session;

  } catch (error) {
    console.error('Error creating token checkout session:', error);
    throw error;
  }
}

/**
 * Create Stripe Customer Portal session
 * Allows users to manage their subscription, payment methods, and invoices
 * @param {string} customerId - Stripe customer ID
 * @returns {Promise<Object>} Portal session
 */
async function createPortalSession(customerId) {
  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${process.env.FRONTEND_URL}/settings?tab=subscription`,
    });

    console.log(`✅ Created customer portal session for customer: ${customerId}`);
    return session;

  } catch (error) {
    console.error('Error creating portal session:', error);
    throw error;
  }
}

/**
 * Cancel subscription at period end
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Updated subscription
 */
async function cancelSubscription(subscriptionId) {
  try {
    const subscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true
    });

    console.log(`✅ Subscription will cancel at period end: ${subscriptionId}`);
    return subscription;

  } catch (error) {
    console.error('Error canceling subscription:', error);
    throw error;
  }
}

/**
 * Immediately cancel subscription
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Cancelled subscription
 */
async function cancelSubscriptionImmediately(subscriptionId) {
  try {
    const subscription = await stripe.subscriptions.cancel(subscriptionId);

    console.log(`✅ Subscription canceled immediately: ${subscriptionId}`);
    return subscription;

  } catch (error) {
    console.error('Error canceling subscription immediately:', error);
    throw error;
  }
}

/**
 * Update subscription to new plan (upgrade/downgrade)
 * @param {string} subscriptionId - Stripe subscription ID
 * @param {string} newPriceId - New Stripe price ID
 * @returns {Promise<Object>} Updated subscription
 */
async function updateSubscription(subscriptionId, newPriceId) {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);

    const updatedSubscription = await stripe.subscriptions.update(subscriptionId, {
      items: [{
        id: subscription.items.data[0].id,
        price: newPriceId,
      }],
      proration_behavior: 'always_invoice', // Immediate proration
    });

    console.log(`✅ Subscription updated to new plan: ${subscriptionId}`);
    return updatedSubscription;

  } catch (error) {
    console.error('Error updating subscription:', error);
    throw error;
  }
}

/**
 * Reactivate a cancelled subscription
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Reactivated subscription
 */
async function reactivateSubscription(subscriptionId) {
  try {
    const subscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: false
    });

    console.log(`✅ Subscription reactivated: ${subscriptionId}`);
    return subscription;

  } catch (error) {
    console.error('Error reactivating subscription:', error);
    throw error;
  }
}

/**
 * Get subscription details from Stripe
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Subscription object
 */
async function getSubscription(subscriptionId) {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    return subscription;
  } catch (error) {
    console.error('Error retrieving subscription:', error);
    throw error;
  }
}

/**
 * Get customer details from Stripe
 * @param {string} customerId - Stripe customer ID
 * @returns {Promise<Object>} Customer object
 */
async function getCustomer(customerId) {
  try {
    const customer = await stripe.customers.retrieve(customerId);
    return customer;
  } catch (error) {
    console.error('Error retrieving customer:', error);
    throw error;
  }
}

/**
 * Schedule subscription change for period end (for downgrades)
 * @param {string} subscriptionId - Stripe subscription ID
 * @param {string} newPriceId - New Stripe price ID
 * @returns {Promise<Object>} Subscription schedule object
 */
async function updateSubscriptionWithSchedule(subscriptionId, newPriceId) {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);

    // Create subscription schedule from existing subscription
    const schedule = await stripe.subscriptionSchedules.create({
      from_subscription: subscriptionId,
    });

    // Update schedule with two phases: current plan until period end, then new plan
    const updatedSchedule = await stripe.subscriptionSchedules.update(schedule.id, {
      phases: [
        {
          items: [{ price: subscription.items.data[0].price.id, quantity: 1 }],
          start_date: subscription.current_period_start,
          end_date: subscription.current_period_end,
        },
        {
          items: [{ price: newPriceId, quantity: 1 }],
          start_date: subscription.current_period_end,
        }
      ],
    });

    console.log(`✅ Scheduled plan change for subscription ${subscriptionId} at period end`);
    return updatedSchedule;

  } catch (error) {
    console.error('Error scheduling subscription change:', error);
    throw error;
  }
}

/**
 * Cancel a scheduled subscription change
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Released subscription
 */
async function cancelScheduledChange(subscriptionId) {
  try {
    // Find active schedule for this subscription
    const schedules = await stripe.subscriptionSchedules.list({
      subscription: subscriptionId,
      limit: 1
    });

    if (schedules.data.length === 0) {
      console.log(`⚠️ No active schedule found for subscription: ${subscriptionId}`);
      return null;
    }

    // Release the schedule (reverts to regular subscription)
    const releasedSubscription = await stripe.subscriptionSchedules.release(schedules.data[0].id);

    console.log(`✅ Cancelled scheduled change for subscription: ${subscriptionId}`);
    return releasedSubscription;

  } catch (error) {
    console.error('Error canceling scheduled change:', error);
    throw error;
  }
}

/**
 * Get subscription with any active schedules
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Object with subscription and scheduledChange (if exists)
 */
async function getSubscriptionWithSchedule(subscriptionId) {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);

    // Check for active schedule
    const schedules = await stripe.subscriptionSchedules.list({
      subscription: subscriptionId,
      limit: 1
    });

    return {
      subscription,
      scheduledChange: schedules.data.length > 0 ? schedules.data[0] : null
    };

  } catch (error) {
    console.error('Error retrieving subscription with schedule:', error);
    throw error;
  }
}

module.exports = {
  getOrCreateCustomer,
  getSaleDiscount,
  createCheckoutSession,
  createTokenCheckoutSession,
  createPortalSession,
  cancelSubscription,
  cancelSubscriptionImmediately,
  updateSubscription,
  reactivateSubscription,
  getSubscription,
  getCustomer,
  updateSubscriptionWithSchedule,
  cancelScheduledChange,
  getSubscriptionWithSchedule,
  setStripeInstance, // For dependency injection (testing)
  getStripeInstance, // Get current Stripe instance
  setDbInstance, // For dependency injection (testing)
  getDbInstance, // Get current database instance
  get stripe() { return stripe; } // Getter for backward compatibility
};
