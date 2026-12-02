const dotenv = require('dotenv');

dotenv.config();

// Try to load ioredis, but don't fail if it's not installed
let Redis;
try {
  Redis = require('ioredis');
} catch (error) {
  console.log('ioredis not installed - rate limiting will use memory fallback');
  Redis = null;
}

/**
 * Redis configuration for rate limiting and caching
 */
class RedisConfig {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  /**
   * Initialize Redis connection
   */
  async connect() {
    // Temporarily disable Redis - skip connection entirely
    console.log('Redis temporarily disabled - using memory-only rate limiting');
    this.client = null;
    this.isConnected = false;
    return;

    // Skip Redis if ioredis is not available
    if (!Redis) {
      console.log('Redis not available - using memory-only rate limiting');
      return;
    }

    try {
      const redisConfig = {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: process.env.REDIS_DB || 0,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        keepAlive: 30000,
        connectTimeout: 10000,
        commandTimeout: 5000
      };

      // Use Redis URL if provided (for cloud services)
      if (process.env.REDIS_URL) {
        this.client = new Redis(process.env.REDIS_URL, {
          maxRetriesPerRequest: 3,
          retryDelayOnFailover: 100,
          lazyConnect: true
        });
      } else {
        this.client = new Redis(redisConfig);
      }

      // Event handlers
      this.client.on('connect', () => {
        console.log('Redis connected successfully');
        this.isConnected = true;
      });

      this.client.on('error', (error) => {
        console.error('Redis connection error:', error);
        this.isConnected = false;
      });

      this.client.on('close', () => {
        console.log('Redis connection closed');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        console.log('Redis reconnecting...');
      });

      // Test connection
      await this.client.ping();
      console.log('Redis connection established');

    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      // Don't throw error - allow app to run without Redis (degraded mode)
      this.client = null;
      this.isConnected = false;
    }
  }

  /**
   * Get Redis client instance
   * @returns {Redis|null} Redis client or null if not connected
   */
  getClient() {
    return this.client;
  }

  /**
   * Check if Redis is connected
   * @returns {boolean} Connection status
   */
  isRedisConnected() {
    return this.isConnected && this.client && this.client.status === 'ready';
  }

  /**
   * Gracefully close Redis connection
   */
  async disconnect() {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.isConnected = false;
      console.log('Redis connection closed gracefully');
    }
  }
}

// Create singleton instance
const redisConfig = new RedisConfig();

module.exports = redisConfig;
