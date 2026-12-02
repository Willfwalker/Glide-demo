const { db } = require('../config/firebase');
const admin = require('firebase-admin');

/**
 * Token Service
 * Handles all token operations including balance checks, deductions, refills, and purchases
 */

// Token allocation per plan
const TOKEN_ALLOCATION = {
  glide: 20,
  pro: 100,
  ultimate: 300
};

/**
 * Check if a token refill was missed and refill if needed.
 *
 * For Stripe subscribers: compares lastRefill against subscription.currentPeriodStart.
 * For free-for-life users: checks if lastRefill was in a previous calendar month,
 *   since these users have no Stripe billing cycle to trigger webhooks.
 *
 * @param {string} userId - Firebase UID
 * @param {Object} userData - User document data
 * @returns {Promise<Object|null>} Updated tokens if refill was performed, null otherwise
 */
async function checkAndRefillIfNeeded(userId, userData) {
  try {
    const subscription = userData.subscription;
    const tokens = userData.tokens;

    // Only refill for active or trialing subscriptions with a known plan
    if (!subscription || !subscription.plan) return null;
    if (subscription.status !== 'active' && subscription.status !== 'trialing') return null;

    const lastRefill = tokens?.lastRefill;
    const lastRefillMs = lastRefill
      ? (lastRefill.toMillis ? lastRefill.toMillis() : lastRefill._seconds * 1000)
      : 0;

    let needsRefill = false;

    if (subscription.isFreeLifetime) {
      // Free-for-life users: refill on the 1st of each new calendar month
      // Check if lastRefill was in a previous month
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      needsRefill = lastRefillMs < currentMonthStart.getTime();
    } else {
      // Stripe subscribers: compare against billing period start
      const currentPeriodStart = subscription.currentPeriodStart;
      if (!currentPeriodStart) return null;

      const periodStartMs = currentPeriodStart.toMillis ? currentPeriodStart.toMillis() : currentPeriodStart._seconds * 1000;
      needsRefill = periodStartMs > lastRefillMs;
    }

    if (needsRefill) {
      console.log(`⚠️  Missed token refill detected for userId: ${userId} (lastRefill: ${new Date(lastRefillMs).toISOString()}, isFreeLifetime: ${!!subscription.isFreeLifetime})`);
      await refillMonthlyTokens(userId, subscription.plan);
      console.log(`✅ Catch-up token refill completed for userId: ${userId}`);

      // Re-read the updated tokens
      const updatedDoc = await db.collection('users').doc(userId).get();
      return updatedDoc.data().tokens;
    }

    return null;
  } catch (error) {
    // Log but don't throw — this is a safety net, not a critical path
    console.error('Error in checkAndRefillIfNeeded:', error);
    return null;
  }
}

/**
 * Get user's current token balance
 * @param {string} userId - Firebase UID
 * @returns {Promise<Object>} Token balance object
 */
async function checkBalance(userId) {
  try {
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();

    // Safety net: check if a monthly refill was missed (e.g. webhook failure)
    const refreshedTokens = await checkAndRefillIfNeeded(userId, userData);

    const tokens = refreshedTokens || userData.tokens || {
      monthlyBalance: 0,
      addonBalance: 0,
      totalUsed: 0,
      currentPeriodUsed: 0,
      lastRefill: null
    };

    return {
      monthlyBalance: tokens.monthlyBalance || 0,
      addonBalance: tokens.addonBalance || 0,
      total: (tokens.monthlyBalance || 0) + (tokens.addonBalance || 0),
      totalUsed: tokens.totalUsed || 0,
      currentPeriodUsed: tokens.currentPeriodUsed || 0,
      lastRefill: tokens.lastRefill
    };
  } catch (error) {
    console.error('Error checking token balance:', error);
    throw error;
  }
}

/**
 * Deduct tokens from user's balance (atomic transaction)
 * Deducts from monthly balance first, then from add-on balance
 * @param {string} userId - Firebase UID
 * @param {number} cost - Number of tokens to deduct
 * @param {string} toolName - Name of the AI tool being used
 * @param {Object} metadata - Additional metadata for the transaction
 * @returns {Promise<Object>} Transaction result
 */
async function deductTokens(userId, cost, toolName, metadata = {}) {
  const userRef = db.collection('users').doc(userId);

  // Safety net: check for missed refill before deducting
  try {
    const preCheckDoc = await userRef.get();
    if (preCheckDoc.exists) {
      await checkAndRefillIfNeeded(userId, preCheckDoc.data());
    }
  } catch (refillErr) {
    console.error('Non-critical: pre-deduct refill check failed:', refillErr);
  }

  try {
    const result = await db.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);

      if (!userDoc.exists) {
        throw new Error('USER_NOT_FOUND');
      }

      const userData = userDoc.data();
      const tokens = userData.tokens || {
        monthlyBalance: 0,
        addonBalance: 0,
        totalUsed: 0,
        currentPeriodUsed: 0,
        lastRefill: null
      };

      // Calculate total available tokens
      const totalAvailable = (tokens.monthlyBalance || 0) + (tokens.addonBalance || 0);

      if (totalAvailable < cost) {
        throw new Error('INSUFFICIENT_TOKENS');
      }

      // Deduct from monthly first, then addon
      let remaining = cost;
      let newMonthly = tokens.monthlyBalance || 0;
      let newAddon = tokens.addonBalance || 0;

      if (newMonthly >= remaining) {
        newMonthly -= remaining;
        remaining = 0;
      } else {
        remaining -= newMonthly;
        newMonthly = 0;
        newAddon -= remaining;
      }

      // Update user document
      transaction.update(userRef, {
        'tokens.monthlyBalance': newMonthly,
        'tokens.addonBalance': newAddon,
        'tokens.totalUsed': (tokens.totalUsed || 0) + cost,
        'tokens.currentPeriodUsed': (tokens.currentPeriodUsed || 0) + cost
      });

      // Log transaction
      const txRef = userRef.collection('token_transactions').doc();
      transaction.set(txRef, {
        type: 'deduct',
        amount: -cost,
        balanceAfter: newMonthly + newAddon,
        monthlyBalance: newMonthly,
        addonBalance: newAddon,
        aiTool: toolName,
        tokenCost: cost,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: metadata
      });

      return {
        success: true,
        newBalance: newMonthly + newAddon,
        monthlyBalance: newMonthly,
        addonBalance: newAddon,
        deducted: cost
      };
    });

    console.log(`✅ Deducted ${cost} tokens for ${toolName} (userId: ${userId})`);
    return result;

  } catch (error) {
    if (error.message === 'INSUFFICIENT_TOKENS') {
      console.log(`❌ Insufficient tokens for ${toolName} (userId: ${userId}, required: ${cost})`);
      throw error;
    }
    console.error('Error deducting tokens:', error);
    throw error;
  }
}

/**
 * Refill monthly tokens on billing cycle
 * Called by webhook when invoice.payment_succeeded is received
 * @param {string} userId - Firebase UID
 * @param {string} plan - Subscription plan (glide, pro, ultimate)
 * @returns {Promise<Object>} Refill result
 */
async function refillMonthlyTokens(userId, plan) {
  try {
    const tokensToAdd = TOKEN_ALLOCATION[plan];

    if (!tokensToAdd) {
      throw new Error(`INVALID_PLAN: ${plan}`);
    }

    const userRef = db.collection('users').doc(userId);

    // Update monthly balance and reset usage
    await userRef.update({
      'tokens.monthlyBalance': tokensToAdd,
      'tokens.currentPeriodUsed': 0,
      'tokens.lastRefill': admin.firestore.FieldValue.serverTimestamp()
    });

    // Log refill transaction
    await userRef.collection('token_transactions').add({
      type: 'refill',
      amount: tokensToAdd,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        plan: plan,
        billingCycle: 'monthly',
        source: 'subscription_payment'
      }
    });

    console.log(`✅ Refilled ${tokensToAdd} monthly tokens for plan: ${plan} (userId: ${userId})`);

    return {
      success: true,
      tokensAdded: tokensToAdd,
      plan: plan
    };

  } catch (error) {
    console.error('Error refilling monthly tokens:', error);
    throw error;
  }
}

/**
 * Add purchased addon tokens
 * Called by webhook when user purchases token pack
 * @param {string} userId - Firebase UID
 * @param {number} amount - Number of tokens to add
 * @param {Object} metadata - Purchase metadata (price, product, etc.)
 * @returns {Promise<Object>} Purchase result
 */
async function purchaseAddonTokens(userId, amount, metadata = {}) {
  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();
    const currentAddon = userData.tokens?.addonBalance || 0;
    const newAddon = currentAddon + amount;

    // Update addon balance
    await userRef.update({
      'tokens.addonBalance': newAddon
    });

    // Log purchase transaction
    await userRef.collection('token_transactions').add({
      type: 'purchase',
      amount: amount,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        ...metadata,
        source: 'token_pack_purchase'
      }
    });

    console.log(`✅ Added ${amount} addon tokens (userId: ${userId}, new total: ${newAddon})`);

    return {
      success: true,
      tokensAdded: amount,
      newAddonBalance: newAddon
    };

  } catch (error) {
    console.error('Error purchasing addon tokens:', error);
    throw error;
  }
}

/**
 * Initialize tokens for a new subscription or upgrade
 * Called when a new subscription is created or when upgrading plans
 * @param {string} userId - Firebase UID
 * @param {string} plan - Subscription plan
 * @param {boolean} isUpgrade - Whether this is an upgrade (gives immediate full allocation)
 * @returns {Promise<Object>} Initialization result
 */
async function initializeTokens(userId, plan, isUpgrade = false) {
  try {
    const tokensToAdd = TOKEN_ALLOCATION[plan];

    if (!tokensToAdd) {
      throw new Error(`INVALID_PLAN: ${plan}`);
    }

    const userRef = db.collection('users').doc(userId);

    // Get existing token data to preserve addon tokens
    const userDoc = await userRef.get();
    const existingTokens = userDoc.exists ? userDoc.data().tokens : null;

    // Preserve addon tokens and total usage when initializing/upgrading
    const addonBalance = existingTokens?.addonBalance || 0;
    const totalUsed = existingTokens?.totalUsed || 0;

    // For upgrades: give full new allocation immediately (user decision)
    // For new subscriptions or downgrades at period end: set new allocation
    await userRef.update({
      tokens: {
        monthlyBalance: tokensToAdd,
        addonBalance: addonBalance, // Preserve purchased tokens
        totalUsed: totalUsed, // Preserve total usage stats
        currentPeriodUsed: isUpgrade ? existingTokens?.currentPeriodUsed || 0 : 0, // Preserve period usage for upgrades
        lastRefill: admin.firestore.FieldValue.serverTimestamp()
      }
    });

    // Log transaction with appropriate type
    const transactionType = isUpgrade ? 'upgrade' : 'refill';
    const source = isUpgrade ? 'plan_upgrade' : 'subscription_created';

    await userRef.collection('token_transactions').add({
      type: transactionType,
      amount: tokensToAdd,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        plan: plan,
        source: source,
        immediate: isUpgrade,
        preservedAddonTokens: addonBalance
      }
    });

    const actionMessage = isUpgrade ? `upgraded to` : `initialized for new`;
    console.log(`✅ ${isUpgrade ? 'Upgraded' : 'Initialized'} ${tokensToAdd} tokens ${actionMessage} ${plan} subscription (userId: ${userId})${addonBalance > 0 ? ` - Preserved ${addonBalance} addon tokens` : ''}`);

    return {
      success: true,
      tokensAdded: tokensToAdd,
      plan: plan,
      preservedAddonTokens: addonBalance,
      isUpgrade: isUpgrade
    };

  } catch (error) {
    console.error('Error initializing tokens:', error);
    throw error;
  }
}

/**
 * Refund tokens to user (for failed operations or errors)
 * @param {string} userId - Firebase UID
 * @param {number} amount - Number of tokens to refund
 * @param {string} reason - Reason for refund
 * @param {Object} metadata - Additional refund metadata
 * @returns {Promise<Object>} Refund result
 */
async function refundTokens(userId, amount, reason, metadata = {}) {
  const userRef = db.collection('users').doc(userId);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);

      if (!userDoc.exists) {
        throw new Error('USER_NOT_FOUND');
      }

      const userData = userDoc.data();
      const tokens = userData.tokens || {
        monthlyBalance: 0,
        addonBalance: 0,
        totalUsed: 0,
        currentPeriodUsed: 0
      };

      // Refund to monthly balance first (reverse of deduction logic)
      // This ensures refunds go back to the pool they came from
      const newMonthly = (tokens.monthlyBalance || 0) + amount;
      const newTotalUsed = Math.max(0, (tokens.totalUsed || 0) - amount);
      const newPeriodUsed = Math.max(0, (tokens.currentPeriodUsed || 0) - amount);

      // Update user document
      transaction.update(userRef, {
        'tokens.monthlyBalance': newMonthly,
        'tokens.totalUsed': newTotalUsed,
        'tokens.currentPeriodUsed': newPeriodUsed
      });

      // Log refund transaction
      const txRef = userRef.collection('token_transactions').doc();
      transaction.set(txRef, {
        type: 'refund',
        amount: amount,
        balanceAfter: newMonthly + (tokens.addonBalance || 0),
        monthlyBalance: newMonthly,
        addonBalance: tokens.addonBalance || 0,
        reason: reason,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: metadata
      });

      return {
        success: true,
        refunded: amount,
        newBalance: newMonthly + (tokens.addonBalance || 0),
        reason: reason
      };
    });

    console.log(`✅ Refunded ${amount} tokens to user ${userId} - Reason: ${reason}`);
    return result;

  } catch (error) {
    console.error('Error refunding tokens:', error);
    throw error;
  }
}

/**
 * Get token transaction history
 * @param {string} userId - Firebase UID
 * @param {number} limit - Number of transactions to return (default: 50)
 * @returns {Promise<Array>} Array of transactions
 */
async function getTokenHistory(userId, limit = 50) {
  try {
    const snapshot = await db
      .collection('users')
      .doc(userId)
      .collection('token_transactions')
      .orderBy('timestamp', 'desc')
      .limit(limit)
      .get();

    const transactions = [];
    snapshot.forEach(doc => {
      transactions.push({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate()
      });
    });

    return transactions;

  } catch (error) {
    console.error('Error fetching token history:', error);
    throw error;
  }
}

module.exports = {
  checkBalance,
  deductTokens,
  refundTokens,
  refillMonthlyTokens,
  purchaseAddonTokens,
  initializeTokens,
  getTokenHistory,
  TOKEN_ALLOCATION
};
