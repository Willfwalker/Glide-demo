const { db } = require('../config/firebase');
const admin = require('firebase-admin');
const tokenService = require('./tokenService');
const referralService = require('./referralService');

/**
 * Free Trial Service
 * Handles initialization and management of free trials (no Stripe required)
 */

const FREE_TRIAL_DAYS = 14;
const FREE_TRIAL_PLAN = 'ultimate'; // Give them the best plan!
const FREE_TRIAL_BONUS_TOKENS = 250;

/**
 * Initialize a free trial for a new user
 * Called after setup wizard completion
 * @param {string} userId - Firebase UID
 * @param {string} referralCode - Optional referral code used during signup
 * @param {string} sessionId - Optional referral click session ID
 * @returns {Promise<Object>} Trial initialization result
 */
async function initializeFreeTrial(userId, referralCode = null, sessionId = null) {
  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();

    // Process referral FIRST, even if trial already exists
    if (referralCode && sessionId) {
      try {
        console.log(`🎁 Processing referral rewards for user ${userId} with code ${referralCode}`);
        await referralService.processReferralRewards(userId, referralCode, sessionId);
      } catch (error) {
        // Don't fail trial initialization if referral processing fails
        console.error('Referral processing failed (non-blocking):', error);
      }
    }

    // Check if user already has a subscription (prevent double trial)
    if (userData.subscription) {
      console.log(`⚠️  User ${userId} already has a subscription, skipping free trial`);
      return {
        success: false,
        message: 'User already has a subscription',
        existingSubscription: userData.subscription
      };
    }

    // Calculate trial end date
    const now = new Date();
    const trialEnd = new Date(now.getTime() + (FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000));

    // Create free trial subscription
    const subscriptionData = {
      status: 'trialing',
      plan: FREE_TRIAL_PLAN,
      stripeSubscriptionId: null, // No Stripe subscription yet
      stripePriceId: null,
      currentPeriodStart: admin.firestore.Timestamp.fromDate(now),
      currentPeriodEnd: admin.firestore.Timestamp.fromDate(trialEnd),
      cancelAtPeriodEnd: false,
      trialEnd: admin.firestore.Timestamp.fromDate(trialEnd),
      trialType: 'free', // Mark as free trial (not Stripe trial)
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    // Update user document with trial subscription
    await userRef.update({
      subscription: subscriptionData
    });

    // Initialize tokens for Ultimate plan
    await tokenService.initializeTokens(userId, FREE_TRIAL_PLAN);

    // Add 250 bonus addon tokens (these will persist after trial)
    await tokenService.purchaseAddonTokens(userId, FREE_TRIAL_BONUS_TOKENS, {
      source: 'free_trial_bonus',
      description: 'Welcome bonus for free trial users'
    });

    // Log to history
    await userRef.collection('subscription_history').add({
      eventType: 'free_trial.started',
      status: 'trialing',
      plan: FREE_TRIAL_PLAN,
      trialType: 'free',
      trialDays: FREE_TRIAL_DAYS,
      bonusTokens: FREE_TRIAL_BONUS_TOKENS,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`🎁 Free trial initialized for user ${userId}: ${FREE_TRIAL_PLAN} plan, ${FREE_TRIAL_BONUS_TOKENS} bonus tokens, expires ${trialEnd.toISOString()}`);

    return {
      success: true,
      subscription: subscriptionData,
      tokens: {
        monthly: tokenService.TOKEN_ALLOCATION[FREE_TRIAL_PLAN],
        addon: FREE_TRIAL_BONUS_TOKENS,
        total: tokenService.TOKEN_ALLOCATION[FREE_TRIAL_PLAN] + FREE_TRIAL_BONUS_TOKENS
      },
      trialEndsAt: trialEnd
    };

  } catch (error) {
    console.error('Error initializing free trial:', error);
    throw error;
  }
}

/**
 * Check if a user's free trial has expired
 * @param {string} userId - Firebase UID
 * @returns {Promise<Object>} Trial status
 */
async function checkTrialExpiration(userId) {
  try {
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();
    const subscription = userData.subscription;

    // No subscription = definitely expired/not started
    if (!subscription) {
      return {
        hasActiveTrial: false,
        expired: true,
        needsSubscription: true
      };
    }

    // Has Stripe subscription = not a free trial
    if (subscription.stripeSubscriptionId) {
      return {
        hasActiveTrial: false,
        expired: false,
        needsSubscription: false,
        hasActiveSubscription: subscription.status === 'active' || subscription.status === 'trialing'
      };
    }

    // Free trial - check expiration
    const isFreeTrialing = subscription.status === 'trialing' && subscription.trialType === 'free';

    if (!isFreeTrialing) {
      return {
        hasActiveTrial: false,
        expired: true,
        needsSubscription: true
      };
    }

    // Check if trial has expired
    const now = new Date();
    const trialEnd = subscription.trialEnd?.toDate();

    if (!trialEnd) {
      // No trial end date = something wrong, treat as expired
      return {
        hasActiveTrial: false,
        expired: true,
        needsSubscription: true
      };
    }

    const hasExpired = now > trialEnd;

    return {
      hasActiveTrial: !hasExpired,
      expired: hasExpired,
      needsSubscription: hasExpired,
      trialEndsAt: trialEnd,
      daysRemaining: hasExpired ? 0 : Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24))
    };

  } catch (error) {
    console.error('Error checking trial expiration:', error);
    throw error;
  }
}

/**
 * Expire a user's free trial
 * Called when trial period ends
 * @param {string} userId - Firebase UID
 * @returns {Promise<Object>} Expiration result
 */
async function expireFreeTrial(userId) {
  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();
    const currentTokens = userData.tokens || {};
    const addonBalance = currentTokens.addonBalance || 0;

    // Update subscription status to expired
    await userRef.update({
      'subscription.status': 'expired',
      'subscription.updatedAt': admin.firestore.FieldValue.serverTimestamp(),
      'tokens.monthlyBalance': 0 // Clear monthly tokens, keep addon tokens
    });

    // Log expiration
    await userRef.collection('subscription_history').add({
      eventType: 'free_trial.expired',
      status: 'expired',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      preservedAddonTokens: addonBalance
    });

    // Log token adjustment
    if (currentTokens.monthlyBalance > 0) {
      await userRef.collection('token_transactions').add({
        type: 'adjustment',
        amount: -currentTokens.monthlyBalance,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
          reason: 'free_trial_expired',
          preservedAddonTokens: addonBalance
        }
      });
    }

    console.log(`⏰ Free trial expired for user ${userId} - Monthly tokens cleared, ${addonBalance} addon tokens preserved`);

    return {
      success: true,
      preservedAddonTokens: addonBalance
    };

  } catch (error) {
    console.error('Error expiring free trial:', error);
    throw error;
  }
}

module.exports = {
  initializeFreeTrial,
  checkTrialExpiration,
  expireFreeTrial,
  FREE_TRIAL_DAYS,
  FREE_TRIAL_PLAN,
  FREE_TRIAL_BONUS_TOKENS
};
