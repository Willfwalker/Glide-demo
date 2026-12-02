# Stripe Integration Test Suite

This directory contains comprehensive tests for the Stripe subscription and token management system.

## Test Infrastructure Created

### 1. Configuration Files
- `jest.config.js` - Jest configuration with coverage thresholds (85%+)
- `setup/jest.setup.js` - Test environment setup with mock environment variables

### 2. Mocks
- `mocks/stripeMock.js` - Complete mock of Stripe SDK with in-memory storage
- `mocks/firebaseMock.js` - Complete mock of Firebase/Firestore with in-memory database
- `mocks/authMock.js` - Auth middleware mock for testing routes
- `__mocks__/firebase-admin.js` - Manual mock for firebase-admin module
- `__mocks__/config/firebase.js` - Manual mock for Firebase config

### 3. Fixtures (Test Data)
- `fixtures/stripeFixtures.js` - Sample Stripe objects (customers, subscriptions, invoices, etc.)
- `fixtures/webhookFixtures.js` - Sample webhook events for all 7 event types
- `fixtures/userFixtures.js` - Sample user data for various states (trialing, active, canceled, etc.)

### 4. Helper Utilities
- `helpers/stripeTestHelpers.js` - Functions to create mock Stripe objects
- `helpers/firestoreTestHelpers.js` - Functions to manage in-memory Firestore state
- `helpers/webhookTestHelpers.js` - Webhook signature generation and simulation

### 5. Test Files Created
- `services/tokenService.test.js` - 50+ comprehensive tests for token management

## Running Tests

### Run all tests
```bash
npm test
```

### Run specific test file
```bash
npm test -- services/tokenService.test.js
```

### Run in watch mode (useful during development)
```bash
npm run test:watch
```

### Run with coverage report
```bash
npm test -- --coverage
```

### Run only integration tests
```bash
npm test -- integration/
```

## Test Coverage

**Target Coverage:** 85%+ for all metrics

**Files Tested:**
- `services/stripeService.js` - Stripe API wrapper functions
- `services/tokenService.js` - Token management with atomic transactions
- `controllers/subscriptionController.js` - API endpoint handlers
- `controllers/stripeWebhookController.js` - Webhook event handlers

## Tests Overview

### tokenService.test.js (~50 tests)

**checkBalance (4 tests)**
- Return full balance for user with tokens
- Return zero balance for new user
- Throw error for non-existent user
- Calculate total correctly (monthly + addon)

**deductTokens (8 tests)**
- Deduct from monthly balance first
- Cross-balance deduction when monthly insufficient
- Deduct from addon when monthly is zero
- Handle exact balance edge case
- Throw error for insufficient tokens
- Throw error for non-existent user
- Update usage stats correctly
- Atomic transaction (rollback on failure)

**refillMonthlyTokens (7 tests)**
- Set correct allocation for each plan (glide: 20, pro: 100, ultimate: 300)
- Reset currentPeriodUsed to 0
- Preserve addon balance
- Throw error for invalid plan
- Update lastRefill timestamp

**purchaseAddonTokens (5 tests)**
- Add tokens to addon balance
- Accumulate from multiple purchases
- Preserve monthly balance
- Throw error for non-existent user
- Handle trial bonus tokens (250)

**initializeTokens (8 tests)**
- Set monthly balance for new subscription
- Preserve existing addon balance
- Reset currentPeriodUsed when isUpgrade=false
- Preserve currentPeriodUsed when isUpgrade=true
- Set different allocation for each plan tier
- Create appropriate transaction type
- Preserve total usage stats

**refundTokens (5 tests)**
- Add tokens back to monthly balance
- Decrease usage stats
- Not allow negative usage stats
- Atomic transaction (rollback on failure)
- Throw error for non-existent user

**getTokenHistory (2 tests)**
- Return transactions ordered by timestamp
- Limit results correctly

**TOKEN_ALLOCATION (1 test)**
- Verify correct allocations (glide: 20, pro: 100, ultimate: 300)

## Next Steps - Additional Test Files to Create

### 1. stripeWebhookController.test.js (~40 tests)
Test all webhook event handlers:
- Signature verification
- checkout.session.completed (subscription + token purchase)
- customer.subscription.created (with trial bonus logic)
- customer.subscription.updated (scheduled change detection)
- customer.subscription.deleted (preserve addon tokens)
- invoice.payment_succeeded (token refill)
- invoice.payment_failed
- customer.subscription.trial_will_end

### 2. stripeService.test.js (~40 tests)
Test all 13 Stripe service functions:
- getOrCreateCustomer (handle mode switch)
- createCheckoutSession (trial, promo codes)
- createTokenCheckoutSession
- cancelSubscription
- cancelSubscriptionImmediately
- updateSubscription
- reactivateSubscription
- getSubscription
- getCustomer
- updateSubscriptionWithSchedule
- cancelScheduledChange
- getSubscriptionWithSchedule

### 3. subscriptionController.test.js (~35 tests)
Test all 7 API endpoints:
- POST /create-checkout-session (validation, price mapping)
- GET /subscription
- POST /create-portal-session
- POST /cancel
- POST /reactivate
- POST /update-plan (upgrade vs downgrade logic)
- POST /cancel-scheduled-change

### 4. Integration Tests (~10 tests)
- subscriptionRoutes.test.js - Full auth flow + API routes
- webhookRoutes.test.js - Webhook signature + event processing

## Debugging Tests

If tests fail, check:

1. **Environment Variables**: Ensure test environment has correct mock values
2. **Mock State**: Call `resetMockDatabase()` in `beforeEach`
3. **Async Operations**: Use `await` for all async functions
4. **Firebase Mocks**: Verify FieldValue and Timestamp mocks are working
5. **Stripe Mocks**: Check that Stripe methods are properly mocked

## Writing Additional Tests

Use the existing `tokenService.test.js` as a template:

1. Import mocks and fixtures at the top
2. Set up mocks in `beforeEach`
3. Clean up in `afterEach`
4. Group related tests in `describe` blocks
5. Use fixtures for test data
6. Use helpers for common operations

Example:
```javascript
describe('stripeService', () => {
  beforeEach(() => {
    resetMockDatabase();
    resetMockData(); // Reset Stripe mock data
  });

  describe('createCheckoutSession', () => {
    it('should create session with 14-day trial', async () => {
      // Test implementation
    });
  });
});
```

## Critical Business Logic to Verify

✅ **Token Allocation**
- New subscription receives correct monthly tokens
- Trial bonus (250 tokens) awarded only once
- Existing free trial tokens preserved on paid subscription

✅ **Token Refill**
- Monthly tokens refilled on invoice.payment_succeeded
- NOT refilled on subscription.updated

✅ **Token Deduction**
- Deducts monthly balance first, then addon
- Atomic (rollback on failure)
- Throws error when insufficient

✅ **Upgrade/Downgrade Logic**
- Upgrade = immediate + proration + full tokens
- Downgrade = scheduled for period end

✅ **Scheduled Change Completion**
- Detected in subscription.updated webhook
- Tokens initialized for new plan
- scheduledChange cleared from Firestore

✅ **Cancellation**
- Monthly tokens cleared
- Addon tokens preserved

✅ **Webhook Security**
- Valid signatures accepted
- Invalid signatures rejected with 400
- Always return 200 to Stripe

## Test Coverage Goals

When all tests are complete, you should have:

- **~165 total tests**
  - tokenService.test.js: ~50 tests ✅
  - stripeWebhookController.test.js: ~40 tests (TODO)
  - stripeService.test.js: ~40 tests (TODO)
  - subscriptionController.test.js: ~35 tests (TODO)

- **85%+ coverage** on:
  - Statements
  - Branches
  - Functions
  - Lines

## Production Readiness Checklist

Before deploying:

- [ ] All tests passing
- [ ] Coverage meets 85% threshold
- [ ] Critical business logic tests verified
- [ ] Webhook signature verification tested
- [ ] Token deduction atomicity tested
- [ ] Scheduled change completion tested
- [ ] Trial bonus logic tested (one-time only)
- [ ] Integration tests passing
- [ ] No real Stripe/Firebase API calls in tests

## Need Help?

If you encounter issues:

1. Check mock files in `__mocks__` and `mocks/` directories
2. Verify environment variables in `setup/jest.setup.js`
3. Use fixtures from `fixtures/` directory for test data
4. Use helpers from `helpers/` directory for common operations
5. Look at `tokenService.test.js` as a reference

The test infrastructure is designed to be:
- **Fast** - No external API calls
- **Isolated** - In-memory mocks for all dependencies
- **Comprehensive** - Cover all edge cases
- **Maintainable** - Clear structure and reusable utilities
