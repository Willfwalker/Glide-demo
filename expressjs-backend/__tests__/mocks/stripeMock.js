/**
 * Stripe SDK Mock
 * Provides mock implementations of all Stripe API methods used in the application
 */

const crypto = require('crypto');

// In-memory storage for test data
const mockData = {
  customers: new Map(),
  subscriptions: new Map(),
  invoices: new Map(),
  checkoutSessions: new Map(),
  subscriptionSchedules: new Map(),
  portalSessions: new Map(),
};

// Reset all mock data (call between tests)
const resetMockData = () => {
  mockData.customers.clear();
  mockData.subscriptions.clear();
  mockData.invoices.clear();
  mockData.checkoutSessions.clear();
  mockData.subscriptionSchedules.clear();
  mockData.portalSessions.clear();
};

// Mock Stripe instance
const createMockStripe = () => {
  return {
    customers: {
      create: jest.fn(async (params) => {
        const customer = {
          id: `cus_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          email: params.email,
          metadata: params.metadata || {},
          created: Math.floor(Date.now() / 1000),
        };
        mockData.customers.set(customer.id, customer);
        return customer;
      }),

      retrieve: jest.fn(async (customerId) => {
        const customer = mockData.customers.get(customerId);
        if (!customer) {
          const error = new Error('No such customer');
          error.code = 'resource_missing';
          error.type = 'StripeInvalidRequestError';
          throw error;
        }
        return customer;
      }),

      update: jest.fn(async (customerId, params) => {
        const customer = mockData.customers.get(customerId);
        if (!customer) {
          const error = new Error('No such customer');
          error.code = 'resource_missing';
          throw error;
        }
        Object.assign(customer, params);
        return customer;
      }),
    },

    checkout: {
      sessions: {
        create: jest.fn(async (params) => {
          const session = {
            id: `cs_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            customer: params.customer,
            mode: params.mode,
            payment_method_types: params.payment_method_types,
            line_items: params.line_items,
            subscription_data: params.subscription_data,
            success_url: params.success_url,
            cancel_url: params.cancel_url,
            metadata: params.metadata || {},
            url: `https://checkout.stripe.com/pay/${Date.now()}`,
            discounts: params.discounts,
            allow_promotion_codes: params.allow_promotion_codes,
            amount_total: params.mode === 'payment' ? 999 : null,
            currency: 'usd',
            status: 'open',
          };
          mockData.checkoutSessions.set(session.id, session);
          return session;
        }),

        retrieve: jest.fn(async (sessionId) => {
          const session = mockData.checkoutSessions.get(sessionId);
          if (!session) {
            throw new Error('No such checkout session');
          }
          return session;
        }),
      },
    },

    subscriptions: {
      create: jest.fn(async (params) => {
        const subscription = {
          id: `sub_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          customer: params.customer,
          status: params.trial_period_days ? 'trialing' : 'active',
          items: {
            data: [{
              id: `si_mock_${Date.now()}`,
              price: {
                id: params.items[0].price,
                recurring: { interval: 'month' },
              },
            }],
          },
          current_period_start: Math.floor(Date.now() / 1000),
          current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
          cancel_at_period_end: false,
          trial_end: params.trial_period_days
            ? Math.floor(Date.now() / 1000) + params.trial_period_days * 24 * 60 * 60
            : null,
          metadata: params.metadata || {},
        };
        mockData.subscriptions.set(subscription.id, subscription);
        return subscription;
      }),

      retrieve: jest.fn(async (subscriptionId) => {
        const subscription = mockData.subscriptions.get(subscriptionId);
        if (!subscription) {
          const error = new Error('No such subscription');
          error.code = 'resource_missing';
          throw error;
        }
        return subscription;
      }),

      update: jest.fn(async (subscriptionId, params) => {
        const subscription = mockData.subscriptions.get(subscriptionId);
        if (!subscription) {
          const error = new Error('No such subscription');
          error.code = 'resource_missing';
          throw error;
        }

        // Handle cancel_at_period_end
        if (params.cancel_at_period_end !== undefined) {
          subscription.cancel_at_period_end = params.cancel_at_period_end;
        }

        // Handle items update (plan change)
        if (params.items) {
          subscription.items.data[0].id = params.items[0].id;
          subscription.items.data[0].price.id = params.items[0].price;
        }

        // Handle proration_behavior
        if (params.proration_behavior) {
          subscription.proration_behavior = params.proration_behavior;
        }

        return subscription;
      }),

      cancel: jest.fn(async (subscriptionId) => {
        const subscription = mockData.subscriptions.get(subscriptionId);
        if (!subscription) {
          throw new Error('No such subscription');
        }
        subscription.status = 'canceled';
        subscription.canceled_at = Math.floor(Date.now() / 1000);
        return subscription;
      }),

      list: jest.fn(async (params) => {
        const subscriptions = Array.from(mockData.subscriptions.values());
        let filtered = subscriptions;

        if (params.customer) {
          filtered = filtered.filter(sub => sub.customer === params.customer);
        }

        return {
          data: filtered.slice(0, params.limit || 100),
          has_more: false,
        };
      }),
    },

    subscriptionSchedules: {
      create: jest.fn(async (params) => {
        const subscription = mockData.subscriptions.get(params.from_subscription);
        if (!subscription) {
          throw new Error('No such subscription');
        }

        const schedule = {
          id: `sub_sched_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          subscription: params.from_subscription,
          status: 'active',
          phases: [],
          created: Math.floor(Date.now() / 1000),
        };
        mockData.subscriptionSchedules.set(schedule.id, schedule);
        return schedule;
      }),

      update: jest.fn(async (scheduleId, params) => {
        const schedule = mockData.subscriptionSchedules.get(scheduleId);
        if (!schedule) {
          throw new Error('No such subscription schedule');
        }

        if (params.phases) {
          schedule.phases = params.phases;
        }

        return schedule;
      }),

      list: jest.fn(async (params) => {
        const schedules = Array.from(mockData.subscriptionSchedules.values());
        let filtered = schedules;

        if (params.subscription) {
          filtered = filtered.filter(sched => sched.subscription === params.subscription);
        }

        return {
          data: filtered.slice(0, params.limit || 100),
          has_more: false,
        };
      }),

      release: jest.fn(async (scheduleId) => {
        const schedule = mockData.subscriptionSchedules.get(scheduleId);
        if (!schedule) {
          throw new Error('No such subscription schedule');
        }

        schedule.status = 'released';
        const subscription = mockData.subscriptions.get(schedule.subscription);
        return subscription;
      }),
    },

    billingPortal: {
      sessions: {
        create: jest.fn(async (params) => {
          const session = {
            id: `bps_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            customer: params.customer,
            return_url: params.return_url,
            url: `https://billing.stripe.com/session/${Date.now()}`,
            created: Math.floor(Date.now() / 1000),
          };
          mockData.portalSessions.set(session.id, session);
          return session;
        }),
      },
    },

    prices: {
      retrieve: jest.fn(async (priceId) => {
        return {
          id: priceId,
          object: 'price',
          active: true,
          currency: 'usd',
          recurring: {
            interval: priceId.includes('annual') ? 'year' : 'month',
          },
          unit_amount: 999,
        };
      }),
    },

    webhooks: {
      constructEvent: jest.fn((payload, signature, secret) => {
        // Simple signature verification mock
        // In real tests, you can use the actual Stripe signature algorithm
        if (!signature || signature === 'invalid') {
          const error = new Error('No signatures found matching the expected signature for payload');
          error.type = 'StripeSignatureVerificationError';
          throw error;
        }

        // Parse the payload
        const parsedPayload = typeof payload === 'string' ? JSON.parse(payload) : payload;
        return parsedPayload;
      }),

      generateTestHeaderString: jest.fn((opts) => {
        const timestamp = opts.timestamp || Math.floor(Date.now() / 1000);
        const payload = JSON.stringify(opts.payload);
        const signature = crypto
          .createHmac('sha256', opts.secret)
          .update(`${timestamp}.${payload}`)
          .digest('hex');

        return `t=${timestamp},v1=${signature}`;
      }),
    },
  };
};

// Export mock creator and reset function
module.exports = {
  createMockStripe,
  resetMockData,
  mockData,
};
