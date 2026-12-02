const admin = require('firebase-admin');
const stripeService = require('../services/stripeService');
const tokenService = require('../services/tokenService');

/**
 * Stripe Webhook Controller
 * Handles all Stripe webhook events
 * CRITICAL: This is the most important part of the Stripe integration
 */

// Initialize default database instance
let db = require('../config/firebase').db;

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

const stripeWebhookController = {
  /**
   * Handle incoming Stripe webhooks
   * POST /api/webhooks/stripe
   */
  handleWebhook: async (req, res) => {
    console.log('🎯 Webhook handler called', {
      method: req.method,
      url: req.url,
      hasSignature: !!req.headers['stripe-signature'],
      hasRawBody: !!req.rawBody,
      hasBody: !!req.body,
      webhookSecretExists: !!process.env.STRIPE_WEBHOOK_SECRET
    });

    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
      // Verify webhook signature
      event = stripeService.stripe.webhooks.constructEvent(
        req.rawBody || req.body,
        sig,
        webhookSecret
      );
    } catch (err) {
      console.error('⚠️ Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log(`📥 Received Stripe webhook: ${event.type}`);

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await handleCheckoutCompleted(event.data.object);
          break;

        case 'customer.subscription.created':
          await handleSubscriptionCreated(event.data.object);
          break;

        case 'customer.subscription.updated':
          await handleSubscriptionUpdated(event.data.object);
          break;

        case 'customer.subscription.deleted':
          await handleSubscriptionDeleted(event.data.object);
          break;

        case 'invoice.payment_succeeded':
          await handlePaymentSucceeded(event.data.object);
          break;

        case 'invoice.payment_failed':
          await handlePaymentFailed(event.data.object);
          break;

        case 'customer.subscription.trial_will_end':
          await handleTrialWillEnd(event.data.object);
          break;

        default:
          console.log(`ℹ️  Unhandled event type: ${event.type}`);
      }

      // Always respond with 200 to acknowledge receipt
      res.json({ received: true });

    } catch (error) {
      console.error('❌ Error handling webhook:', error);

      // Determine if error is retryable or not
      const nonRetryableErrors = [
        'MISSING_USER_ID',
        'MISSING_TYPE',
        'MISSING_PACK_NAME',
        'INVALID_TOKEN_AMOUNT',
        'USER_NOT_FOUND'
      ];

      const isNonRetryable = nonRetryableErrors.includes(error.message);

      if (isNonRetryable) {
        // Return 200 for validation errors (retrying won't help)
        console.error(`⚠️  Non-retryable error: ${error.message} - Acknowledging webhook to prevent retry`);
        res.status(200).json({
          error: 'Webhook handler failed with non-retryable error',
          errorType: error.message,
          received: true
        });
      } else {
        // Return 500 for database/network errors (Stripe should retry)
        console.error(`🔄 Retryable error: ${error.message} - Returning 500 to trigger Stripe retry`);
        res.status(500).json({
          error: 'Webhook handler failed with retryable error',
          errorType: error.message,
          received: false
        });
      }
    }
  }
};

/**
 * Handle checkout.session.completed event
 */
async function handleCheckoutCompleted(session) {
  const userId = session.metadata?.userId;
  const type = session.metadata?.type;

  console.log(`✅ Checkout completed (type: ${type}, userId: ${userId}, sessionId: ${session.id})`);

  // Validate required metadata
  if (!userId) {
    console.error(`❌ CRITICAL: Checkout session missing userId metadata (sessionId: ${session.id})`);
    throw new Error('MISSING_USER_ID');
  }

  if (!type) {
    console.error(`❌ CRITICAL: Checkout session missing type metadata (sessionId: ${session.id}, userId: ${userId})`);
    throw new Error('MISSING_TYPE');
  }

  // If it's a token purchase, handle it immediately
  if (type === 'token_purchase') {
    const tokens = parseInt(session.metadata.tokens);
    const packName = session.metadata.packName;

    // Validate token purchase data
    if (!packName) {
      console.error(`❌ CRITICAL: Token purchase missing packName (sessionId: ${session.id}, userId: ${userId})`);
      throw new Error('MISSING_PACK_NAME');
    }

    if (!tokens || isNaN(tokens) || tokens <= 0) {
      console.error(`❌ CRITICAL: Invalid token amount (sessionId: ${session.id}, userId: ${userId}, tokens: ${session.metadata.tokens})`);
      throw new Error('INVALID_TOKEN_AMOUNT');
    }

    // Check for duplicate processing (idempotency)
    const userRef = db.collection('users').doc(userId);
    const transactionsRef = userRef.collection('token_transactions');
    const existingTransaction = await transactionsRef
      .where('metadata.sessionId', '==', session.id)
      .limit(1)
      .get();

    if (!existingTransaction.empty) {
      console.log(`⚠️  Token purchase already processed (sessionId: ${session.id}, userId: ${userId}) - skipping duplicate`);
      return;
    }

    console.log(`💰 Processing token purchase: ${packName} (${tokens} tokens, userId: ${userId}, sessionId: ${session.id})`);

    await tokenService.purchaseAddonTokens(userId, tokens, {
      packName: packName,
      sessionId: session.id,
      amountPaid: session.amount_total / 100,
      currency: session.currency
    });

    console.log(`✅ Token purchase completed: ${packName} (${tokens} tokens, userId: ${userId})`);
  }

  // Subscription creation is handled by customer.subscription.created event
}

/**
 * Handle customer.subscription.created event
 */
async function handleSubscriptionCreated(subscription) {
  const userId = subscription.metadata.userId;
  const plan = subscription.metadata.plan;

  if (!userId || !plan) {
    console.error('⚠️  Subscription created without userId or plan metadata');
    return;
  }

  const subscriptionData = {
    status: subscription.status,
    plan: plan,
    stripeSubscriptionId: subscription.id,
    stripePriceId: subscription.items.data[0].price.id,
    currentPeriodStart: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_start * 1000)),
    currentPeriodEnd: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_end * 1000)),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    trialEnd: subscription.trial_end ? admin.firestore.Timestamp.fromDate(new Date(subscription.trial_end * 1000)) : null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.collection('users').doc(userId).update({
    subscription: subscriptionData
  });

  // Get existing user data to check for free trial bonus tokens
  const userDoc = await db.collection('users').doc(userId).get();
  const existingAddonTokens = userDoc.exists ? userDoc.data().tokens?.addonBalance || 0 : 0;

  // Initialize tokens for new subscription (preserves existing addon tokens)
  await tokenService.initializeTokens(userId, plan);

  // Add 250 bonus tokens on trial signup ONLY if they don't already have free trial tokens
  if (subscription.status === 'trialing' && existingAddonTokens === 0) {
    await tokenService.purchaseAddonTokens(userId, 250, {
      source: 'stripe_trial_bonus',
      description: 'Welcome bonus for Stripe trial users'
    });
    console.log(`🎁 Added 250 bonus tokens for Stripe trial user (userId: ${userId})`);
  } else if (existingAddonTokens > 0) {
    console.log(`✅ User already has ${existingAddonTokens} addon tokens from free trial - preserving them (userId: ${userId})`);
  }

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'subscription.created',
    eventId: subscription.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    plan: plan,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: subscription
  });

  console.log(`✅ Subscription created: ${plan} (userId: ${userId})`);
}

/**
 * Handle customer.subscription.updated event
 */
async function handleSubscriptionUpdated(subscription) {
  const customerId = subscription.customer;

  // Find user by Stripe customer ID
  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('stripeCustomerId', '==', customerId).limit(1).get();

  if (snapshot.empty) {
    console.error(`⚠️  No user found for customer ${customerId}`);
    return;
  }

  const userId = snapshot.docs[0].id;
  const currentData = snapshot.docs[0].data();
  const scheduledChange = currentData.subscription?.scheduledChange;

  // Detect plan from subscription (Stripe determines the plan based on price)
  const newPriceId = subscription.items.data[0].price.id;

  // Map price ID to plan name
  const priceIdToPlan = {
    [process.env.STRIPE_PRICE_GLIDE_MONTHLY]: 'glide',
    [process.env.STRIPE_PRICE_GLIDE]: 'glide',
    [process.env.STRIPE_PRICE_GLIDE_ANNUAL]: 'glide',
    [process.env.STRIPE_PRICE_PRO_MONTHLY]: 'pro',
    [process.env.STRIPE_PRICE_PRO]: 'pro',
    [process.env.STRIPE_PRICE_PRO_ANNUAL]: 'pro',
    [process.env.STRIPE_PRICE_ULTIMATE_MONTHLY]: 'ultimate',
    [process.env.STRIPE_PRICE_ULTIMATE]: 'ultimate',
    [process.env.STRIPE_PRICE_ULTIMATE_ANNUAL]: 'ultimate'
  };

  const plan = priceIdToPlan[newPriceId] || subscription.metadata.plan || currentData.subscription?.plan;

  // Check if this update is from a scheduled change completing
  let shouldClearScheduledChange = false;
  if (scheduledChange && scheduledChange.newPlan) {
    // If the subscription now has the scheduled plan's price, the change has completed
    if (newPriceId === scheduledChange.newPriceId) {
      console.log(`✅ Scheduled downgrade to ${scheduledChange.newPlan} completed (userId: ${userId})`);

      // Update tokens to new plan allocation
      await tokenService.initializeTokens(userId, scheduledChange.newPlan, false);

      shouldClearScheduledChange = true;
    }
  }

  const subscriptionData = {
    status: subscription.status,
    plan: plan,
    stripeSubscriptionId: subscription.id,
    stripePriceId: subscription.items.data[0].price.id,
    currentPeriodStart: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_start * 1000)),
    currentPeriodEnd: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_end * 1000)),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    trialEnd: subscription.trial_end ? admin.firestore.Timestamp.fromDate(new Date(subscription.trial_end * 1000)) : null,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  // If scheduled change completed, remove it
  if (shouldClearScheduledChange) {
    subscriptionData.scheduledChange = admin.firestore.FieldValue.delete();
  }

  await db.collection('users').doc(userId).update({
    subscription: subscriptionData
  });

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'subscription.updated',
    eventId: subscription.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    plan: plan,
    scheduledChangeCompleted: shouldClearScheduledChange,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: subscription
  });

  console.log(`✅ Subscription updated (userId: ${userId}, status: ${subscription.status}, plan: ${plan})`);
}

/**
 * Handle customer.subscription.deleted event
 */
async function handleSubscriptionDeleted(subscription) {
  const customerId = subscription.customer;

  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('stripeCustomerId', '==', customerId).limit(1).get();

  if (snapshot.empty) {
    console.error(`⚠️  No user found for customer ${customerId}`);
    return;
  }

  const userId = snapshot.docs[0].id;
  const userData = snapshot.docs[0].data();

  // Clear monthly tokens but preserve addon tokens
  const currentTokens = userData.tokens || {};
  const addonBalance = currentTokens.addonBalance || 0;
  const monthlyBalance = currentTokens.monthlyBalance || 0;

  await db.collection('users').doc(userId).update({
    'subscription.status': 'canceled',
    'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp(),
    'tokens.monthlyBalance': 0 // Clear monthly tokens on cancellation
  });

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'subscription.deleted',
    eventId: subscription.id,
    subscriptionId: subscription.id,
    status: 'canceled',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: subscription
  });

  // Log token adjustment if there were monthly tokens to clear
  if (monthlyBalance > 0) {
    await db.collection('users').doc(userId).collection('token_transactions').add({
      type: 'adjustment',
      amount: -monthlyBalance,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        reason: 'subscription_canceled',
        preservedAddonTokens: addonBalance
      }
    });
  }

  console.log(`✅ Subscription deleted (userId: ${userId}) - Monthly tokens cleared, ${addonBalance} addon tokens preserved`);
}

/**
 * Handle invoice.payment_succeeded event
 * CRITICAL: This refills monthly tokens on billing cycle
 */
async function handlePaymentSucceeded(invoice) {
  const customerId = invoice.customer;
  const subscriptionId = invoice.subscription;

  // Only process if this is for a subscription
  if (!subscriptionId) {
    console.log('ℹ️  Payment succeeded for non-subscription invoice');
    return;
  }

  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('stripeCustomerId', '==', customerId).limit(1).get();

  if (snapshot.empty) {
    console.error(`⚠️  No user found for customer ${customerId}`);
    return;
  }

  const userId = snapshot.docs[0].id;
  const userData = snapshot.docs[0].data();
  const plan = userData.subscription?.plan;

  // Update subscription status to active
  await db.collection('users').doc(userId).update({
    'subscription.status': 'active',
    'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp()
  });

  // Refill monthly tokens on successful payment
  if (plan) {
    await tokenService.refillMonthlyTokens(userId, plan);
    console.log(`💰 Refilled tokens on billing cycle (userId: ${userId}, plan: ${plan})`);
  }

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'payment.succeeded',
    eventId: invoice.id,
    subscriptionId: subscriptionId,
    amount: invoice.amount_paid / 100,
    currency: invoice.currency,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: invoice
  });

  console.log(`✅ Payment succeeded (userId: ${userId}, amount: ${invoice.amount_paid / 100} ${invoice.currency})`);
}

/**
 * Handle invoice.payment_failed event
 */
async function handlePaymentFailed(invoice) {
  const customerId = invoice.customer;

  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('stripeCustomerId', '==', customerId).limit(1).get();

  if (snapshot.empty) {
    console.error(`⚠️  No user found for customer ${customerId}`);
    return;
  }

  const userId = snapshot.docs[0].id;

  // Update subscription status to past_due
  await db.collection('users').doc(userId).update({
    'subscription.status': 'past_due',
    'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp()
  });

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'payment.failed',
    eventId: invoice.id,
    subscriptionId: invoice.subscription,
    amount: invoice.amount_due / 100,
    currency: invoice.currency,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: invoice
  });

  console.log(`⚠️  Payment failed (userId: ${userId})`);

  // TODO: Send email notification to user
}

/**
 * Handle customer.subscription.trial_will_end event
 * Sent 3 days before trial ends
 */
async function handleTrialWillEnd(subscription) {
  const customerId = subscription.customer;

  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('stripeCustomerId', '==', customerId).limit(1).get();

  if (snapshot.empty) {
    console.error(`⚠️  No user found for customer ${customerId}`);
    return;
  }

  const userId = snapshot.docs[0].id;

  console.log(`⏰ Trial ending soon for user ${userId}`);

  // TODO: Send email reminder about trial ending
}

module.exports = {
  ...stripeWebhookController,
  setDbInstance, // For dependency injection (testing)
  getDbInstance // Get current database instance
};
