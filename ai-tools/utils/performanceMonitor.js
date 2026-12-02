/**
 * Performance monitoring utility for tracking database operations
 * Helps identify N+1 query patterns and measure batch operation improvements
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
    this.isEnabled = process.env.NODE_ENV === 'development' || process.env.ENABLE_PERF_MONITORING === 'true';
  }

  /**
   * Start tracking a database operation
   * @param {string} operationName - Name of the operation
   * @param {Object} context - Additional context (userId, documentCount, etc.)
   * @returns {string} operationId for tracking
   */
  startOperation(operationName, context = {}) {
    if (!this.isEnabled) return null;

    const operationId = `${operationName}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    this.metrics.set(operationId, {
      name: operationName,
      context,
      startTime: Date.now(),
      dbCalls: 0,
      errors: [],
      completed: false
    });

    console.log(`[PERF] Started operation: ${operationName}`, context);
    return operationId;
  }

  /**
   * Record a database call for an operation
   * @param {string} operationId - Operation ID from startOperation
   * @param {string} callType - Type of database call (get, getAll, query, etc.)
   * @param {Object} details - Call details (collection, docCount, etc.)
   */
  recordDbCall(operationId, callType, details = {}) {
    if (!this.isEnabled || !operationId) return;

    const metric = this.metrics.get(operationId);
    if (!metric) return;

    metric.dbCalls++;
    
    if (!metric.dbCallDetails) {
      metric.dbCallDetails = [];
    }
    
    metric.dbCallDetails.push({
      type: callType,
      timestamp: Date.now(),
      details
    });

    console.log(`[PERF] DB Call #${metric.dbCalls} for ${metric.name}: ${callType}`, details);
  }

  /**
   * Record an error for an operation
   * @param {string} operationId - Operation ID
   * @param {Error} error - Error that occurred
   */
  recordError(operationId, error) {
    if (!this.isEnabled || !operationId) return;

    const metric = this.metrics.get(operationId);
    if (!metric) return;

    metric.errors.push({
      message: error.message,
      stack: error.stack,
      timestamp: Date.now()
    });

    console.error(`[PERF] Error in ${metric.name}:`, error.message);
  }

  /**
   * Complete an operation and calculate metrics
   * @param {string} operationId - Operation ID
   * @param {Object} result - Operation result (optional)
   * @returns {Object} Performance metrics
   */
  completeOperation(operationId, result = {}) {
    if (!this.isEnabled || !operationId) return null;

    const metric = this.metrics.get(operationId);
    if (!metric) return null;

    const endTime = Date.now();
    const duration = endTime - metric.startTime;

    metric.endTime = endTime;
    metric.duration = duration;
    metric.result = result;
    metric.completed = true;

    const summary = {
      operationName: metric.name,
      duration: `${duration}ms`,
      dbCalls: metric.dbCalls,
      context: metric.context,
      errors: metric.errors.length,
      efficiency: this.calculateEfficiency(metric)
    };

    console.log(`[PERF] Completed operation: ${metric.name}`, summary);

    // Clean up old metrics (keep last 100)
    if (this.metrics.size > 100) {
      const oldestKey = this.metrics.keys().next().value;
      this.metrics.delete(oldestKey);
    }

    return summary;
  }

  /**
   * Calculate operation efficiency
   * @param {Object} metric - Operation metric
   * @returns {Object} Efficiency analysis
   */
  calculateEfficiency(metric) {
    const { context, dbCalls } = metric;
    const documentCount = context.documentCount || context.documentIds?.length || 1;

    // Ideal scenario: 1 batch call for multiple documents
    const idealCalls = 1;
    const actualCalls = dbCalls;

    // Calculate efficiency score (higher is better)
    const efficiency = Math.max(0, Math.min(100, ((idealCalls / actualCalls) * 100)));

    // Determine if this looks like an N+1 pattern
    const isN1Pattern = actualCalls >= documentCount && documentCount > 1;

    return {
      score: Math.round(efficiency),
      idealCalls,
      actualCalls,
      documentCount,
      isN1Pattern,
      improvement: isN1Pattern ? `Could reduce ${actualCalls - idealCalls} database calls` : 'Efficient'
    };
  }

  /**
   * Get performance summary for all operations
   * @returns {Object} Performance summary
   */
  getSummary() {
    if (!this.isEnabled) return { enabled: false };

    const completedOperations = Array.from(this.metrics.values()).filter(m => m.completed);
    
    if (completedOperations.length === 0) {
      return { enabled: true, operations: 0 };
    }

    const totalOperations = completedOperations.length;
    const totalDbCalls = completedOperations.reduce((sum, op) => sum + op.dbCalls, 0);
    const totalDuration = completedOperations.reduce((sum, op) => sum + op.duration, 0);
    const n1Patterns = completedOperations.filter(op => this.calculateEfficiency(op).isN1Pattern).length;

    const avgDbCallsPerOp = totalDbCalls / totalOperations;
    const avgDuration = totalDuration / totalOperations;

    return {
      enabled: true,
      totalOperations,
      totalDbCalls,
      avgDbCallsPerOp: Math.round(avgDbCallsPerOp * 100) / 100,
      avgDuration: `${Math.round(avgDuration)}ms`,
      n1PatternsDetected: n1Patterns,
      efficiency: n1Patterns === 0 ? 'Good' : `${n1Patterns} potential N+1 patterns detected`
    };
  }

  /**
   * Get detailed metrics for a specific operation type
   * @param {string} operationName - Name of operation to analyze
   * @returns {Array} Detailed metrics
   */
  getOperationMetrics(operationName) {
    if (!this.isEnabled) return [];

    return Array.from(this.metrics.values())
      .filter(m => m.name === operationName && m.completed)
      .map(m => ({
        duration: m.duration,
        dbCalls: m.dbCalls,
        context: m.context,
        efficiency: this.calculateEfficiency(m),
        timestamp: new Date(m.startTime).toISOString()
      }));
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.clear();
    console.log('[PERF] Metrics cleared');
  }

  /**
   * Enable or disable performance monitoring
   * @param {boolean} enabled - Whether to enable monitoring
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
    console.log(`[PERF] Performance monitoring ${enabled ? 'enabled' : 'disabled'}`);
  }
}

// Create singleton instance
const performanceMonitor = new PerformanceMonitor();

/**
 * Decorator function to automatically monitor database operations
 * @param {string} operationName - Name of the operation
 * @returns {Function} Decorator function
 */
function monitorDbOperation(operationName) {
  return function(target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function(...args) {
      const context = {
        method: propertyKey,
        args: args.length
      };

      // Try to extract document count from arguments
      if (args.length > 1 && Array.isArray(args[1])) {
        context.documentCount = args[1].length;
        context.documentIds = args[1];
      }

      const operationId = performanceMonitor.startOperation(operationName, context);

      try {
        const result = await originalMethod.apply(this, args);
        performanceMonitor.completeOperation(operationId, { resultCount: Array.isArray(result) ? result.length : 1 });
        return result;
      } catch (error) {
        performanceMonitor.recordError(operationId, error);
        performanceMonitor.completeOperation(operationId, { error: true });
        throw error;
      }
    };

    return descriptor;
  };
}

module.exports = {
  performanceMonitor,
  monitorDbOperation
};
