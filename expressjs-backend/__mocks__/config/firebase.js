/**
 * Manual mock for config/firebase.js
 * This will be automatically used by Jest instead of the real Firebase config
 */

const { createMockDb, createMockAdmin } = require('../../__tests__/mocks/firebaseMock');

// Create mock instances
const mockDb = createMockDb();
const mockAdmin = createMockAdmin();

module.exports = {
  admin: mockAdmin,
  db: mockDb,
  auth: {
    verifyIdToken: jest.fn(),
    getUser: jest.fn(),
  },
};
