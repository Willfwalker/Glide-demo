const progressTracker = require('../services/progressTracker');
const jwt = require('jsonwebtoken');

/**
 * WebSocket handler for real-time progress updates
 */
class WebSocketHandler {
  constructor() {
    this.authenticatedSockets = new Map(); // socketId -> userId
  }

  /**
   * Initialize WebSocket server
   * @param {Object} io - Socket.io server instance
   */
  initialize(io) {
    this.io = io;

    // Middleware for authentication
    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          return next(new Error('Authentication token required'));
        }

        // Verify token (you might need to adjust this based on your auth system)
        const decoded = jwt.decode(token); // Use jwt.verify in production with proper secret
        
        if (!decoded || !decoded.uid) {
          return next(new Error('Invalid authentication token'));
        }

        socket.userId = decoded.uid;
        next();
      } catch (error) {
        console.error('[WebSocket] Authentication error:', error);
        next(new Error('Authentication failed'));
      }
    });

    // Handle new connections
    io.on('connection', (socket) => {
      this.handleConnection(socket);
    });

    console.log('[WebSocket] Handler initialized');
  }

  /**
   * Handle new WebSocket connection
   * @param {Object} socket - Socket instance
   */
  handleConnection(socket) {
    const userId = socket.userId;
    console.log(`[WebSocket] User ${userId} connected with socket ${socket.id}`);

    // Store authenticated socket
    this.authenticatedSockets.set(socket.id, userId);

    // Register with progress tracker
    const socketId = progressTracker.addSubscriber(userId, socket);

    // Send current operations for this user
    this.sendCurrentOperations(socket, userId);

    // Handle socket events
    this.setupSocketHandlers(socket, userId);

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      console.log(`[WebSocket] User ${userId} disconnected: ${reason}`);
      this.authenticatedSockets.delete(socket.id);
      progressTracker.removeSubscriber(userId, socketId);
    });
  }

  /**
   * Setup event handlers for a socket
   * @param {Object} socket - Socket instance
   * @param {string} userId - User ID
   */
  setupSocketHandlers(socket, userId) {
    // Handle operation status requests
    socket.on('get_operation_status', (data) => {
      if (data.operationId) {
        const operation = progressTracker.getOperation(data.operationId);
        if (operation && operation.userId === userId) {
          socket.emit('operation_status', operation);
        } else {
          socket.emit('operation_not_found', { operationId: data.operationId });
        }
      }
    });

    // Handle operation cancellation
    socket.on('cancel_operation', (data) => {
      if (data.operationId) {
        const operation = progressTracker.getOperation(data.operationId);
        if (operation && operation.userId === userId) {
          progressTracker.cancelOperation(data.operationId, 'Cancelled by user via WebSocket');
          socket.emit('operation_cancelled', { operationId: data.operationId });
        }
      }
    });

    // Handle ping/pong for connection health
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // Handle subscription to specific operation types
    socket.on('subscribe_operation_type', (data) => {
      if (data.operationType) {
        socket.join(`operations:${data.operationType}`);
        console.log(`[WebSocket] User ${userId} subscribed to ${data.operationType} operations`);
      }
    });

    socket.on('unsubscribe_operation_type', (data) => {
      if (data.operationType) {
        socket.leave(`operations:${data.operationType}`);
        console.log(`[WebSocket] User ${userId} unsubscribed from ${data.operationType} operations`);
      }
    });
  }

  /**
   * Send current operations to a newly connected socket
   * @param {Object} socket - Socket instance
   * @param {string} userId - User ID
   */
  sendCurrentOperations(socket, userId) {
    const userOperations = progressTracker.getUserOperations(userId);
    
    if (userOperations.length > 0) {
      socket.emit('current_operations', {
        operations: userOperations,
        count: userOperations.length
      });
    }
  }

  /**
   * Broadcast message to all authenticated users
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  broadcastToAuthenticated(event, data) {
    if (!this.io) return;

    for (const [socketId, userId] of this.authenticatedSockets.entries()) {
      const socket = this.io.sockets.sockets.get(socketId);
      if (socket) {
        socket.emit(event, { ...data, userId });
      }
    }
  }

  /**
   * Send message to specific user's sockets
   * @param {string} userId - User ID
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  sendToUser(userId, event, data) {
    if (!this.io) return;

    for (const [socketId, socketUserId] of this.authenticatedSockets.entries()) {
      if (socketUserId === userId) {
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
          socket.emit(event, data);
        }
      }
    }
  }

  /**
   * Broadcast to operation type subscribers
   * @param {string} operationType - Operation type
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  broadcastToOperationType(operationType, event, data) {
    if (!this.io) return;

    this.io.to(`operations:${operationType}`).emit(event, data);
  }

  /**
   * Get connection statistics
   * @returns {Object} Connection stats
   */
  getStats() {
    return {
      connectedUsers: this.authenticatedSockets.size,
      totalSockets: this.io ? this.io.sockets.sockets.size : 0,
      rooms: this.io ? Object.keys(this.io.sockets.adapter.rooms) : []
    };
  }

  /**
   * Clean up disconnected sockets
   */
  cleanup() {
    if (!this.io) return;

    const connectedSocketIds = new Set(this.io.sockets.sockets.keys());
    const toRemove = [];

    for (const socketId of this.authenticatedSockets.keys()) {
      if (!connectedSocketIds.has(socketId)) {
        toRemove.push(socketId);
      }
    }

    for (const socketId of toRemove) {
      this.authenticatedSockets.delete(socketId);
    }

    if (toRemove.length > 0) {
      console.log(`[WebSocket] Cleaned up ${toRemove.length} disconnected sockets`);
    }
  }
}

module.exports = new WebSocketHandler();
