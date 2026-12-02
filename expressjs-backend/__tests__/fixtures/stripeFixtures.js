/**
 * Stripe Test Fixtures
 * Sample Stripe objects for testing
 */

const STRIPE_FIXTURES = {
  // Customer fixtures
  customer: {
    basic: {
      id: 'cus_test_001',
      email: 'test@example.com',
      metadata: { userId: 'user_001' },
      created: Math.floor(Date.now() / 1000),
    },

    withSubscription: {
      id: 'cus_test_002',
      email: 'active@example.com',
      metadata: { userId: 'user_active_001' },
      created: Math.floor(Date.now() / 1000),
    },
  },

  // Subscription fixtures
  subscription: {
    trialing: {
      id: 'sub_test_trial_001',
      customer: 'cus_test_001',
      status: 'trialing',
      items: {
        data: [{
          id: 'si_test_001',
          price: {
            id: 'price_pro_monthly_test',
            recurring: { interval: 'month' },
          },
        }],
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      cancel_at_period_end: false,
      trial_end: Math.floor(Date.now() / 1000) + 14 * 24 * 60 * 60,
      metadata: {
        userId: 'user_trial_001',
        plan: 'pro',
      },
    },

    active: {
      id: 'sub_test_active_001',
      customer: 'cus_test_002',
      status: 'active',
      items: {
        data: [{
          id: 'si_test_002',
          price: {
            id: 'price_pro_monthly_test',
            recurring: { interval: 'month' },
          },
        }],
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      cancel_at_period_end: false,
      trial_end: null,
      metadata: {
        userId: 'user_active_001',
        plan: 'pro',
      },
    },

    cancelAtPeriodEnd: {
      id: 'sub_test_cancel_001',
      customer: 'cus_test_003',
      status: 'active',
      items: {
        data: [{
          id: 'si_test_003',
          price: {
            id: 'price_glide_monthly_test',
            recurring: { interval: 'month' },
          },
        }],
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      cancel_at_period_end: true,
      trial_end: null,
      metadata: {
        userId: 'user_canceled_001',
        plan: 'glide',
      },
    },

    pastDue: {
      id: 'sub_test_pastdue_001',
      customer: 'cus_test_004',
      status: 'past_due',
      items: {
        data: [{
          id: 'si_test_004',
          price: {
            id: 'price_pro_monthly_test',
            recurring: { interval: 'month' },
          },
        }],
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      cancel_at_period_end: false,
      trial_end: null,
      metadata: {
        userId: 'user_pastdue_001',
        plan: 'pro',
      },
    },

    ultimate: {
      id: 'sub_test_ultimate_001',
      customer: 'cus_test_005',
      status: 'active',
      items: {
        data: [{
          id: 'si_test_005',
          price: {
            id: 'price_ultimate_monthly_test',
            recurring: { interval: 'month' },
          },
        }],
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      cancel_at_period_end: false,
      trial_end: null,
      metadata: {
        userId: 'user_ultimate_001',
        plan: 'ultimate',
      },
    },
  },

  // Checkout session fixtures
  checkoutSession: {
    subscription: {
      id: 'cs_test_sub_001',
      customer: 'cus_test_001',
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{
        price: 'price_pro_monthly_test',
        quantity: 1,
      }],
      subscription_data: {
        trial_period_days: 14,
        metadata: {
          userId: 'user_001',
          plan: 'pro',
        },
      },
      success_url: 'http://localhost:3000/settings?tab=subscription&session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'http://localhost:3000/settings?tab=subscription',
      metadata: {
        userId: 'user_001',
        plan: 'pro',
        type: 'subscription',
      },
      url: 'https://checkout.stripe.com/pay/cs_test_sub_001',
    },

    tokenPurchase: {
      id: 'cs_test_token_001',
      customer: 'cus_test_001',
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        price: 'price_token_standard_test',
        quantity: 1,
      }],
      success_url: 'http://localhost:3000/settings?tab=subscription&token_purchase=success',
      cancel_url: 'http://localhost:3000/settings?tab=subscription',
      metadata: {
        userId: 'user_001',
        type: 'token_purchase',
        tokens: '100',
        packName: 'standard',
      },
      amount_total: 999,
      currency: 'usd',
      url: 'https://checkout.stripe.com/pay/cs_test_token_001',
    },
  },

  // Invoice fixtures
  invoice: {
    paid: {
      id: 'in_test_001',
      customer: 'cus_test_002',
      subscription: 'sub_test_active_001',
      amount_paid: 999,
      amount_due: 999,
      currency: 'usd',
      status: 'paid',
    },

    failed: {
      id: 'in_test_failed_001',
      customer: 'cus_test_004',
      subscription: 'sub_test_pastdue_001',
      amount_paid: 0,
      amount_due: 999,
      currency: 'usd',
      status: 'open',
    },
  },

  // Subscription schedule fixtures
  subscriptionSchedule: {
    downgrade: {
      id: 'sub_sched_test_001',
      subscription: 'sub_test_ultimate_001',
      status: 'active',
      phases: [
        {
          items: [{ price: 'price_ultimate_monthly_test', quantity: 1 }],
          start_date: Math.floor(Date.now() / 1000),
          end_date: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
        },
        {
          items: [{ price: 'price_glide_monthly_test', quantity: 1 }],
          start_date: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
        },
      ],
    },
  },

  // Portal session fixture
  portalSession: {
    basic: {
      id: 'bps_test_001',
      customer: 'cus_test_002',
      return_url: 'http://localhost:3000/settings?tab=subscription',
      url: 'https://billing.stripe.com/session/bps_test_001',
    },
  },
};

module.exports = STRIPE_FIXTURES;
