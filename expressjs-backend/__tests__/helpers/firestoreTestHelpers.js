/**
 * Firestore Test Helpers
 * Utilities for managing in-memory Firestore state in tests
 */

const { resetMockDatabase, createTestUser: _createTestUser, getTestUser, getCollectionData } = require('../mocks/firebaseMock');

/**
 * Clear all test database data (call in beforeEach)
 */
function clearTestDatabase() {
  resetMockDatabase();
}

/**
 * Create a test user in the mock database
 * @param {string} userId - User ID
 * @param {Object} userData - User data
 */
function createTestUser(userId, userData) {
  _createTestUser(userId, userData);
}

/**
 * Get test user data
 * @param {string} userId - User ID
 * @returns {Object} User data
 */
function getUser(userId) {
  return getTestUser(userId);
}

/**
 * Get all documents from a collection
 * @param {string} collectionName - Collection name
 * @returns {Array} Array of documents
 */
function getAllDocuments(collectionName) {
  return getCollectionData(collectionName);
}

/**
 * Verify subscription exists in Firestore
 * @param {string} userId - User ID
 * @returns {Object|null} Subscription data
 */
function getUserSubscription(userId) {
  const user = getTestUser(userId);
  return user?.subscription || null;
}

/**
 * Verify tokens exist in Firestore
 * @param {string} userId - User ID
 * @returns {Object|null} Token data
 */
function getUserTokens(userId) {
  const user = getTestUser(userId);
  return user?.tokens || null;
}

/**
 * Create mock transaction result
 * @param {Function} callback - Transaction callback
 * @returns {Promise} Transaction result
 */
function mockTransaction(callback) {
  const transaction = {
    get: jest.fn(),
    set: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  return callback(transaction);
}

/**
 * Wait for async operations to complete
 * @returns {Promise}
 */
function waitForAsync() {
  return new Promise(resolve => setImmediate(resolve));
}

module.exports = {
  clearTestDatabase,
  createTestUser,
  getUser,
  getAllDocuments,
  getUserSubscription,
  getUserTokens,
  mockTransaction,
  waitForAsync,
};
