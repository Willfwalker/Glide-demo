const { db, admin } = require('../config/firebase');

/**
 * Analytics Tracking Service
 * Single source of truth for tracking AI tool usage to Firestore from backend.
 * Tracks tool usage, success/failure rates, and performance metrics.
 */
const analyticsTrackingService = {
  /**
   * Track AI tool usage to Firestore
   * @param {string} userId - User ID
   * @param {string} toolName - Name of the AI tool (use AI_TOOL_NAMES constants)
   * @param {Object} options - Optional tracking data
   * @param {boolean} options.success - Whether the operation succeeded (default: true)
   * @param {number} options.duration - Operation duration in milliseconds
   * @param {Object} options.metadata - Additional metadata (tokens, model, etc.)
   * @returns {Promise<void>}
   */
  async trackAIToolUsage(userId, toolName, options = {}) {
    try {
      const { success = true, duration = 0, metadata = {} } = options;

      // Validate inputs
      if (!userId || !toolName) {
        console.error('[AnalyticsTracking] Missing required fields:', { userId, toolName });
        return;
      }

      const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const docId = `${userId}_${date}_${toolName}`;

      // Reference to analytics document
      const analyticsRef = db
        .collection('analytics')
        .doc('featureUsage')
        .collection('entries')
        .doc(docId);

      // Get existing document or create new one
      const doc = await analyticsRef.get();
      const timestamp = admin.firestore.FieldValue.serverTimestamp();

      if (doc.exists) {
        // Update existing document
        const existingData = doc.data();
        const newCount = (existingData.count || 0) + 1;
        const newSuccessCount = success
          ? (existingData.successCount || 0) + 1
          : existingData.successCount || 0;
        const newFailureCount = !success
          ? (existingData.failureCount || 0) + 1
          : existingData.failureCount || 0;

        // Calculate average duration
        const existingTotalDuration = (existingData.avgDuration || 0) * (existingData.count || 0);
        const newTotalDuration = existingTotalDuration + duration;
        const newAvgDuration = newCount > 0 ? Math.round(newTotalDuration / newCount) : 0;

        await analyticsRef.update({
          count: newCount,
          successCount: newSuccessCount,
          failureCount: newFailureCount,
          avgDuration: newAvgDuration,
          lastUsed: timestamp,
          updatedAt: timestamp
        });

        console.log(`[AnalyticsTracking] Updated: ${toolName} for user ${userId.substring(0, 8)}... (count: ${newCount})`);
      } else {
        // Create new document
        await analyticsRef.set({
          userId,
          toolName,
          date,
          count: 1,
          successCount: success ? 1 : 0,
          failureCount: success ? 0 : 1,
          avgDuration: duration,
          deviceType: 'server', // Backend tracking
          lastUsed: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
          metadata: {
            ...metadata,
            version: '1.0'
          }
        });

        console.log(`[AnalyticsTracking] Created: ${toolName} for user ${userId.substring(0, 8)}...`);
      }
    } catch (error) {
      // Log error but don't throw - analytics should never break the tool
      console.error('[AnalyticsTracking] Failed to track usage:', error.message);
      console.error('[AnalyticsTracking] Error details:', {
        userId: userId?.substring(0, 8),
        toolName,
        error: error.message
      });
    }
  },

  /**
   * Track multiple tool usages in batch
   * Useful for bulk operations or batch processing
   * @param {Array} usageRecords - Array of {userId, toolName, options}
   * @returns {Promise<void>}
   */
  async trackBatchUsage(usageRecords) {
    try {
      const promises = usageRecords.map(record =>
        this.trackAIToolUsage(record.userId, record.toolName, record.options)
      );
      await Promise.allSettled(promises); // Don't fail if some tracking fails
    } catch (error) {
      console.error('[AnalyticsTracking] Batch tracking failed:', error.message);
    }
  },

  /**
   * Get analytics summary for a user and tool
   * @param {string} userId - User ID
   * @param {string} toolName - Tool name
   * @param {number} days - Number of days to look back (default: 30)
   * @returns {Promise<Object>} Analytics summary
   */
  async getToolAnalytics(userId, toolName, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split('T')[0];

      const snapshot = await db
        .collection('analytics')
        .doc('featureUsage')
        .collection('entries')
        .where('userId', '==', userId)
        .where('toolName', '==', toolName)
        .where('date', '>=', startDateStr)
        .get();

      if (snapshot.empty) {
        return {
          totalUses: 0,
          successCount: 0,
          failureCount: 0,
          avgDuration: 0,
          successRate: 0
        };
      }

      let totalUses = 0;
      let successCount = 0;
      let failureCount = 0;
      let totalDuration = 0;
      let durationCount = 0;

      snapshot.forEach(doc => {
        const data = doc.data();
        totalUses += data.count || 0;
        successCount += data.successCount || 0;
        failureCount += data.failureCount || 0;
        if (data.avgDuration > 0) {
          totalDuration += data.avgDuration * (data.count || 1);
          durationCount += data.count || 1;
        }
      });

      const avgDuration = durationCount > 0 ? Math.round(totalDuration / durationCount) : 0;
      const successRate = totalUses > 0 ? Math.round((successCount / totalUses) * 100) : 0;

      return {
        totalUses,
        successCount,
        failureCount,
        avgDuration,
        successRate,
        daysTracked: days
      };
    } catch (error) {
      console.error('[AnalyticsTracking] Failed to get analytics:', error.message);
      return null;
    }
  }
};

module.exports = analyticsTrackingService;
