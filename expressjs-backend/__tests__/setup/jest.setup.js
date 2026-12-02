/**
 * Jest Global Setup
 * Configure test environment and mock environment variables
 */

// Set test environment
process.env.NODE_ENV = 'test';

// Stripe configuration (mock keys)
process.env.STRIPE_SECRET_KEY = 'sk_test_mock_key_for_testing';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_mock_webhook_secret';

// Stripe Price IDs (mock values for testing)
process.env.STRIPE_PRICE_GLIDE_MONTHLY = 'price_glide_monthly_test';
process.env.STRIPE_PRICE_GLIDE_ANNUAL = 'price_glide_annual_test';
process.env.STRIPE_PRICE_PRO_MONTHLY = 'price_pro_monthly_test';
process.env.STRIPE_PRICE_PRO_ANNUAL = 'price_pro_annual_test';
process.env.STRIPE_PRICE_ULTIMATE_MONTHLY = 'price_ultimate_monthly_test';
process.env.STRIPE_PRICE_ULTIMATE_ANNUAL = 'price_ultimate_annual_test';

// Token pack price IDs
process.env.STRIPE_PRICE_TOKEN_STARTER = 'price_token_starter_test';
process.env.STRIPE_PRICE_TOKEN_STANDARD = 'price_token_standard_test';
process.env.STRIPE_PRICE_TOKEN_POWER = 'price_token_power_test';
process.env.STRIPE_PRICE_TOKEN_MEGA = 'price_token_mega_test';

// Frontend URL
process.env.FRONTEND_URL = 'http://localhost:3000';

// Firebase configuration
process.env.FIREBASE_PROJECT_ID = 'test-project-id';

// Suppress console logs during tests (optional - comment out if debugging)
// global.console = {
//   ...console,
//   log: jest.fn(),
//   error: jest.fn(),
//   warn: jest.fn(),
//   info: jest.fn(),
//   debug: jest.fn(),
// };
