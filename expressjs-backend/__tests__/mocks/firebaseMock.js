/**
 * Firebase Admin SDK Mock
 * Provides mock implementations of Firestore operations
 */

// In-memory database for test data
const mockDatabase = {
  collections: new Map(),
};

// Reset database (call between tests)
const resetMockDatabase = () => {
  mockDatabase.collections.clear();
};

// Get or create collection
const getCollection = (name) => {
  if (!mockDatabase.collections.has(name)) {
    mockDatabase.collections.set(name, new Map());
  }
  return mockDatabase.collections.get(name);
};

// Create mock document reference
const createMockDocRef = (collectionName, docId) => {
  return {
    get: jest.fn(async () => {
      const collection = getCollection(collectionName);
      const data = collection.get(docId);

      return {
        exists: !!data,
        id: docId,
        data: () => data,
      };
    }),

    set: jest.fn(async (data, options) => {
      const collection = getCollection(collectionName);
      if (options?.merge) {
        const existing = collection.get(docId) || {};
        collection.set(docId, { ...existing, ...data });
      } else {
        collection.set(docId, data);
      }
    }),

    update: jest.fn(async (data) => {
      const collection = getCollection(collectionName);
      const existing = collection.get(docId);

      if (!existing) {
        throw new Error(`No document to update: ${docId}`);
      }

      // Helper function to recursively clean __delete__ markers from objects
      const cleanDeleteMarkers = (obj) => {
        if (!obj || typeof obj !== 'object') return obj;
        if (obj.__delete__) return undefined;

        const cleaned = Array.isArray(obj) ? [...obj] : { ...obj };
        for (const key in cleaned) {
          const value = cleaned[key];
          if (value && typeof value === 'object' && value.__delete__) {
            delete cleaned[key];
          } else if (value && typeof value === 'object') {
            const cleanedValue = cleanDeleteMarkers(value);
            if (cleanedValue === undefined) {
              delete cleaned[key];
            } else {
              cleaned[key] = cleanedValue;
            }
          }
        }
        return cleaned;
      };

      // Handle nested field updates (e.g., 'tokens.monthlyBalance')
      const updated = { ...existing };
      for (const [key, value] of Object.entries(data)) {
        if (key.includes('.')) {
          const parts = key.split('.');
          let current = updated;
          for (let i = 0; i < parts.length - 1; i++) {
            if (!current[parts[i]]) {
              current[parts[i]] = {};
            }
            current = current[parts[i]];
          }
          if (value && typeof value === 'object' && value.__delete__) {
            delete current[parts[parts.length - 1]];
          } else {
            current[parts[parts.length - 1]] = value;
          }
        } else {
          if (value && typeof value === 'object' && value.__delete__) {
            delete updated[key];
          } else {
            // Clean any __delete__ markers from nested objects
            updated[key] = cleanDeleteMarkers(value);
          }
        }
      }

      collection.set(docId, updated);
    }),

    delete: jest.fn(async () => {
      const collection = getCollection(collectionName);
      collection.delete(docId);
    }),

    collection: jest.fn((subCollectionName) => {
      const subCollectionPath = `${collectionName}/${docId}/${subCollectionName}`;
      return createMockCollectionRef(subCollectionPath);
    }),
  };
};

// Create mock collection reference
const createMockCollectionRef = (collectionName) => {
  return {
    doc: jest.fn((docId) => {
      if (!docId) {
        // Generate a random ID for new documents
        docId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      }
      return createMockDocRef(collectionName, docId);
    }),

    add: jest.fn(async (data) => {
      const docId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const collection = getCollection(collectionName);
      collection.set(docId, data);
      return createMockDocRef(collectionName, docId);
    }),

    where: jest.fn((field, operator, value) => {
      return {
        limit: jest.fn((limitCount) => {
          return {
            get: jest.fn(async () => {
              const collection = getCollection(collectionName);
              const docs = [];

              for (const [docId, docData] of collection.entries()) {
                let match = false;

                // Handle nested fields
                const fieldValue = field.split('.').reduce((obj, key) => obj?.[key], docData);

                switch (operator) {
                  case '==':
                    match = fieldValue === value;
                    break;
                  case '!=':
                    match = fieldValue !== value;
                    break;
                  case '>':
                    match = fieldValue > value;
                    break;
                  case '>=':
                    match = fieldValue >= value;
                    break;
                  case '<':
                    match = fieldValue < value;
                    break;
                  case '<=':
                    match = fieldValue <= value;
                    break;
                  default:
                    match = false;
                }

                if (match) {
                  docs.push({
                    id: docId,
                    data: () => docData,
                    exists: true,
                  });
                }

                if (docs.length >= limitCount) break;
              }

              return {
                empty: docs.length === 0,
                docs: docs,
                forEach: (callback) => docs.forEach(callback),
              };
            }),
          };
        }),

        get: jest.fn(async () => {
          const collection = getCollection(collectionName);
          const docs = [];

          for (const [docId, docData] of collection.entries()) {
            const fieldValue = field.split('.').reduce((obj, key) => obj?.[key], docData);
            let match = false;

            switch (operator) {
              case '==':
                match = fieldValue === value;
                break;
              case '!=':
                match = fieldValue !== value;
                break;
              default:
                match = false;
            }

            if (match) {
              docs.push({
                id: docId,
                data: () => docData,
                exists: true,
              });
            }
          }

          return {
            empty: docs.length === 0,
            docs: docs,
            forEach: (callback) => docs.forEach(callback),
          };
        }),
      };
    }),

    orderBy: jest.fn((field, direction = 'asc') => {
      return {
        limit: jest.fn((limitCount) => {
          return {
            get: jest.fn(async () => {
              const collection = getCollection(collectionName);
              const docs = [];

              for (const [docId, docData] of collection.entries()) {
                docs.push({
                  id: docId,
                  data: () => docData,
                  exists: true,
                });
              }

              // Sort by field
              docs.sort((a, b) => {
                const aVal = field.split('.').reduce((obj, key) => obj?.[key], a.data());
                const bVal = field.split('.').reduce((obj, key) => obj?.[key], b.data());

                if (aVal < bVal) return direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return direction === 'asc' ? 1 : -1;
                return 0;
              });

              return {
                empty: docs.length === 0,
                docs: docs.slice(0, limitCount),
                forEach: (callback) => docs.slice(0, limitCount).forEach(callback),
              };
            }),
          };
        }),
      };
    }),

    get: jest.fn(async () => {
      const collection = getCollection(collectionName);
      const docs = [];

      for (const [docId, docData] of collection.entries()) {
        docs.push({
          id: docId,
          data: () => docData,
          exists: true,
        });
      }

      return {
        empty: docs.length === 0,
        docs: docs,
        forEach: (callback) => docs.forEach(callback),
      };
    }),
  };
};

// Create mock Firestore db
const createMockDb = () => {
  return {
    collection: jest.fn((collectionName) => {
      return createMockCollectionRef(collectionName);
    }),

    runTransaction: jest.fn(async (updateFunction) => {
      const transaction = {
        get: jest.fn(async (docRef) => {
          return await docRef.get();
        }),

        set: jest.fn((docRef, data, options) => {
          return docRef.set(data, options);
        }),

        update: jest.fn((docRef, data) => {
          return docRef.update(data);
        }),

        delete: jest.fn((docRef) => {
          return docRef.delete();
        }),
      };

      return await updateFunction(transaction);
    }),
  };
};

// Create mock admin
const createMockAdmin = () => {
  return {
    firestore: {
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
    },
  };
};

// Helper to create test user
const createTestUser = (userId, data) => {
  const collection = getCollection('users');
  collection.set(userId, data);
};

// Helper to get test user
const getTestUser = (userId) => {
  const collection = getCollection('users');
  return collection.get(userId);
};

// Helper to get all data from collection
const getCollectionData = (collectionName) => {
  const collection = getCollection(collectionName);
  return Array.from(collection.entries()).map(([id, data]) => ({ id, ...data }));
};

module.exports = {
  createMockDb,
  createMockAdmin,
  resetMockDatabase,
  createTestUser,
  getTestUser,
  getCollectionData,
  mockDatabase,
};
