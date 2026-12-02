const { db } = require('../config/firebase');
const admin = require('firebase-admin');
const tokenService = require('./tokenService');
const { v4: uuidv4 } = require('uuid');

/**
 * Referral Service
 * Handles all referral operations including code generation, validation,
 * attribution tracking, and reward distribution
 */

const REFERRAL_CODE_PREFIX = 'GLI';
const REFERRAL_CODE_LENGTH = 5;
const ATTRIBUTION_WINDOW_DAYS = 90;

/**
 * Generate a unique referral code for a user
 * Format: GLI-{5-CHAR} (e.g., GLI-A7X2K)
 * @param {string} userId - Firebase UID
 * @returns {Promise<string>} - Generated referral code
 */
async function generateReferralCode(userId) {
  try {
    // Check if user already has a referral code
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();
    if (userData.referral?.code) {
      return userData.referral.code;
    }

    // Generate unique code
    let code;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      // Generate random alphanumeric code
      const randomPart = generateRandomAlphanumeric(REFERRAL_CODE_LENGTH);
      code = `${REFERRAL_CODE_PREFIX}-${randomPart}`;

      // Check if code already exists
      const codeDoc = await db.collection('referral_codes').doc(code).get();
      if (!codeDoc.exists) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      throw new Error('FAILED_TO_GENERATE_UNIQUE_CODE');
    }

    // Create referral code document
    await db.collection('referral_codes').doc(code).set({
      code: code,
      userId: userId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isActive: true,
      totalClicks: 0,
      totalSignups: 0,
      lastUsedAt: null
    });

    // Update user document with referral code
    await db.collection('users').doc(userId).update({
      referral: {
        code: code,
        totalReferrals: 0,
        tokensEarnedFromReferrals: 0,
        wasReferred: userData.referral?.wasReferred || false,
        referredBy: userData.referral?.referredBy || null,
        referredByCode: userData.referral?.referredByCode || null,
        referralSignupDate: userData.referral?.referralSignupDate || null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      }
    });

    return code;

  } catch (error) {
    console.error('Error generating referral code:', error);
    throw error;
  }
}

/**
 * Helper function to generate random alphanumeric string
 * @param {number} length - Length of string to generate
 * @returns {string} - Random alphanumeric string (uppercase)
 */
function generateRandomAlphanumeric(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Track a referral link click (before signup)
 * Creates click record for 90-day attribution window
 * @param {string} referralCode - Code from URL parameter
 * @param {Object} clickData - IP address, user agent, etc.
 * @returns {Promise<Object>} - Session tracking info for localStorage
 */
async function trackReferralClick(referralCode, clickData = {}) {
  try {
    // Validate referral code exists and is active
    const codeDoc = await db.collection('referral_codes').doc(referralCode).get();

    if (!codeDoc.exists) {
      throw new Error('INVALID_REFERRAL_CODE');
    }

    const codeData = codeDoc.data();
    if (!codeData.isActive) {
      throw new Error('REFERRAL_CODE_INACTIVE');
    }

    // Generate session ID for tracking
    const sessionId = uuidv4();
    const clickTimestamp = new Date();
    const expiresAt = new Date(clickTimestamp.getTime() + (ATTRIBUTION_WINDOW_DAYS * 24 * 60 * 60 * 1000));

    // Create click tracking document
    const clickRef = db.collection('referral_clicks').doc();
    await clickRef.set({
      referralCode: referralCode,
      referrerUserId: codeData.userId,
      clickTimestamp: admin.firestore.Timestamp.fromDate(clickTimestamp),
      ipAddress: clickData.ipAddress || 'unknown',
      userAgent: clickData.userAgent || 'unknown',
      converted: false,
      convertedUserId: null,
      convertedAt: null,
      expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
      sessionId: sessionId
    });

    // Increment click count on referral code
    await db.collection('referral_codes').doc(referralCode).update({
      totalClicks: admin.firestore.FieldValue.increment(1)
    });

    return {
      sessionId: sessionId,
      referralCode: referralCode,
      expiresAt: expiresAt.toISOString()
    };

  } catch (error) {
    console.error('Error tracking referral click:', error);
    throw error;
  }
}

/**
 * Validate referral code during signup
 * Checks code exists, is active, and attribution window is valid
 * @param {string} code - Referral code entered or from session
 * @param {string} sessionId - Session ID from click tracking
 * @returns {Promise<Object>} - Referrer info and validation result
 */
async function validateReferralForSignup(code, sessionId) {
  try {
    // Validate referral code exists
    const codeDoc = await db.collection('referral_codes').doc(code).get();

    if (!codeDoc.exists) {
      return {
        valid: false,
        reason: 'INVALID_REFERRAL_CODE'
      };
    }

    const codeData = codeDoc.data();

    if (!codeData.isActive) {
      return {
        valid: false,
        reason: 'REFERRAL_CODE_INACTIVE'
      };
    }

    // Find click record by sessionId
    const clicksSnapshot = await db.collection('referral_clicks')
      .where('sessionId', '==', sessionId)
      .where('referralCode', '==', code)
      .limit(1)
      .get();

    if (clicksSnapshot.empty) {
      return {
        valid: false,
        reason: 'SESSION_NOT_FOUND'
      };
    }

    const clickData = clicksSnapshot.docs[0].data();

    // Check if already converted
    if (clickData.converted) {
      return {
        valid: false,
        reason: 'ALREADY_CONVERTED'
      };
    }

    // Check attribution window
    if (!isWithinAttributionWindow(clickData.clickTimestamp)) {
      return {
        valid: false,
        reason: 'ATTRIBUTION_WINDOW_EXPIRED'
      };
    }

    return {
      valid: true,
      referrerUserId: codeData.userId,
      clickId: clicksSnapshot.docs[0].id
    };

  } catch (error) {
    console.error('Error validating referral:', error);
    throw error;
  }
}

/**
 * Check if attribution window is still valid (90 days)
 * @param {admin.firestore.Timestamp} clickTimestamp - When link was clicked
 * @returns {boolean} - True if within 90 days
 */
function isWithinAttributionWindow(clickTimestamp) {
  const now = new Date();
  const clickDate = clickTimestamp.toDate();
  const daysSinceClick = (now - clickDate) / (1000 * 60 * 60 * 24);

  return daysSinceClick <= ATTRIBUTION_WINDOW_DAYS;
}

/**
 * Process referral rewards after successful signup
 * Grants 50 tokens to both referrer and new user
 * @param {string} newUserId - UID of new user
 * @param {string} referralCode - Code used
 * @param {string} sessionId - Click session ID
 * @returns {Promise<Object>} - Reward distribution result
 */
async function processReferralRewards(newUserId, referralCode, sessionId) {
  try {
    // Validate referral
    const validation = await validateReferralForSignup(referralCode, sessionId);

    if (!validation.valid) {
      throw new Error(`REFERRAL_VALIDATION_FAILED: ${validation.reason}`);
    }

    const referrerUserId = validation.referrerUserId;

    // Prevent self-referral
    if (referrerUserId === newUserId) {
      throw new Error('SELF_REFERRAL_NOT_ALLOWED');
    }

    // Grant 50 tokens to referrer
    await tokenService.purchaseAddonTokens(referrerUserId, 50, {
      source: 'referral_reward',
      referredUserId: newUserId,
      referralCode: referralCode,
      description: 'Referral reward for bringing a new user'
    });

    // Grant 50 tokens to new user
    await tokenService.purchaseAddonTokens(newUserId, 50, {
      source: 'referral_signup_bonus',
      referredBy: referrerUserId,
      referralCode: referralCode,
      description: 'Welcome bonus for signing up with a referral code'
    });

    // Update referrer stats
    const referrerRef = db.collection('users').doc(referrerUserId);
    await referrerRef.update({
      'referral.totalReferrals': admin.firestore.FieldValue.increment(1),
      'referral.tokensEarnedFromReferrals': admin.firestore.FieldValue.increment(50),
      'referral.lastUpdated': admin.firestore.FieldValue.serverTimestamp()
    });

    // Update new user referral info
    const newUserRef = db.collection('users').doc(newUserId);
    await newUserRef.update({
      'referral.wasReferred': true,
      'referral.referredBy': referrerUserId,
      'referral.referredByCode': referralCode,
      'referral.referralSignupDate': admin.firestore.FieldValue.serverTimestamp()
    });

    // Mark click as converted
    await db.collection('referral_clicks').doc(validation.clickId).update({
      converted: true,
      convertedUserId: newUserId,
      convertedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Increment signup count on referral code
    await db.collection('referral_codes').doc(referralCode).update({
      totalSignups: admin.firestore.FieldValue.increment(1),
      lastUsedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Get new user email for logging
    const newUserDoc = await newUserRef.get();
    const newUserEmail = newUserDoc.data()?.email || 'unknown';

    // Log to referrer's history
    await referrerRef.collection('referral_history').add({
      eventType: 'referral_signup',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      newUserUid: newUserId,
      newUserEmail: newUserEmail,
      tokensAwarded: 50,
      referralCode: referralCode,
      metadata: {
        sessionId: sessionId
      }
    });

    // Log to new user's history
    await newUserRef.collection('referral_history').add({
      eventType: 'reward_granted',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      tokensAwarded: 50,
      referralCode: referralCode,
      metadata: {
        referredBy: referrerUserId,
        reason: 'signup_bonus'
      }
    });

    return {
      success: true,
      referrerUserId: referrerUserId,
      newUserId: newUserId,
      tokensGranted: 50,
      referralCode: referralCode
    };

  } catch (error) {
    console.error('Error processing referral rewards:', error);
    throw error;
  }
}

/**
 * Get referral statistics for a user
 * @param {string} userId - Firebase UID
 * @returns {Promise<Object>} - Stats: total referrals, tokens earned, etc.
 */
async function getReferralStats(userId) {
  try {
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      throw new Error('USER_NOT_FOUND');
    }

    const userData = userDoc.data();
    const referralData = userData.referral || {};

    // Get referral code (generate if doesn't exist)
    let code = referralData.code;
    if (!code) {
      code = await generateReferralCode(userId);
    }

    // Get click stats from referral_codes collection
    const codeDoc = await db.collection('referral_codes').doc(code).get();
    const codeData = codeDoc.exists ? codeDoc.data() : {};

    // Calculate conversion rate
    const totalClicks = codeData.totalClicks || 0;
    const totalSignups = referralData.totalReferrals || 0;
    const conversionRate = totalClicks > 0 ? ((totalSignups / totalClicks) * 100).toFixed(1) : 0;

    return {
      code: code,
      totalReferrals: referralData.totalReferrals || 0,
      tokensEarned: referralData.tokensEarnedFromReferrals || 0,
      totalClicks: totalClicks,
      conversionRate: parseFloat(conversionRate),
      wasReferred: referralData.wasReferred || false,
      referredBy: referralData.referredBy || null,
      referredByCode: referralData.referredByCode || null
    };

  } catch (error) {
    console.error('Error getting referral stats:', error);
    throw error;
  }
}

/**
 * Get referral history for a user
 * @param {string} userId - Firebase UID
 * @param {number} limit - Number of events to return (default: 20)
 * @returns {Promise<Array>} - Array of referral events
 */
async function getReferralHistory(userId, limit = 20) {
  try {
    const snapshot = await db
      .collection('users')
      .doc(userId)
      .collection('referral_history')
      .orderBy('timestamp', 'desc')
      .limit(limit)
      .get();

    const history = [];
    snapshot.forEach(doc => {
      history.push({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate()
      });
    });

    return history;

  } catch (error) {
    console.error('Error getting referral history:', error);
    throw error;
  }
}

module.exports = {
  generateReferralCode,
  trackReferralClick,
  validateReferralForSignup,
  processReferralRewards,
  getReferralStats,
  getReferralHistory,
  isWithinAttributionWindow
};
