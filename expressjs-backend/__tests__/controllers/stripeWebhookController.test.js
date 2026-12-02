/**
 * Stripe Webhook Controller Tests
 * Tests for all webhook event handlers - critical for subscription lifecycle
 */

jest.mock('../../config/firebase');
jest.mock('../../services/stripeService');
jest.mock('../../services/tokenService');

const stripeWebhookController = require('../../controllers/stripeWebhookController');
const { resetMockDatabase, createTestUser, getTestUser } = require('../mocks/firebaseMock');
const tokenService = require('../../services/tokenService');
const WEBHOOK_FIXTURES = require('../fixtures/webhookFixtures');

describe('stripeWebhookController', () => {
  let mockReq, mockRes, mockDb;

  beforeEach(() => {
    resetMockDatabase();
    jest.clearAllMocks();

    // Get mock database from firebase mock
    const { createMockDb } = require('../mocks/firebaseMock');
    mockDb = createMockDb();

    // Inject mock database into webhook controller
    stripeWebhookController.setDbInstance(mockDb);

    mockReq = {
      headers: { 'stripe-signature': 'valid_signature' },
      rawBody: JSON.stringify({}),
      body: {},
    };

    mockRes = {
      json: jest.fn().mockReturnThis(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };

    // Mock Stripe webhook verification
    const stripeService = require('../../services/stripeService');
    stripeService.stripe = {
      webhooks: {
        constructEvent: jest.fn((payload, signature, secret) => {
          if (signature === 'invalid') {
            const error = new Error('Invalid signature');
            error.type = 'StripeSignatureVerificationError';
            throw error;
          }
          return typeof payload === 'string' ? JSON.parse(payload) : payload;
        }),
      },
    };
  });

  describe('webhook signature verification', () => {
    it('should reject invalid signature with 400', async () => {
      mockReq.headers['stripe-signature'] = 'invalid';

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
    });

    it('should accept valid signature', async () => {
      mockReq.rawBody = JSON.stringify(WEBHOOK_FIXTURES.checkoutSessionCompleted.subscription);

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith({ received: true });
    });
  });

  describe('checkout.session.completed', () => {
    it('should process token purchase immediately', async () => {
      const event = WEBHOOK_FIXTURES.checkoutSessionCompleted.tokenPurchase;
      mockReq.rawBody = JSON.stringify(event);

      tokenService.purchaseAddonTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.purchaseAddonTokens).toHaveBeenCalledWith(
        'user_001',
        100,
        expect.objectContaining({ packName: 'standard' })
      );
    });

    it('should skip subscription processing (handled by subscription.created)', async () => {
      const event = WEBHOOK_FIXTURES.checkoutSessionCompleted.subscription;
      mockReq.rawBody = JSON.stringify(event);

      tokenService.initializeTokens = jest.fn();

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.initializeTokens).not.toHaveBeenCalled();
    });
  });

  describe('customer.subscription.created', () => {
    it('should store subscription data in Firestore', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionCreated.trialing;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_trial_001', { email: 'trial@test.com' });
      tokenService.initializeTokens = jest.fn().mockResolvedValue({ success: true });
      tokenService.purchaseAddonTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_trial_001');
      expect(user.subscription).toBeDefined();
      expect(user.subscription.status).toBe('trialing');
      expect(user.subscription.plan).toBe('pro');
    });

    it('should award 250 bonus tokens when status=trialing and addonBalance=0', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionCreated.trialing;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_trial_001', {
        tokens: { addonBalance: 0 },
      });

      tokenService.initializeTokens = jest.fn().mockResolvedValue({ success: true });
      tokenService.purchaseAddonTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.purchaseAddonTokens).toHaveBeenCalledWith(
        'user_trial_001',
        250,
        expect.objectContaining({ source: 'stripe_trial_bonus' })
      );
    });

    it('should not award bonus if user already has addon tokens', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionCreated.trialing;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_trial_001', {
        tokens: { addonBalance: 250 }, // Already has trial tokens
      });

      tokenService.initializeTokens = jest.fn().mockResolvedValue({ success: true });
      tokenService.purchaseAddonTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      // Should not call purchaseAddonTokens for bonus (only for initializeTokens)
      const bonusCalls = tokenService.purchaseAddonTokens.mock.calls.filter(
        call => call[2]?.source === 'stripe_trial_bonus'
      );
      expect(bonusCalls.length).toBe(0);
    });
  });

  describe('customer.subscription.updated', () => {
    it('should detect scheduled downgrade completion', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionUpdated.scheduledChangeCompleted;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_scheduled_001', {
        stripeCustomerId: 'cus_test_005',
        subscription: {
          plan: 'ultimate',
          scheduledChange: {
            newPlan: 'glide',
            newPriceId: 'price_glide_monthly_test',
          },
        },
      });

      tokenService.initializeTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.initializeTokens).toHaveBeenCalledWith('user_scheduled_001', 'glide', false);

      const user = getTestUser('user_scheduled_001');
      expect(user.subscription.scheduledChange).toBeUndefined();
    });

    it('should map price ID to plan name correctly', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionUpdated.planChange;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_active_001', {
        stripeCustomerId: 'cus_test_002',
        subscription: { plan: 'pro' },
      });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_active_001');
      expect(user.subscription.plan).toBe('ultimate');
    });
  });

  describe('customer.subscription.deleted', () => {
    it('should set status to canceled', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionDeleted.basic;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_canceled_001', {
        stripeCustomerId: 'cus_test_003',
        subscription: { status: 'active', plan: 'glide' },
        tokens: { monthlyBalance: 20, addonBalance: 100 },
      });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_canceled_001');
      expect(user.subscription.status).toBe('canceled');
    });

    it('should clear monthly tokens but preserve addon tokens', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionDeleted.basic;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_canceled_001', {
        stripeCustomerId: 'cus_test_003',
        subscription: { status: 'active' },
        tokens: { monthlyBalance: 20, addonBalance: 100 },
      });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_canceled_001');
      expect(user.tokens.monthlyBalance).toBe(0);
      expect(user.tokens.addonBalance).toBe(100); // Preserved
    });
  });

  describe('invoice.payment_succeeded', () => {
    it('should refill monthly tokens on successful payment', async () => {
      const event = WEBHOOK_FIXTURES.invoicePaymentSucceeded.subscription;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_active_001', {
        stripeCustomerId: 'cus_test_002',
        subscription: { plan: 'pro', status: 'active' },
      });

      tokenService.refillMonthlyTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.refillMonthlyTokens).toHaveBeenCalledWith('user_active_001', 'pro');
    });

    it('should skip non-subscription invoices', async () => {
      const event = WEBHOOK_FIXTURES.invoicePaymentSucceeded.nonSubscription;
      mockReq.rawBody = JSON.stringify(event);

      tokenService.refillMonthlyTokens = jest.fn();

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(tokenService.refillMonthlyTokens).not.toHaveBeenCalled();
    });

    it('should update subscription status to active', async () => {
      const event = WEBHOOK_FIXTURES.invoicePaymentSucceeded.subscription;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_active_001', {
        stripeCustomerId: 'cus_test_002',
        subscription: { plan: 'pro', status: 'past_due' },
      });

      tokenService.refillMonthlyTokens = jest.fn().mockResolvedValue({ success: true });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_active_001');
      expect(user.subscription.status).toBe('active');
    });
  });

  describe('invoice.payment_failed', () => {
    it('should update subscription status to past_due', async () => {
      const event = WEBHOOK_FIXTURES.invoicePaymentFailed.basic;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_pastdue_001', {
        stripeCustomerId: 'cus_test_004',
        subscription: { plan: 'pro', status: 'active' },
      });

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      const user = getTestUser('user_pastdue_001');
      expect(user.subscription.status).toBe('past_due');
    });
  });

  describe('customer.subscription.trial_will_end', () => {
    it('should log trial ending notification', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionTrialWillEnd.basic;
      mockReq.rawBody = JSON.stringify(event);

      createTestUser('user_trial_001', {
        stripeCustomerId: 'cus_test_001',
      });

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Trial ending soon'));

      consoleSpy.mockRestore();
    });
  });

  describe('error handling', () => {
    it('should always return 200 even on processing error', async () => {
      const event = WEBHOOK_FIXTURES.subscriptionCreated.trialing;
      mockReq.rawBody = JSON.stringify(event);

      // Force an error
      tokenService.initializeTokens = jest.fn().mockRejectedValue(new Error('DB error'));

      await stripeWebhookController.handleWebhook(mockReq, mockRes);

      // Should still return 200 to prevent Stripe retries
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });
  });
});
