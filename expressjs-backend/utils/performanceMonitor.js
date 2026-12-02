/**
 * Performance monitoring utility for tracking API response times
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
    this.thresholds = {
      excellent: 500,   // < 500ms
      good: 1000,       // < 1s
      acceptable: 3000, // < 3s
      slow: 5000        // < 5s
      // anything > 5s is critical
    };
  }

  /**
   * Start timing an operation
   */
  startTimer(operationId) {
    return {
      id: operationId,
      startTime: Date.now(),
      startMemory: process.memoryUsage()
    };
  }

  /**
   * End timing and record metrics
   */
  endTimer(timer, metadata = {}) {
    const endTime = Date.now();
    const endMemory = process.memoryUsage();
    const duration = endTime - timer.startTime;
    
    const metric = {
      duration,
      timestamp: new Date().toISOString(),
      memoryDelta: {
        heapUsed: endMemory.heapUsed - timer.startMemory.heapUsed,
        external: endMemory.external - timer.startMemory.external
      },
      performance: this.getPerformanceLevel(duration),
      ...metadata
    };
    
    // Store in metrics map
    if (!this.metrics.has(timer.id)) {
      this.metrics.set(timer.id, []);
    }
    
    const operationMetrics = this.metrics.get(timer.id);
    operationMetrics.push(metric);
    
    // Keep only last 100 metrics per operation
    if (operationMetrics.length > 100) {
      operationMetrics.shift();
    }
    
    return metric;
  }

  /**
   * Get performance level based on duration
   */
  getPerformanceLevel(duration) {
    if (duration < this.thresholds.excellent) return 'excellent';
    if (duration < this.thresholds.good) return 'good';
    if (duration < this.thresholds.acceptable) return 'acceptable';
    if (duration < this.thresholds.slow) return 'slow';
    return 'critical';
  }

  /**
   * Get statistics for an operation
   */
  getStats(operationId) {
    const metrics = this.metrics.get(operationId);
    if (!metrics || metrics.length === 0) {
      return null;
    }
    
    const durations = metrics.map(m => m.duration);
    const sorted = [...durations].sort((a, b) => a - b);
    
    const stats = {
      count: metrics.length,
      average: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
      median: Math.round(sorted[Math.floor(sorted.length / 2)]),
      min: Math.round(Math.min(...durations)),
      max: Math.round(Math.max(...durations)),
      p95: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
      p99: Math.round(sorted[Math.floor(sorted.length * 0.99)]),
      last: Math.round(durations[durations.length - 1]),
      performance: {
        excellent: metrics.filter(m => m.performance === 'excellent').length,
        good: metrics.filter(m => m.performance === 'good').length,
        acceptable: metrics.filter(m => m.performance === 'acceptable').length,
        slow: metrics.filter(m => m.performance === 'slow').length,
        critical: metrics.filter(m => m.performance === 'critical').length
      }
    };
    
    // Add performance score (0-100)
    stats.score = this.calculatePerformanceScore(stats);
    
    return stats;
  }

  /**
   * Calculate overall performance score
   */
  calculatePerformanceScore(stats) {
    const weights = {
      excellent: 100,
      good: 80,
      acceptable: 60,
      slow: 30,
      critical: 0
    };
    
    let totalWeight = 0;
    let totalScore = 0;
    
    Object.entries(stats.performance).forEach(([level, count]) => {
      totalWeight += count;
      totalScore += count * weights[level];
    });
    
    return totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;
  }

  /**
   * Get all statistics
   */
  getAllStats() {
    const allStats = {};
    
    for (const [operationId, _] of this.metrics) {
      allStats[operationId] = this.getStats(operationId);
    }
    
    return allStats;
  }

  /**
   * Generate performance report
   */
  generateReport() {
    const stats = this.getAllStats();
    const report = {
      timestamp: new Date().toISOString(),
      operations: stats,
      summary: {
        totalOperations: Object.keys(stats).length,
        averageScore: 0,
        criticalOperations: [],
        excellentOperations: []
      }
    };
    
    // Calculate summary
    let totalScore = 0;
    let scoreCount = 0;
    
    Object.entries(stats).forEach(([operation, operationStats]) => {
      if (operationStats) {
        totalScore += operationStats.score;
        scoreCount++;
        
        if (operationStats.performance.critical > operationStats.count * 0.1) {
          report.summary.criticalOperations.push(operation);
        }
        
        if (operationStats.performance.excellent > operationStats.count * 0.8) {
          report.summary.excellentOperations.push(operation);
        }
      }
    });
    
    report.summary.averageScore = scoreCount > 0 ? 
      Math.round(totalScore / scoreCount) : 0;
    
    return report;
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.clear();
  }

  /**
   * Express middleware for automatic performance tracking
   */
  middleware() {
    return (req, res, next) => {
      const timer = this.startTimer(`${req.method} ${req.path}`);
      
      // Override res.json to capture response
      const originalJson = res.json.bind(res);
      res.json = (data) => {
        const metric = this.endTimer(timer, {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          userId: req.user?.uid
        });
        
        // Add performance data to response if in debug mode
        if (req.query.debug === 'true') {
          data._performance = metric;
        }
        
        // Log slow requests
        if (metric.performance === 'slow' || metric.performance === 'critical') {
          console.warn(`[PERFORMANCE] Slow request: ${req.method} ${req.path} took ${metric.duration}ms`);
        }
        
        return originalJson(data);
      };
      
      next();
    };
  }
}

// Create singleton instance
const performanceMonitor = new PerformanceMonitor();

module.exports = performanceMonitor;