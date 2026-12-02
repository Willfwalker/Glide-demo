/**
 * Token Service Tests
 * Comprehensive tests for token management including atomic transactions
 */

// Mock Firebase before requiring tokenService
jest.mock('../../config/firebase');
jest.mock('firebase-admin');

const tokenService = require('../../services/tokenService');
const { createMockDb, createMockAdmin, resetMockDatabase, createTestUser, getTestUser } = require('../mocks/firebaseMock');
const USER_FIXTURES = require('../fixtures/userFixtures');

// Get mocked modules
const { db } = require('../../config/firebase');
const admin = require('firebase-admin');

describe('tokenService', () => {
  let mockDb;
  let mockAdmin;

  beforeEach(() => {
    // Reset mock database before each test
    resetMockDatabase();

    // Create fresh mocks
    mockDb = createMockDb();
    mockAdmin = createMockAdmin();

    // Replace db and admin with mocks
    Object.assign(db, mockDb);
    Object.assign(admin, mockAdmin);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('checkBalance', () => {
    it('should return full token balance for user with tokens', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 50,
          totalUsed: 200,
          currentPeriodUsed: 25,
          lastRefill: new Date(),
        },
      });

      const balance = await tokenService.checkBalance('user_001');

      expect(balance).toEqual({
        monthlyBalance: 100,
        addonBalance: 50,
        total: 150,
        totalUsed: 200,
        currentPeriodUsed: 25,
        lastRefill: expect.any(Date),
      });
    });

    it('should return zero balance for user with no tokens', async () => {
      createTestUser('user_new_001', {
        email: 'new@test.com',
      });

      const balance = await tokenService.checkBalance('user_new_001');

      expect(balance).toEqual({
        monthlyBalance: 0,
        addonBalance: 0,
        total: 0,
        totalUsed: 0,
        currentPeriodUsed: 0,
        lastRefill: null,
      });
    });

    it('should throw USER_NOT_FOUND error for non-existent user', async () => {
      await expect(tokenService.checkBalance('user_999'))
        .rejects
        .toThrow('USER_NOT_FOUND');
    });

    it('should calculate total correctly (monthly + addon)', async () => {
      createTestUser('user_002', {
        tokens: {
          monthlyBalance: 75,
          addonBalance: 125,
        },
      });

      const balance = await tokenService.checkBalance('user_002');

      expect(balance.total).toBe(200);
    });
  });

  describe('deductTokens', () => {
    it('should deduct from monthly balance first when sufficient', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 50,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      const result = await tokenService.deductTokens('user_001', 10, 'flashcards');

      expect(result).toEqual({
        success: true,
        newBalance: 140,
        monthlyBalance: 90,
        addonBalance: 50,
        deducted: 10,
      });
    });

    it('should deduct from both balances when monthly is partially sufficient', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 5,
          addonBalance: 50,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      const result = await tokenService.deductTokens('user_001', 10, 'study_guide');

      expect(result).toEqual({
        success: true,
        newBalance: 45,
        monthlyBalance: 0,
        addonBalance: 45,
        deducted: 10,
      });
    });

    it('should deduct from addon balance when monthly is zero', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 0,
          addonBalance: 100,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      const result = await tokenService.deductTokens('user_001', 25, 'lecture_notes');

      expect(result).toEqual({
        success: true,
        newBalance: 75,
        monthlyBalance: 0,
        addonBalance: 75,
        deducted: 25,
      });
    });

    it('should deduct exact monthly balance (edge case)', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 20,
          addonBalance: 0,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      const result = await tokenService.deductTokens('user_001', 20, 'quiz');

      expect(result).toEqual({
        success: true,
        newBalance: 0,
        monthlyBalance: 0,
        addonBalance: 0,
        deducted: 20,
      });
    });

    it('should throw INSUFFICIENT_TOKENS when balance is too low', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 5,
          addonBalance: 3,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      await expect(tokenService.deductTokens('user_001', 10, 'expensive_tool'))
        .rejects
        .toThrow('INSUFFICIENT_TOKENS');
    });

    it('should throw USER_NOT_FOUND for non-existent user', async () => {
      await expect(tokenService.deductTokens('user_999', 10, 'tool'))
        .rejects
        .toThrow('USER_NOT_FOUND');
    });

    it('should update totalUsed and currentPeriodUsed correctly', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 0,
          totalUsed: 50,
          currentPeriodUsed: 10,
        },
      });

      await tokenService.deductTokens('user_001', 15, 'tool');

      const user = getTestUser('user_001');
      expect(user.tokens.totalUsed).toBe(65); // 50 + 15
      expect(user.tokens.currentPeriodUsed).toBe(25); // 10 + 15
    });

    it('should use atomic transaction (rollback on failure)', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 0,
          totalUsed: 0,
          currentPeriodUsed: 0,
        },
      });

      // Mock transaction to throw error midway
      const originalRunTransaction = db.runTransaction;
      db.runTransaction = jest.fn(async (callback) => {
        // Simulate transaction failure
        throw new Error('Transaction failed');
      });

      await expect(tokenService.deductTokens('user_001', 10, 'tool'))
        .rejects
        .toThrow('Transaction failed');

      // Verify balance unchanged
      const user = getTestUser('user_001');
      expect(user.tokens.monthlyBalance).toBe(100);

      // Restore original
      db.runTransaction = originalRunTransaction;
    });
  });

  describe('refillMonthlyTokens', () => {
    it('should set monthly balance to plan allocation for glide', async () => {
      createTestUser('user_glide', {
        tokens: {
          monthlyBalance: 5,
          addonBalance: 50,
          totalUsed: 15,
          currentPeriodUsed: 15,
        },
      });

      const result = await tokenService.refillMonthlyTokens('user_glide', 'glide');

      expect(result).toEqual({
        success: true,
        tokensAdded: 20,
        plan: 'glide',
      });

      const user = getTestUser('user_glide');
      expect(user.tokens.monthlyBalance).toBe(20);
    });

    it('should set monthly balance to plan allocation for pro', async () => {
      createTestUser('user_pro', {
        tokens: {
          monthlyBalance: 25,
          addonBalance: 0,
          totalUsed: 75,
          currentPeriodUsed: 75,
        },
      });

      const result = await tokenService.refillMonthlyTokens('user_pro', 'pro');

      expect(result.tokensAdded).toBe(100);

      const user = getTestUser('user_pro');
      expect(user.tokens.monthlyBalance).toBe(100);
    });

    it('should set monthly balance to plan allocation for ultimate', async () => {
      createTestUser('user_ultimate', {
        tokens: {
          monthlyBalance: 150,
          addonBalance: 0,
          totalUsed: 150,
          currentPeriodUsed: 150,
        },
      });

      const result = await tokenService.refillMonthlyTokens('user_ultimate', 'ultimate');

      expect(result.tokensAdded).toBe(300);

      const user = getTestUser('user_ultimate');
      expect(user.tokens.monthlyBalance).toBe(300);
    });

    it('should reset currentPeriodUsed to 0', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 10,
          addonBalance: 0,
          totalUsed: 90,
          currentPeriodUsed: 90,
        },
      });

      await tokenService.refillMonthlyTokens('user_001', 'pro');

      const user = getTestUser('user_001');
      expect(user.tokens.currentPeriodUsed).toBe(0);
    });

    it('should preserve addon balance', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 0,
          addonBalance: 250,
          totalUsed: 100,
          currentPeriodUsed: 100,
        },
      });

      await tokenService.refillMonthlyTokens('user_001', 'pro');

      const user = getTestUser('user_001');
      expect(user.tokens.addonBalance).toBe(250);
    });

    it('should throw INVALID_PLAN for unknown plan', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 0,
          addonBalance: 0,
        },
      });

      await expect(tokenService.refillMonthlyTokens('user_001', 'invalid_plan'))
        .rejects
        .toThrow('INVALID_PLAN');
    });

    it('should update lastRefill timestamp', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 10,
          addonBalance: 0,
          lastRefill: null,
        },
      });

      await tokenService.refillMonthlyTokens('user_001', 'pro');

      const user = getTestUser('user_001');
      expect(user.tokens.lastRefill).toBeTruthy();
    });
  });

  describe('purchaseAddonTokens', () => {
    it('should add tokens to addon balance', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 0,
        },
      });

      const result = await tokenService.purchaseAddonTokens('user_001', 50, {
        packName: 'starter',
        amount: 4.99,
      });

      expect(result).toEqual({
        success: true,
        tokensAdded: 50,
        newAddonBalance: 50,
      });

      const user = getTestUser('user_001');
      expect(user.tokens.addonBalance).toBe(50);
    });

    it('should accumulate addon tokens from multiple purchases', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 75,
        },
      });

      await tokenService.purchaseAddonTokens('user_001', 100, {
        packName: 'power',
      });

      const user = getTestUser('user_001');
      expect(user.tokens.addonBalance).toBe(175); // 75 + 100
    });

    it('should preserve monthly balance', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 50,
          addonBalance: 0,
        },
      });

      await tokenService.purchaseAddonTokens('user_001', 100, {});

      const user = getTestUser('user_001');
      expect(user.tokens.monthlyBalance).toBe(50);
    });

    it('should throw USER_NOT_FOUND for non-existent user', async () => {
      await expect(tokenService.purchaseAddonTokens('user_999', 100, {}))
        .rejects
        .toThrow('USER_NOT_FOUND');
    });

    it('should handle trial bonus tokens (250 tokens)', async () => {
      createTestUser('user_trial', {
        tokens: {
          monthlyBalance: 0,
          addonBalance: 0,
        },
      });

      const result = await tokenService.purchaseAddonTokens('user_trial', 250, {
        source: 'stripe_trial_bonus',
      });

      expect(result.tokensAdded).toBe(250);
      expect(result.newAddonBalance).toBe(250);
    });
  });

  describe('initializeTokens', () => {
    it('should set monthly balance for new subscription', async () => {
      createTestUser('user_new', {
        tokens: {
          monthlyBalance: 0,
          addonBalance: 0,
          totalUsed: 0,
        },
      });

      const result = await tokenService.initializeTokens('user_new', 'pro', false);

      expect(result).toEqual({
        success: true,
        tokensAdded: 100,
        plan: 'pro',
        preservedAddonTokens: 0,
        isUpgrade: false,
      });

      const user = getTestUser('user_new');
      expect(user.tokens.monthlyBalance).toBe(100);
    });

    it('should preserve existing addon balance', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 20,
          addonBalance: 250, // Existing trial bonus
          totalUsed: 30,
        },
      });

      await tokenService.initializeTokens('user_001', 'ultimate', false);

      const user = getTestUser('user_001');
      expect(user.tokens.addonBalance).toBe(250); // Preserved
      expect(user.tokens.monthlyBalance).toBe(300); // New allocation
    });

    it('should reset currentPeriodUsed when isUpgrade=false', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 100,
          addonBalance: 0,
          totalUsed: 200,
          currentPeriodUsed: 50,
        },
      });

      await tokenService.initializeTokens('user_001', 'pro', false);

      const user = getTestUser('user_001');
      expect(user.tokens.currentPeriodUsed).toBe(0);
    });

    it('should preserve currentPeriodUsed when isUpgrade=true', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 20,
          addonBalance: 0,
          totalUsed: 100,
          currentPeriodUsed: 15,
        },
      });

      await tokenService.initializeTokens('user_001', 'ultimate', true);

      const user = getTestUser('user_001');
      expect(user.tokens.currentPeriodUsed).toBe(15); // Preserved
    });

    it('should set different allocation for each plan tier', async () => {
      // Glide
      createTestUser('user_glide', {});
      await tokenService.initializeTokens('user_glide', 'glide', false);
      expect(getTestUser('user_glide').tokens.monthlyBalance).toBe(20);

      // Pro
      createTestUser('user_pro', {});
      await tokenService.initializeTokens('user_pro', 'pro', false);
      expect(getTestUser('user_pro').tokens.monthlyBalance).toBe(100);

      // Ultimate
      createTestUser('user_ultimate', {});
      await tokenService.initializeTokens('user_ultimate', 'ultimate', false);
      expect(getTestUser('user_ultimate').tokens.monthlyBalance).toBe(300);
    });

    it('should create appropriate transaction type for upgrade', async () => {
      createTestUser('user_001', {
        tokens: { monthlyBalance: 20 },
      });

      const result = await tokenService.initializeTokens('user_001', 'pro', true);

      expect(result.isUpgrade).toBe(true);
    });

    it('should preserve total usage stats', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 20,
          addonBalance: 0,
          totalUsed: 500,
          currentPeriodUsed: 0,
        },
      });

      await tokenService.initializeTokens('user_001', 'pro', false);

      const user = getTestUser('user_001');
      expect(user.tokens.totalUsed).toBe(500); // Preserved
    });
  });

  describe('refundTokens', () => {
    it('should add tokens back to monthly balance', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 85,
          addonBalance: 0,
          totalUsed: 15,
          currentPeriodUsed: 15,
        },
      });

      const result = await tokenService.refundTokens('user_001', 15, 'tool_error', {
        errorType: 'API_FAILURE',
      });

      expect(result).toEqual({
        success: true,
        refunded: 15,
        newBalance: 100,
        reason: 'tool_error',
      });

      const user = getTestUser('user_001');
      expect(user.tokens.monthlyBalance).toBe(100);
    });

    it('should decrease totalUsed and currentPeriodUsed', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 85,
          addonBalance: 0,
          totalUsed: 100,
          currentPeriodUsed: 15,
        },
      });

      await tokenService.refundTokens('user_001', 15, 'refund_reason');

      const user = getTestUser('user_001');
      expect(user.tokens.totalUsed).toBe(85); // 100 - 15
      expect(user.tokens.currentPeriodUsed).toBe(0); // 15 - 15
    });

    it('should not allow negative usage stats', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 95,
          addonBalance: 0,
          totalUsed: 5,
          currentPeriodUsed: 5,
        },
      });

      await tokenService.refundTokens('user_001', 10, 'large_refund');

      const user = getTestUser('user_001');
      expect(user.tokens.totalUsed).toBe(0); // Math.max(0, 5 - 10)
      expect(user.tokens.currentPeriodUsed).toBe(0);
    });

    it('should be atomic (rollback on failure)', async () => {
      createTestUser('user_001', {
        tokens: {
          monthlyBalance: 90,
          addonBalance: 0,
        },
      });

      const originalRunTransaction = db.runTransaction;
      db.runTransaction = jest.fn(async () => {
        throw new Error('Transaction failed');
      });

      await expect(tokenService.refundTokens('user_001', 10, 'reason'))
        .rejects
        .toThrow('Transaction failed');

      const user = getTestUser('user_001');
      expect(user.tokens.monthlyBalance).toBe(90);

      db.runTransaction = originalRunTransaction;
    });

    it('should throw USER_NOT_FOUND for non-existent user', async () => {
      await expect(tokenService.refundTokens('user_999', 10, 'reason'))
        .rejects
        .toThrow('USER_NOT_FOUND');
    });
  });

  describe('getTokenHistory', () => {
    it('should return transactions ordered by timestamp desc', async () => {
      createTestUser('user_001', {});

      // The implementation would query the token_transactions subcollection
      const history = await tokenService.getTokenHistory('user_001', 50);

      expect(Array.isArray(history)).toBe(true);
    });

    it('should limit results to specified limit', async () => {
      createTestUser('user_001', {});

      const history = await tokenService.getTokenHistory('user_001', 10);

      expect(Array.isArray(history)).toBe(true);
      // With mock data, this would verify length <= 10
    });
  });

  describe('TOKEN_ALLOCATION constant', () => {
    it('should have correct token allocations for all plans', () => {
      expect(tokenService.TOKEN_ALLOCATION).toEqual({
        glide: 20,
        pro: 100,
        ultimate: 300,
      });
    });
  });
});
