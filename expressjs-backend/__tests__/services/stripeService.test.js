/**
 * Stripe Service Tests
 * Tests for all Stripe API wrapper functions
 */

jest.mock('../../config/firebase');

const stripeService = require('../../services/stripeService');
const { createMockStripe, resetMockData } = require('../mocks/stripeMock');
const { resetMockDatabase, createTestUser, getTestUser } = require('../mocks/firebaseMock');

describe('stripeService', () => {
  let mockStripe;
  let mockDb;

  beforeEach(() => {
    resetMockData();
    resetMockDatabase();
    mockStripe = createMockStripe();
    // Get mock database from firebase mock
    const { createMockDb } = require('../mocks/firebaseMock');
    mockDb = createMockDb();
    // Inject mock instances
    stripeService.setStripeInstance(mockStripe);
    stripeService.setDbInstance(mockDb);
  });

  describe('getOrCreateCustomer', () => {
    it('should create new customer when none exists', async () => {
      createTestUser('user_001', { email: 'test@example.com' });

      const customerId = await stripeService.getOrCreateCustomer('user_001', 'test@example.com');

      expect(customerId).toMatch(/^cus_mock_/);
      expect(mockStripe.customers.create).toHaveBeenCalledWith({
        email: 'test@example.com',
        metadata: { userId: 'user_001' },
      });
    });

    it('should return existing customer ID when found', async () => {
      createTestUser('user_001', {
        email: 'test@example.com',
        stripeCustomerId: 'cus_existing_001',
      });

      mockStripe.customers.retrieve.mockResolvedValueOnce({ id: 'cus_existing_001' });

      const customerId = await stripeService.getOrCreateCustomer('user_001', 'test@example.com');

      expect(customerId).toBe('cus_existing_001');
      expect(mockStripe.customers.retrieve).toHaveBeenCalledWith('cus_existing_001');
    });

    it('should create new customer when ID exists but customer not found (mode switch)', async () => {
      createTestUser('user_001', {
        email: 'test@example.com',
        stripeCustomerId: 'cus_old_001',
      });

      const error = new Error('No such customer');
      error.code = 'resource_missing';
      mockStripe.customers.retrieve.mockRejectedValueOnce(error);

      const customerId = await stripeService.getOrCreateCustomer('user_001', 'test@example.com');

      expect(customerId).toMatch(/^cus_mock_/);
      expect(mockStripe.customers.create).toHaveBeenCalled();
    });
  });

  describe('createCheckoutSession', () => {
    it('should create subscription checkout session with 14-day trial', async () => {
      createTestUser('user_001', {});

      const session = await stripeService.createCheckoutSession(
        'user_001',
        'test@example.com',
        'price_pro_monthly_test',
        'pro'
      );

      expect(session).toBeDefined();
      expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'subscription',
          subscription_data: expect.objectContaining({
            trial_period_days: 14,
          }),
        })
      );
    });

    it('should apply promotion code when provided', async () => {
      createTestUser('user_001', {});

      await stripeService.createCheckoutSession(
        'user_001',
        'test@example.com',
        'price_pro_monthly_test',
        'pro',
        'promo_test_001'
      );

      expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          discounts: [{ promotion_code: 'promo_test_001' }],
        })
      );
    });
  });

  describe('createTokenCheckoutSession', () => {
    it('should create one-time payment session for token purchase', async () => {
      createTestUser('user_001', {});

      const session = await stripeService.createTokenCheckoutSession(
        'user_001',
        'test@example.com',
        'price_token_standard_test',
        100,
        'standard'
      );

      expect(session).toBeDefined();
      expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'payment',
          metadata: expect.objectContaining({
            type: 'token_purchase',
            tokens: '100',
            packName: 'standard',
          }),
        })
      );
    });
  });

  describe('updateSubscription', () => {
    it('should update subscription with immediate proration', async () => {
      // Create subscription first via the mock
      const mockSub = await mockStripe.subscriptions.create({
        customer: 'cus_test_001',
        items: [{ price: 'price_pro_monthly_test' }],
      });

      const subscription = await stripeService.updateSubscription(
        mockSub.id,
        'price_ultimate_monthly_test'
      );

      expect(subscription).toBeDefined();
      expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
        mockSub.id,
        expect.objectContaining({
          proration_behavior: 'always_invoice',
        })
      );
    });
  });

  describe('updateSubscriptionWithSchedule', () => {
    it('should create subscription schedule with two phases', async () => {
      // Create subscription first
      const mockSub = await mockStripe.subscriptions.create({
        customer: 'cus_test_001',
        items: [{ price: 'price_ultimate_monthly_test' }],
      });

      await stripeService.updateSubscriptionWithSchedule(mockSub.id, 'price_glide_monthly_test');

      expect(mockStripe.subscriptionSchedules.create).toHaveBeenCalledWith({
        from_subscription: mockSub.id,
      });
      expect(mockStripe.subscriptionSchedules.update).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          phases: expect.arrayContaining([
            expect.objectContaining({ items: [{ price: 'price_ultimate_monthly_test', quantity: 1 }] }),
            expect.objectContaining({ items: [{ price: 'price_glide_monthly_test', quantity: 1 }] }),
          ]),
        })
      );
    });
  });

  describe('cancelScheduledChange', () => {
    it('should find and release active schedule', async () => {
      // Create subscription and schedule first
      const mockSub = await mockStripe.subscriptions.create({
        customer: 'cus_test_001',
        items: [{ price: 'price_ultimate_monthly_test' }],
      });

      const mockSchedule = await mockStripe.subscriptionSchedules.create({
        from_subscription: mockSub.id,
      });

      await stripeService.cancelScheduledChange(mockSub.id);

      expect(mockStripe.subscriptionSchedules.release).toHaveBeenCalled();
    });

    it('should return null if no schedule exists', async () => {
      const result = await stripeService.cancelScheduledChange('sub_nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('cancelSubscription', () => {
    it('should cancel subscription at period end', async () => {
      // Create subscription first
      const mockSub = await mockStripe.subscriptions.create({
        customer: 'cus_test_001',
        items: [{ price: 'price_pro_monthly_test' }],
      });

      await stripeService.cancelSubscription(mockSub.id);

      expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(mockSub.id, {
        cancel_at_period_end: true,
      });
    });
  });

  describe('reactivateSubscription', () => {
    it('should reverse cancellation', async () => {
      // Create subscription first
      const mockSub = await mockStripe.subscriptions.create({
        customer: 'cus_test_001',
        items: [{ price: 'price_pro_monthly_test' }],
      });

      await stripeService.reactivateSubscription(mockSub.id);

      expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(mockSub.id, {
        cancel_at_period_end: false,
      });
    });
  });

  describe('createPortalSession', () => {
    it('should create customer portal session', async () => {
      const session = await stripeService.createPortalSession('cus_test_001');

      expect(session).toBeDefined();
      expect(mockStripe.billingPortal.sessions.create).toHaveBeenCalledWith({
        customer: 'cus_test_001',
        return_url: expect.stringContaining('/settings'),
      });
    });
  });
});
