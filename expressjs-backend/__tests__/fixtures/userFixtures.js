/**
 * User Test Fixtures
 * Sample user data for testing
 */

const USER_FIXTURES = {
  newUser: {
    uid: 'user_new_001',
    email: 'new@test.com',
    emailVerified: true,
    createdAt: new Date(),
    // No Stripe customer ID, no subscription, no tokens
  },

  trialingUser: {
    uid: 'user_trial_001',
    email: 'trial@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_001',
    subscription: {
      status: 'trialing',
      plan: 'pro',
      stripeSubscriptionId: 'sub_test_trial_001',
      stripePriceId: 'price_pro_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 100, // Pro plan allocation
      addonBalance: 250, // Trial bonus tokens
      totalUsed: 0,
      currentPeriodUsed: 0,
      lastRefill: new Date(),
    },
  },

  activeGlideUser: {
    uid: 'user_active_glide_001',
    email: 'glide@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_glide_001',
    subscription: {
      status: 'active',
      plan: 'glide',
      stripeSubscriptionId: 'sub_test_glide_001',
      stripePriceId: 'price_glide_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 15, // Used 5 out of 20
      addonBalance: 0,
      totalUsed: 5,
      currentPeriodUsed: 5,
      lastRefill: new Date(),
    },
  },

  activeProUser: {
    uid: 'user_active_001',
    email: 'active@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_002',
    subscription: {
      status: 'active',
      plan: 'pro',
      stripeSubscriptionId: 'sub_test_active_001',
      stripePriceId: 'price_pro_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 75, // Used 25 out of 100
      addonBalance: 50, // Purchased addon tokens
      totalUsed: 125,
      currentPeriodUsed: 25,
      lastRefill: new Date(),
    },
  },

  ultimateUser: {
    uid: 'user_ultimate_001',
    email: 'ultimate@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_005',
    subscription: {
      status: 'active',
      plan: 'ultimate',
      stripeSubscriptionId: 'sub_test_ultimate_001',
      stripePriceId: 'price_ultimate_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 300, // Full ultimate allocation
      addonBalance: 0,
      totalUsed: 200,
      currentPeriodUsed: 0,
      lastRefill: new Date(),
    },
  },

  canceledUser: {
    uid: 'user_canceled_001',
    email: 'canceled@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_003',
    subscription: {
      status: 'canceled',
      plan: 'glide',
      stripeSubscriptionId: 'sub_test_cancel_001',
      stripePriceId: 'price_glide_monthly_test',
      currentPeriodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: new Date(),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 0, // Cleared on cancellation
      addonBalance: 120, // Preserved addon tokens
      totalUsed: 500,
      currentPeriodUsed: 0,
      lastRefill: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    },
  },

  cancelAtPeriodEndUser: {
    uid: 'user_cancel_pending_001',
    email: 'cancelpending@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_cancel_pending_001',
    subscription: {
      status: 'active',
      plan: 'pro',
      stripeSubscriptionId: 'sub_test_cancel_pending_001',
      stripePriceId: 'price_pro_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: true, // Scheduled for cancellation
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 80,
      addonBalance: 0,
      totalUsed: 120,
      currentPeriodUsed: 20,
      lastRefill: new Date(),
    },
  },

  scheduledDowngradeUser: {
    uid: 'user_scheduled_001',
    email: 'scheduled@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_scheduled_001',
    subscription: {
      status: 'active',
      plan: 'ultimate',
      stripeSubscriptionId: 'sub_test_ultimate_001',
      stripePriceId: 'price_ultimate_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      scheduledChange: {
        newPlan: 'glide',
        newPriceId: 'price_glide_monthly_test',
        effectiveDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        scheduleId: 'sub_sched_test_001',
      },
    },
    tokens: {
      monthlyBalance: 300,
      addonBalance: 0,
      totalUsed: 200,
      currentPeriodUsed: 0,
      lastRefill: new Date(),
    },
  },

  pastDueUser: {
    uid: 'user_pastdue_001',
    email: 'pastdue@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_004',
    subscription: {
      status: 'past_due',
      plan: 'pro',
      stripeSubscriptionId: 'sub_test_pastdue_001',
      stripePriceId: 'price_pro_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 100,
      addonBalance: 0,
      totalUsed: 50,
      currentPeriodUsed: 0,
      lastRefill: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    },
  },

  userWithExistingAddonTokens: {
    uid: 'user_addon_001',
    email: 'addon@test.com',
    emailVerified: true,
    stripeCustomerId: null, // About to create paid subscription
    subscription: null,
    tokens: {
      monthlyBalance: 0,
      addonBalance: 250, // Existing free trial bonus tokens
      totalUsed: 50,
      currentPeriodUsed: 50,
      lastRefill: null,
    },
  },

  insufficientTokensUser: {
    uid: 'user_insufficient_001',
    email: 'insufficient@test.com',
    emailVerified: true,
    stripeCustomerId: 'cus_test_insufficient_001',
    subscription: {
      status: 'active',
      plan: 'glide',
      stripeSubscriptionId: 'sub_test_insufficient_001',
      stripePriceId: 'price_glide_monthly_test',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    tokens: {
      monthlyBalance: 3, // Low balance
      addonBalance: 0,
      totalUsed: 17,
      currentPeriodUsed: 17,
      lastRefill: new Date(),
    },
  },
};

module.exports = USER_FIXTURES;
