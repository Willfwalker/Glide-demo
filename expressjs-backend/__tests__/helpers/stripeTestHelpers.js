/**
 * Stripe Test Helpers
 * Utilities for creating mock Stripe objects in tests
 */

/**
 * Create mock Stripe customer
 * @param {Object} options - Customer options
 * @returns {Object} Mock customer
 */
function createMockCustomer(options = {}) {
  return {
    id: options.id || `cus_mock_${Date.now()}`,
    email: options.email || 'test@example.com',
    metadata: options.metadata || {},
    created: options.created || Math.floor(Date.now() / 1000),
  };
}

/**
 * Create mock Stripe subscription
 * @param {Object} options - Subscription options
 * @returns {Object} Mock subscription
 */
function createMockSubscription(options = {}) {
  return {
    id: options.id || `sub_mock_${Date.now()}`,
    customer: options.customer || 'cus_mock_001',
    status: options.status || 'active',
    items: {
      data: [{
        id: options.itemId || `si_mock_${Date.now()}`,
        price: {
          id: options.priceId || 'price_pro_monthly_test',
          recurring: {
            interval: options.interval || 'month',
          },
        },
      }],
    },
    current_period_start: options.currentPeriodStart || Math.floor(Date.now() / 1000),
    current_period_end: options.currentPeriodEnd || Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
    cancel_at_period_end: options.cancelAtPeriodEnd || false,
    trial_end: options.trialEnd || null,
    metadata: options.metadata || {},
  };
}

/**
 * Create mock checkout session
 * @param {Object} options - Checkout session options
 * @returns {Object} Mock checkout session
 */
function createMockCheckoutSession(options = {}) {
  return {
    id: options.id || `cs_mock_${Date.now()}`,
    customer: options.customer || 'cus_mock_001',
    mode: options.mode || 'subscription',
    payment_method_types: options.paymentMethods || ['card'],
    line_items: options.lineItems || [{
      price: 'price_pro_monthly_test',
      quantity: 1,
    }],
    subscription_data: options.subscriptionData,
    success_url: options.successUrl || 'http://localhost:3000/success',
    cancel_url: options.cancelUrl || 'http://localhost:3000/cancel',
    metadata: options.metadata || {},
    url: options.url || `https://checkout.stripe.com/pay/${Date.now()}`,
    amount_total: options.amountTotal || null,
    currency: options.currency || 'usd',
    status: options.status || 'open',
  };
}

/**
 * Create mock invoice
 * @param {Object} options - Invoice options
 * @returns {Object} Mock invoice
 */
function createMockInvoice(options = {}) {
  return {
    id: options.id || `in_mock_${Date.now()}`,
    customer: options.customer || 'cus_mock_001',
    subscription: options.subscription || null,
    amount_paid: options.amountPaid || 999,
    amount_due: options.amountDue || 999,
    currency: options.currency || 'usd',
    status: options.status || 'paid',
  };
}

/**
 * Create mock subscription schedule
 * @param {Object} options - Schedule options
 * @returns {Object} Mock subscription schedule
 */
function createMockSubscriptionSchedule(options = {}) {
  return {
    id: options.id || `sub_sched_mock_${Date.now()}`,
    subscription: options.subscription || 'sub_mock_001',
    status: options.status || 'active',
    phases: options.phases || [],
    created: options.created || Math.floor(Date.now() / 1000),
  };
}

/**
 * Create mock portal session
 * @param {Object} options - Portal session options
 * @returns {Object} Mock portal session
 */
function createMockPortalSession(options = {}) {
  return {
    id: options.id || `bps_mock_${Date.now()}`,
    customer: options.customer || 'cus_mock_001',
    return_url: options.returnUrl || 'http://localhost:3000/settings',
    url: options.url || `https://billing.stripe.com/session/${Date.now()}`,
    created: options.created || Math.floor(Date.now() / 1000),
  };
}

/**
 * Get price ID by plan and billing interval
 * @param {string} plan - Plan name (glide, pro, ultimate)
 * @param {string} billingInterval - Billing interval (month, year)
 * @returns {string} Price ID
 */
function getPriceId(plan, billingInterval = 'month') {
  const priceMap = {
    glide: {
      month: 'price_glide_monthly_test',
      year: 'price_glide_annual_test',
    },
    pro: {
      month: 'price_pro_monthly_test',
      year: 'price_pro_annual_test',
    },
    ultimate: {
      month: 'price_ultimate_monthly_test',
      year: 'price_ultimate_annual_test',
    },
  };

  return priceMap[plan]?.[billingInterval] || null;
}

module.exports = {
  createMockCustomer,
  createMockSubscription,
  createMockCheckoutSession,
  createMockInvoice,
  createMockSubscriptionSchedule,
  createMockPortalSession,
  getPriceId,
};
