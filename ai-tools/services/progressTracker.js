const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');

/**
 * Progress tracking service for long-running operations with WebSocket support
 */
class ProgressTracker extends EventEmitter {
  constructor() {
    super();
    this.activeOperations = new Map();
    this.subscribers = new Map(); // userId -> Set of socketIds
    this.sockets = new Map(); // socketId -> socket instance
    this.operationTimeouts = new Map();
  }

  /**
   * Start tracking a new operation
   * @param {string} userId - User ID
   * @param {string} operationType - Type of operation (e.g., 'weekly_plan_generation')
   * @param {Object} metadata - Additional operation metadata
   * @returns {string} Operation ID
   */
  startOperation(userId, operationType, metadata = {}) {
    const operationId = uuidv4();
    
    const operation = {
      id: operationId,
      userId,
      type: operationType,
      status: 'started',
      progress: 0,
      message: 'Operation started',
      startTime: new Date().toISOString(),
      metadata: {
        ...metadata,
        estimatedDuration: this.getEstimatedDuration(operationType)
      },
      steps: [],
      currentStep: null
    };

    this.activeOperations.set(operationId, operation);
    
    // Set timeout for operation cleanup
    const timeout = setTimeout(() => {
      this.completeOperation(operationId, 'timeout', 'Operation timed out');
    }, 5 * 60 * 1000); // 5 minute timeout
    
    this.operationTimeouts.set(operationId, timeout);
    
    // Emit to subscribers
    this.emitToUser(userId, 'operation_started', operation);
    
    console.log(`[ProgressTracker] Started operation ${operationId} for user ${userId}`);
    return operationId;
  }

  /**
   * Update operation progress
   * @param {string} operationId - Operation ID
   * @param {Object} update - Progress update
   */
  updateProgress(operationId, update) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) {
      console.warn(`[ProgressTracker] Operation ${operationId} not found`);
      return;
    }

    // Update operation data
    const now = new Date().toISOString();
    const progressUpdate = {
      step: update.step || operation.currentStep,
      message: update.message || operation.message,
      progress: Math.max(0, Math.min(100, update.progress || operation.progress)),
      timestamp: now,
      estimatedTimeRemaining: this.calculateEstimatedTimeRemaining(operation, update.progress)
    };

    // Update operation
    Object.assign(operation, {
      ...progressUpdate,
      currentStep: progressUpdate.step,
      lastUpdated: now
    });

    // Add to steps history
    operation.steps.push({
      ...progressUpdate,
      duration: this.calculateStepDuration(operation, progressUpdate.step)
    });

    // Emit to subscribers
    this.emitToUser(operation.userId, 'progress_update', {
      operationId,
      ...progressUpdate
    });

    console.log(`[ProgressTracker] Updated ${operationId}: ${progressUpdate.progress}% - ${progressUpdate.message}`);
  }

  /**
   * Complete an operation
   * @param {string} operationId - Operation ID
   * @param {string} status - Final status ('completed', 'failed', 'cancelled', 'timeout')
   * @param {string} message - Final message
   * @param {Object} result - Operation result data
   */
  completeOperation(operationId, status = 'completed', message = 'Operation completed', result = null) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) {
      console.warn(`[ProgressTracker] Operation ${operationId} not found for completion`);
      return;
    }

    const now = new Date().toISOString();
    const duration = new Date(now).getTime() - new Date(operation.startTime).getTime();

    // Update operation
    Object.assign(operation, {
      status,
      message,
      progress: status === 'completed' ? 100 : operation.progress,
      endTime: now,
      duration,
      result
    });

    // Clear timeout
    const timeout = this.operationTimeouts.get(operationId);
    if (timeout) {
      clearTimeout(timeout);
      this.operationTimeouts.delete(operationId);
    }

    // Emit completion to subscribers
    this.emitToUser(operation.userId, 'operation_completed', {
      operationId,
      status,
      message,
      duration,
      result
    });

    // Clean up after a delay
    setTimeout(() => {
      this.activeOperations.delete(operationId);
    }, 60000); // Keep for 1 minute for potential retries

    console.log(`[ProgressTracker] Completed operation ${operationId} with status: ${status}`);
  }

  /**
   * Cancel an operation
   * @param {string} operationId - Operation ID
   * @param {string} reason - Cancellation reason
   */
  cancelOperation(operationId, reason = 'Operation cancelled by user') {
    this.completeOperation(operationId, 'cancelled', reason);
  }

  /**
   * Get operation status
   * @param {string} operationId - Operation ID
   * @returns {Object|null} Operation data
   */
  getOperation(operationId) {
    return this.activeOperations.get(operationId) || null;
  }

  /**
   * Get all active operations for a user
   * @param {string} userId - User ID
   * @returns {Array} Array of active operations
   */
  getUserOperations(userId) {
    return Array.from(this.activeOperations.values())
      .filter(op => op.userId === userId);
  }

  /**
   * Register a WebSocket connection for progress updates
   * @param {string} userId - User ID
   * @param {Object} socket - WebSocket instance
   * @returns {string} Socket ID
   */
  addSubscriber(userId, socket) {
    const socketId = uuidv4();
    
    // Store socket
    this.sockets.set(socketId, socket);
    
    // Add to user's subscribers
    if (!this.subscribers.has(userId)) {
      this.subscribers.set(userId, new Set());
    }
    this.subscribers.get(userId).add(socketId);

    // Handle socket disconnection
    socket.on('disconnect', () => {
      this.removeSubscriber(userId, socketId);
    });

    // Handle operation cancellation requests
    socket.on('cancel_operation', (data) => {
      if (data.operationId) {
        const operation = this.getOperation(data.operationId);
        if (operation && operation.userId === userId) {
          this.cancelOperation(data.operationId, 'Cancelled by user');
        }
      }
    });

    console.log(`[ProgressTracker] Added subscriber ${socketId} for user ${userId}`);
    return socketId;
  }

  /**
   * Remove a WebSocket subscriber
   * @param {string} userId - User ID
   * @param {string} socketId - Socket ID
   */
  removeSubscriber(userId, socketId) {
    this.sockets.delete(socketId);
    
    if (this.subscribers.has(userId)) {
      this.subscribers.get(userId).delete(socketId);
      
      // Clean up empty user subscriptions
      if (this.subscribers.get(userId).size === 0) {
        this.subscribers.delete(userId);
      }
    }

    console.log(`[ProgressTracker] Removed subscriber ${socketId} for user ${userId}`);
  }

  /**
   * Emit event to all subscribers of a user
   * @param {string} userId - User ID
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  emitToUser(userId, event, data) {
    const userSockets = this.subscribers.get(userId);
    if (!userSockets) return;

    for (const socketId of userSockets) {
      const socket = this.sockets.get(socketId);
      if (socket && socket.readyState === 1) { // WebSocket.OPEN
        try {
          socket.emit(event, data);
        } catch (error) {
          console.error(`[ProgressTracker] Failed to emit to socket ${socketId}:`, error);
          this.removeSubscriber(userId, socketId);
        }
      }
    }
  }

  /**
   * Create a progress callback function for an operation
   * @param {string} operationId - Operation ID
   * @returns {Function} Progress callback function
   */
  createProgressCallback(operationId) {
    return (update) => {
      this.updateProgress(operationId, update);
    };
  }

  /**
   * Get estimated duration for operation type
   * @param {string} operationType - Type of operation
   * @returns {number} Estimated duration in milliseconds
   */
  getEstimatedDuration(operationType) {
    const estimates = {
      'weekly_plan_generation': 30000, // 30 seconds
      'plan_modification': 15000, // 15 seconds
      'assignment_fetch': 10000, // 10 seconds
      'plan_save': 5000 // 5 seconds
    };

    return estimates[operationType] || 20000; // Default 20 seconds
  }

  /**
   * Calculate estimated time remaining
   * @param {Object} operation - Operation data
   * @param {number} currentProgress - Current progress percentage
   * @returns {number|null} Estimated time remaining in milliseconds
   */
  calculateEstimatedTimeRemaining(operation, currentProgress) {
    if (!currentProgress || currentProgress <= 0) return operation.metadata.estimatedDuration;
    
    const elapsed = new Date().getTime() - new Date(operation.startTime).getTime();
    const progressRatio = currentProgress / 100;
    const estimatedTotal = elapsed / progressRatio;
    const remaining = estimatedTotal - elapsed;
    
    return Math.max(0, Math.round(remaining));
  }

  /**
   * Calculate duration for a specific step
   * @param {Object} operation - Operation data
   * @param {string} stepName - Step name
   * @returns {number} Step duration in milliseconds
   */
  calculateStepDuration(operation, stepName) {
    const now = new Date().getTime();
    const previousSteps = operation.steps.filter(step => step.step === stepName);
    
    if (previousSteps.length === 0) {
      return 0;
    }

    const lastStep = previousSteps[previousSteps.length - 1];
    return now - new Date(lastStep.timestamp).getTime();
  }

  /**
   * Clean up completed operations older than specified time
   * @param {number} maxAge - Maximum age in milliseconds (default: 1 hour)
   */
  cleanup(maxAge = 60 * 60 * 1000) {
    const now = new Date().getTime();
    const toDelete = [];

    for (const [operationId, operation] of this.activeOperations.entries()) {
      if (operation.endTime) {
        const age = now - new Date(operation.endTime).getTime();
        if (age > maxAge) {
          toDelete.push(operationId);
        }
      }
    }

    for (const operationId of toDelete) {
      this.activeOperations.delete(operationId);
      
      // Clear any remaining timeouts
      const timeout = this.operationTimeouts.get(operationId);
      if (timeout) {
        clearTimeout(timeout);
        this.operationTimeouts.delete(operationId);
      }
    }

    if (toDelete.length > 0) {
      console.log(`[ProgressTracker] Cleaned up ${toDelete.length} old operations`);
    }
  }

  /**
   * Get statistics about the progress tracker
   * @returns {Object} Statistics
   */
  getStats() {
    const operations = Array.from(this.activeOperations.values());
    const byStatus = operations.reduce((acc, op) => {
      acc[op.status] = (acc[op.status] || 0) + 1;
      return acc;
    }, {});

    return {
      totalOperations: operations.length,
      byStatus,
      activeSubscribers: this.sockets.size,
      subscribedUsers: this.subscribers.size
    };
  }
}

module.exports = new ProgressTracker();
