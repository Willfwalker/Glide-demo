/**
 * Webhook Test Fixtures
 * Sample Stripe webhook events for testing
 */

const WEBHOOK_FIXTURES = {
  checkoutSessionCompleted: {
    subscription: {
      id: 'evt_test_checkout_sub_001',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_sub_001',
          object: 'checkout.session',
          customer: 'cus_test_001',
          mode: 'subscription',
          payment_status: 'paid',
          metadata: {
            userId: 'user_001',
            plan: 'pro',
            type: 'subscription',
          },
        },
      },
    },

    tokenPurchase: {
      id: 'evt_test_checkout_token_001',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_token_001',
          object: 'checkout.session',
          customer: 'cus_test_001',
          mode: 'payment',
          payment_status: 'paid',
          amount_total: 999,
          currency: 'usd',
          metadata: {
            userId: 'user_001',
            type: 'token_purchase',
            tokens: '100',
            packName: 'standard',
          },
        },
      },
    },
  },

  subscriptionCreated: {
    trialing: {
      id: 'evt_test_sub_created_001',
      type: 'customer.subscription.created',
      data: {
        object: {
          id: 'sub_test_trial_001',
          object: 'subscription',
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
      },
    },

    active: {
      id: 'evt_test_sub_created_002',
      type: 'customer.subscription.created',
      data: {
        object: {
          id: 'sub_test_active_001',
          object: 'subscription',
          customer: 'cus_test_002',
          status: 'active',
          items: {
            data: [{
              id: 'si_test_002',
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
    },
  },

  subscriptionUpdated: {
    planChange: {
      id: 'evt_test_sub_updated_001',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_test_active_001',
          object: 'subscription',
          customer: 'cus_test_002',
          status: 'active',
          items: {
            data: [{
              id: 'si_test_002',
              price: {
                id: 'price_ultimate_monthly_test', // Changed from pro to ultimate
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
            plan: 'ultimate', // Updated plan
          },
        },
      },
    },

    scheduledChangeCompleted: {
      id: 'evt_test_sub_updated_002',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_test_ultimate_001',
          object: 'subscription',
          customer: 'cus_test_005',
          status: 'active',
          items: {
            data: [{
              id: 'si_test_005',
              price: {
                id: 'price_glide_monthly_test', // Downgraded from ultimate to glide
                recurring: { interval: 'month' },
              },
            }],
          },
          current_period_start: Math.floor(Date.now() / 1000),
          current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
          cancel_at_period_end: false,
          trial_end: null,
          metadata: {
            userId: 'user_scheduled_001',
            plan: 'ultimate', // Old plan in metadata
          },
        },
      },
    },

    cancelAtPeriodEnd: {
      id: 'evt_test_sub_updated_003',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_test_cancel_001',
          object: 'subscription',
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
      },
    },
  },

  subscriptionDeleted: {
    basic: {
      id: 'evt_test_sub_deleted_001',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_test_cancel_001',
          object: 'subscription',
          customer: 'cus_test_003',
          status: 'canceled',
          items: {
            data: [{
              id: 'si_test_003',
              price: {
                id: 'price_glide_monthly_test',
                recurring: { interval: 'month' },
              },
            }],
          },
          current_period_start: Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60,
          current_period_end: Math.floor(Date.now() / 1000),
          cancel_at_period_end: false,
          trial_end: null,
          metadata: {
            userId: 'user_canceled_001',
            plan: 'glide',
          },
        },
      },
    },
  },

  invoicePaymentSucceeded: {
    subscription: {
      id: 'evt_test_invoice_paid_001',
      type: 'invoice.payment_succeeded',
      data: {
        object: {
          id: 'in_test_001',
          object: 'invoice',
          customer: 'cus_test_002',
          subscription: 'sub_test_active_001',
          amount_paid: 999,
          amount_due: 999,
          currency: 'usd',
          status: 'paid',
        },
      },
    },

    nonSubscription: {
      id: 'evt_test_invoice_paid_002',
      type: 'invoice.payment_succeeded',
      data: {
        object: {
          id: 'in_test_002',
          object: 'invoice',
          customer: 'cus_test_001',
          subscription: null, // No subscription (one-time payment)
          amount_paid: 499,
          amount_due: 499,
          currency: 'usd',
          status: 'paid',
        },
      },
    },
  },

  invoicePaymentFailed: {
    basic: {
      id: 'evt_test_invoice_failed_001',
      type: 'invoice.payment_failed',
      data: {
        object: {
          id: 'in_test_failed_001',
          object: 'invoice',
          customer: 'cus_test_004',
          subscription: 'sub_test_pastdue_001',
          amount_paid: 0,
          amount_due: 999,
          currency: 'usd',
          status: 'open',
        },
      },
    },
  },

  subscriptionTrialWillEnd: {
    basic: {
      id: 'evt_test_trial_will_end_001',
      type: 'customer.subscription.trial_will_end',
      data: {
        object: {
          id: 'sub_test_trial_001',
          object: 'subscription',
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
          trial_end: Math.floor(Date.now() / 1000) + 3 * 24 * 60 * 60, // 3 days from now
          metadata: {
            userId: 'user_trial_001',
            plan: 'pro',
          },
        },
      },
    },
  },
};

module.exports = WEBHOOK_FIXTURES;
