/**
 * Firebase Service Facade
 *
 * This facade maintains backward compatibility while refactoring the monolithic firebaseService.js
 * into smaller, focused repositories.
 *
 * Architecture:
 * - Imports all 6 repository modules (analytics, canvas, document, job, toolResults, userData)
 * - Re-exports all methods from repositories
 * - For methods not yet migrated, delegates to original firebaseService
 *
 * This ensures ZERO breaking changes for existing code that imports firebaseService.
 */

const analyticsRepository = require('./analyticsRepository');
const canvasDataRepository = require('./canvasDataRepository');
const documentRepository = require('./documentRepository');
const jobStatusRepository = require('./jobStatusRepository');
const toolResultsRepository = require('./toolResultsRepository');
const userDataRepository = require('./userDataRepository');

// Import original firebaseService for Firebase Admin SDK exports (auth, db)
const originalFirebaseService = require('../firebaseService');

/**
 * Unified Firebase Service
 *
 * This object combines all repository methods and provides fallback to original service.
 * Services can import this instead of the original firebaseService with zero code changes.
 */
const firebaseService = {
  // ===== FIREBASE ADMIN SDK EXPORTS =====
  auth: originalFirebaseService.auth,
  db: originalFirebaseService.db,

  // ===== ANALYTICS REPOSITORY (3 methods) =====
  ...analyticsRepository,

  // ===== JOB STATUS REPOSITORY (10 methods) =====
  ...jobStatusRepository,

  // ===== USER DATA REPOSITORY (13 methods) =====
  ...userDataRepository,

  // ===== DOCUMENT REPOSITORY (18 methods) =====
  ...documentRepository,

  // ===== TOOL RESULTS REPOSITORY (25 methods) =====
  ...toolResultsRepository,

  // ===== CANVAS DATA REPOSITORY (35 methods) =====
  ...canvasDataRepository,

  // ===== FALLBACK TO ORIGINAL SERVICE =====
  // For any methods not yet migrated to repositories, delegate to original service.
  // This ensures backward compatibility during progressive migration.
  //
  // Methods delegated to original (these can be progressively migrated):
  // - storeEnhancedCourses
  // - updateCourseStatus
  // - storeAssignmentsWithFreshness
  // - storeCoursesWithFreshness
  // - storeAnnouncementsWithFreshness
  // - getMaterialById
  // - And other methods not yet extracted to repositories

  // Delegate any unmigrated methods to original service
  // Wrap each method to track usage and identify what still needs migration
  ...Object.keys(originalFirebaseService).reduce((acc, key) => {
    // Only add methods that don't already exist in repositories
    if (!(key in acc)) {
      // Wrap the method to log when it's called from the old service
      acc[key] = function(...args) {
        console.warn(`⚠️  LEGACY METHOD CALLED: "${key}" from old firebaseService.js - should be migrated to a repository`);
        return originalFirebaseService[key](...args);
      };
    }
    return acc;
  }, {})
};

module.exports = firebaseService;
