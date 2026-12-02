/**
 * Manual mock for firebase-admin module
 */

const { createMockDb } = require('../__tests__/mocks/firebaseMock');

const mockFirestore = Object.assign(
  jest.fn(() => createMockDb()),
  {
    FieldValue: {
      serverTimestamp: () => ({ __serverTimestamp__: true, value: new Date() }),
      delete: () => ({ __delete__: true }),
      increment: (n) => ({ __increment__: n }),
    },
    Timestamp: {
      fromDate: (date) => ({
        toDate: () => date,
        seconds: Math.floor(date.getTime() / 1000),
        nanoseconds: (date.getTime() % 1000) * 1000000,
      }),
      now: () => ({
        toDate: () => new Date(),
        seconds: Math.floor(Date.now() / 1000),
        nanoseconds: 0,
      }),
    },
  }
);

module.exports = {
  apps: [],
  app: jest.fn(),
  initializeApp: jest.fn(() => ({ name: '[DEFAULT]' })),
  credential: {
    cert: jest.fn(),
  },
  firestore: mockFirestore,
  auth: jest.fn(() => ({
    verifyIdToken: jest.fn(),
    getUser: jest.fn(),
  })),
};
