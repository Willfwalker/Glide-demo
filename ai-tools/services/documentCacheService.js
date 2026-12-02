const crypto = require('crypto');

/**
 * Simple in-memory LRU cache for document content
 * Reduces API calls when users generate multiple AI tools from same documents
 *
 * MEMORY MONITORING:
 * This cache stores documents in memory which can consume significant RAM.
 * Average document size: ~50KB (plain text) to ~500KB (with formatting)
 * Estimated memory usage: 100 docs * 500KB = ~50MB max
 *
 * For production, monitor:
 * - Node.js heap usage (process.memoryUsage().heapUsed)
 * - Cache hit rate (should be >30% to justify memory cost)
 * - Average document size (logged on eviction)
 */
class DocumentCacheService {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 100; // Max number of cached documents
    this.ttl = options.ttl || 15 * 60 * 1000; // 15 minutes in milliseconds
    this.cache = new Map(); // Map of cache keys to cache entries
    this.accessOrder = []; // Array to track LRU order

    // Statistics
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalBytesStored: 0, // Track total memory usage
      avgDocumentSize: 0   // Average document size in bytes
    };
  }

  /**
   * Generate a cache key from uid, docId, and content hash
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @param {string} content - Document content (optional, for validation)
   * @returns {string} Cache key
   */
  generateKey(uid, docId, content = '') {
    // Create a hash of the content for cache invalidation
    const contentHash = content
      ? crypto.createHash('md5').update(content.substring(0, 1000)).digest('hex').substring(0, 8)
      : 'no-hash';

    return `${uid}:${docId}:${contentHash}`;
  }

  /**
   * Get a document from cache
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @returns {Object|null} Cached document or null if not found/expired
   */
  get(uid, docId) {
    // Try to find any cache entry for this uid:docId combination
    const keyPrefix = `${uid}:${docId}:`;
    let cacheKey = null;

    // Find the matching key (we don't know the content hash yet)
    for (const key of this.cache.keys()) {
      if (key.startsWith(keyPrefix)) {
        cacheKey = key;
        break;
      }
    }

    if (!cacheKey) {
      this.stats.misses++;
      return null;
    }

    const entry = this.cache.get(cacheKey);

    // Check if entry exists and hasn't expired
    if (!entry) {
      this.stats.misses++;
      return null;
    }

    const now = Date.now();
    if (now - entry.timestamp > this.ttl) {
      // Entry expired, remove it
      this.cache.delete(cacheKey);
      this.accessOrder = this.accessOrder.filter(k => k !== cacheKey);
      this.stats.misses++;
      return null;
    }

    // Update access order (move to end = most recently used)
    this.accessOrder = this.accessOrder.filter(k => k !== cacheKey);
    this.accessOrder.push(cacheKey);

    this.stats.hits++;

    console.log(`📦 [DocumentCache] HIT for ${uid}:${docId} (${this.stats.hits} hits, ${this.stats.misses} misses, ${this.getHitRate()}% hit rate)`);

    return entry.document;
  }

  /**
   * Set a document in cache
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   * @param {Object} document - Document object to cache
   */
  set(uid, docId, document) {
    if (!document || !document.content) {
      return; // Don't cache documents without content
    }

    const cacheKey = this.generateKey(uid, docId, document.content);

    // Calculate document size for memory tracking
    const documentSize = JSON.stringify(document).length;

    // Check if we need to evict entries to make room
    if (this.cache.size >= this.maxSize && !this.cache.has(cacheKey)) {
      this.evictLRU();
    }

    // Remove old entry if it exists (update stats)
    if (this.cache.has(cacheKey)) {
      const oldEntry = this.cache.get(cacheKey);
      const oldSize = JSON.stringify(oldEntry.document).length;
      this.stats.totalBytesStored -= oldSize;
      this.accessOrder = this.accessOrder.filter(k => k !== cacheKey);
    }

    // Add new entry
    this.cache.set(cacheKey, {
      document,
      timestamp: Date.now(),
      size: documentSize
    });

    this.accessOrder.push(cacheKey);

    // Update memory stats
    this.stats.totalBytesStored += documentSize;
    this.stats.avgDocumentSize = Math.round(this.stats.totalBytesStored / this.cache.size);

    const memoryMB = (this.stats.totalBytesStored / 1024 / 1024).toFixed(2);
    console.log(`📦 [DocumentCache] SET for ${uid}:${docId} (size: ${(documentSize/1024).toFixed(1)}KB, cache: ${this.cache.size}/${this.maxSize}, total memory: ${memoryMB}MB)`);
  }

  /**
   * Evict the least recently used entry
   */
  evictLRU() {
    if (this.accessOrder.length === 0) {
      return;
    }

    const lruKey = this.accessOrder.shift();
    const entry = this.cache.get(lruKey);

    // Update memory stats
    if (entry && entry.size) {
      this.stats.totalBytesStored -= entry.size;
    }

    this.cache.delete(lruKey);
    this.stats.evictions++;

    const evictedSizeKB = entry?.size ? (entry.size / 1024).toFixed(1) : 'unknown';
    console.log(`📦 [DocumentCache] EVICTED LRU entry (size: ${evictedSizeKB}KB, total evictions: ${this.stats.evictions})`);
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.accessOrder = [];
    console.log(`📦 [DocumentCache] CLEARED all entries`);
  }

  /**
   * Clear expired entries (useful for periodic cleanup)
   */
  clearExpired() {
    const now = Date.now();
    let expiredCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
        this.accessOrder = this.accessOrder.filter(k => k !== key);
        expiredCount++;
      }
    }

    if (expiredCount > 0) {
      console.log(`📦 [DocumentCache] CLEARED ${expiredCount} expired entries`);
    }

    return expiredCount;
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    // Get Node.js memory usage
    const memUsage = process.memoryUsage();

    return {
      ...this.stats,
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: this.getHitRate(),
      memoryUsage: {
        cacheMB: (this.stats.totalBytesStored / 1024 / 1024).toFixed(2),
        avgDocKB: (this.stats.avgDocumentSize / 1024).toFixed(1),
        nodeHeapMB: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
        nodeHeapTotalMB: (memUsage.heapTotal / 1024 / 1024).toFixed(2)
      }
    };
  }

  /**
   * Get cache hit rate percentage
   * @returns {number} Hit rate as percentage
   */
  getHitRate() {
    const total = this.stats.hits + this.stats.misses;
    if (total === 0) return 0;
    return Math.round((this.stats.hits / total) * 100);
  }

  /**
   * Invalidate cache for a specific document
   * @param {string} uid - User ID
   * @param {string} docId - Document ID
   */
  invalidate(uid, docId) {
    const keyPrefix = `${uid}:${docId}:`;
    let invalidatedCount = 0;

    for (const key of this.cache.keys()) {
      if (key.startsWith(keyPrefix)) {
        this.cache.delete(key);
        this.accessOrder = this.accessOrder.filter(k => k !== key);
        invalidatedCount++;
      }
    }

    if (invalidatedCount > 0) {
      console.log(`📦 [DocumentCache] INVALIDATED ${invalidatedCount} entries for ${uid}:${docId}`);
    }

    return invalidatedCount;
  }
}

// Export a singleton instance
const documentCache = new DocumentCacheService({
  maxSize: 100,  // Store up to 100 documents
  ttl: 15 * 60 * 1000  // 15 minute TTL
});

// Optional: Run periodic cleanup every 5 minutes
setInterval(() => {
  documentCache.clearExpired();
}, 5 * 60 * 1000);

// PRODUCTION: Log cache statistics every 15 minutes for monitoring
setInterval(() => {
  const stats = documentCache.getStats();
  console.log(`📊 [DocumentCache] Stats - Hits: ${stats.hits}, Misses: ${stats.misses}, Hit Rate: ${stats.hitRate}%, Cache Memory: ${stats.memoryUsage.cacheMB}MB, Node Heap: ${stats.memoryUsage.nodeHeapMB}MB/${stats.memoryUsage.nodeHeapTotalMB}MB`);

  // WARNING: Alert if cache is using excessive memory (>100MB)
  if (stats.totalBytesStored > 100 * 1024 * 1024) {
    console.warn(`⚠️  [DocumentCache] WARNING: Cache using ${stats.memoryUsage.cacheMB}MB (>100MB threshold). Consider reducing maxSize or clearing cache.`);
  }

  // WARNING: Alert if hit rate is too low (<20%)
  if (stats.hitRate < 20 && stats.hits + stats.misses > 50) {
    console.warn(`⚠️  [DocumentCache] WARNING: Low hit rate (${stats.hitRate}%). Cache may not be effective - consider adjusting TTL or maxSize.`);
  }
}, 15 * 60 * 1000);

module.exports = documentCache;
