/**
 * Auth Middleware Mock
 * Provides mock authentication for testing routes
 */

// Create mock auth middleware
const createMockAuthMiddleware = (mockUser = null) => {
  return jest.fn((req, res, next) => {
    if (mockUser) {
      req.user = mockUser;
      next();
    } else {
      // Simulate authentication failure
      res.status(401).json({ error: 'Unauthorized' });
    }
  });
};

// Test users
const TEST_USERS = {
  newUser: {
    uid: 'user_new_001',
    email: 'new@test.com',
    emailVerified: true,
  },

  trialingUser: {
    uid: 'user_trial_001',
    email: 'trial@test.com',
    emailVerified: true,
  },

  activeUser: {
    uid: 'user_active_001',
    email: 'active@test.com',
    emailVerified: true,
  },

  proUser: {
    uid: 'user_pro_001',
    email: 'pro@test.com',
    emailVerified: true,
  },

  ultimateUser: {
    uid: 'user_ultimate_001',
    email: 'ultimate@test.com',
    emailVerified: true,
  },

  canceledUser: {
    uid: 'user_canceled_001',
    email: 'canceled@test.com',
    emailVerified: true,
  },

  scheduledDowngradeUser: {
    uid: 'user_scheduled_001',
    email: 'scheduled@test.com',
    emailVerified: true,
  },
};

// Helper to create Express request mock with authenticated user
const createAuthenticatedRequest = (user, body = {}, params = {}, query = {}) => {
  return {
    user: user,
    body: body,
    params: params,
    query: query,
    headers: {
      authorization: 'Bearer mock_token',
    },
  };
};

// Helper to create Express response mock
const createMockResponse = () => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
  };
  return res;
};

// Helper to create Express next function mock
const createMockNext = () => {
  return jest.fn();
};

module.exports = {
  createMockAuthMiddleware,
  TEST_USERS,
  createAuthenticatedRequest,
  createMockResponse,
  createMockNext,
};
