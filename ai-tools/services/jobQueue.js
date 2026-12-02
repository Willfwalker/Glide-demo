/**
 * Job Queue Service
 *
 * Provides reliable background job execution with proper tracking and error handling.
 * Replaces the fire-and-forget pattern with guaranteed job completion tracking.
 *
 * Features:
 * - Promise-based job execution
 * - Status tracking (pending, running, completed, failed)
 * - Error handling and storage
 * - Job metadata storage
 * - In-memory tracking with Firebase persistence
 *
 * PRODUCTION CONSIDERATION:
 * Currently uses in-memory queue which loses jobs on server restart.
 * For production reliability, consider implementing:
 * 1. Redis-backed queue (Bull, BullMQ) for distributed job processing
 * 2. Database-backed queue (PostgreSQL with pgboss) for durability
 * 3. Cloud task queues (Google Cloud Tasks, AWS SQS) for scalability
 *
 * In-memory is acceptable for:
 * - Development/testing environments
 * - Low-volume production with tolerable job loss on restart
 * - Jobs that can be safely retried by users
 *
 * Migration path:
 * - Replace this.jobs Map with Redis storage
 * - Add job recovery on startup (load pending jobs from storage)
 * - Add worker pool for concurrent job processing
 */

const firebaseService = require('./firebase');

class JobQueue {
  constructor() {
    // In-memory job status tracking
    // TODO (PRODUCTION): Replace with Redis/DB for persistence
    this.jobs = new Map(); // jobId -> { status, metadata, startTime, endTime, error }

    // Statistics
    this.stats = {
      totalJobs: 0,
      completedJobs: 0,
      failedJobs: 0,
      runningJobs: 0
    };
  }

  /**
   * Enqueue a job for execution
   * @param {string} jobId - Unique job identifier
   * @param {Function} jobFn - Async function to execute
   * @param {Object} metadata - Job metadata (uid, type, etc.)
   * @returns {Promise} Job execution promise
   */
  async enqueue(jobId, jobFn, metadata = {}) {
    console.log(`📋 [JobQueue] Enqueuing job: ${jobId} (type: ${metadata.type || 'unknown'})`);

    // Initialize job status
    const jobStatus = {
      status: 'pending',
      metadata,
      startTime: null,
      endTime: null,
      error: null
    };

    this.jobs.set(jobId, jobStatus);
    this.stats.totalJobs++;

    try {
      // Update status to running
      jobStatus.status = 'running';
      jobStatus.startTime = new Date();
      this.stats.runningJobs++;

      // Store initial status in Firebase if uid is provided
      if (metadata.uid) {
        await this.updateFirebaseStatus(metadata.uid, jobId, {
          status: 'running',
          startTime: jobStatus.startTime,
          metadata
        });
      }

      console.log(`🏃 [JobQueue] Starting job: ${jobId}`);

      // Execute the job function
      const result = await jobFn();

      // Update status to completed
      jobStatus.status = 'completed';
      jobStatus.endTime = new Date();
      jobStatus.result = result;
      this.stats.runningJobs--;
      this.stats.completedJobs++;

      const duration = jobStatus.endTime - jobStatus.startTime;
      console.log(`✅ [JobQueue] Completed job: ${jobId} (duration: ${Math.round(duration / 1000)}s)`);

      // Store completion status in Firebase
      if (metadata.uid) {
        await this.updateFirebaseStatus(metadata.uid, jobId, {
          status: 'completed',
          endTime: jobStatus.endTime,
          duration: duration,
          result: result
        });
      }

      return result;
    } catch (error) {
      // Update status to failed
      jobStatus.status = 'failed';
      jobStatus.endTime = new Date();
      jobStatus.error = error.message;
      this.stats.runningJobs--;
      this.stats.failedJobs++;

      const duration = jobStatus.endTime - jobStatus.startTime;
      console.error(`❌ [JobQueue] Failed job: ${jobId} (duration: ${Math.round(duration / 1000)}s)`, error.message);

      // Store failure status in Firebase for user notification
      if (metadata.uid) {
        try {
          await this.updateFirebaseStatus(metadata.uid, jobId, {
            status: 'failed',
            endTime: jobStatus.endTime,
            duration: duration,
            error: error.message
          });
        } catch (updateError) {
          console.error(`[JobQueue] Failed to update Firebase status for failed job ${jobId}:`, updateError.message);
        }
      }

      // Re-throw the error so caller can handle it
      throw error;
    }
  }

  /**
   * Update job status in Firebase
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {Object} statusUpdate - Status update data
   */
  async updateFirebaseStatus(uid, jobId, statusUpdate) {
    try {
      // Use the lecture job status update method from firebaseService
      // (This delegates to jobStatusRepository through the facade)
      await firebaseService.updateLectureJobStatus(uid, jobId, statusUpdate);
    } catch (error) {
      console.error(`[JobQueue] Error updating Firebase status for job ${jobId}:`, error.message);
      // Don't throw - we don't want Firebase errors to break job execution
    }
  }

  /**
   * Get job status
   * @param {string} jobId - Job ID
   * @returns {Object|null} Job status or null if not found
   */
  getStatus(jobId) {
    return this.jobs.get(jobId) || null;
  }

  /**
   * Get all jobs with a specific status
   * @param {string} status - Job status (pending, running, completed, failed)
   * @returns {Array} Array of jobs with the specified status
   */
  getJobsByStatus(status) {
    const jobs = [];
    for (const [jobId, jobData] of this.jobs.entries()) {
      if (jobData.status === status) {
        jobs.push({ jobId, ...jobData });
      }
    }
    return jobs;
  }

  /**
   * Get queue statistics
   * @returns {Object} Queue statistics
   */
  getStats() {
    return {
      ...this.stats,
      pendingJobs: this.getJobsByStatus('pending').length,
      successRate: this.stats.totalJobs > 0
        ? Math.round((this.stats.completedJobs / this.stats.totalJobs) * 100)
        : 0
    };
  }

  /**
   * Clear completed and failed jobs from memory (keep last 100)
   */
  cleanup() {
    const maxJobsToKeep = 100;
    const jobsArray = Array.from(this.jobs.entries());

    // Sort by end time (most recent first)
    jobsArray.sort((a, b) => {
      const timeA = a[1].endTime || a[1].startTime || new Date(0);
      const timeB = b[1].endTime || b[1].startTime || new Date(0);
      return timeB - timeA;
    });

    // Keep only the most recent jobs
    if (jobsArray.length > maxJobsToKeep) {
      const jobsToRemove = jobsArray.slice(maxJobsToKeep);
      jobsToRemove.forEach(([jobId]) => {
        this.jobs.delete(jobId);
      });

      console.log(`🧹 [JobQueue] Cleaned up ${jobsToRemove.length} old jobs (kept ${maxJobsToKeep} most recent)`);
    }
  }

  /**
   * Clear all jobs from memory
   */
  clear() {
    const jobCount = this.jobs.size;
    this.jobs.clear();
    console.log(`🧹 [JobQueue] Cleared all ${jobCount} jobs from memory`);
  }
}

// Export a singleton instance
const jobQueue = new JobQueue();

// Optional: Run periodic cleanup every 30 minutes
setInterval(() => {
  jobQueue.cleanup();
}, 30 * 60 * 1000);

// PRODUCTION TODO: Add graceful shutdown handler
// This would:
// 1. Stop accepting new jobs
// 2. Wait for running jobs to complete (with timeout)
// 3. Persist pending jobs to storage
// 4. Clean up resources
//
// Example:
// process.on('SIGTERM', async () => {
//   console.log('SIGTERM received, gracefully shutting down job queue...');
//   await jobQueue.shutdown();
//   process.exit(0);
// });

module.exports = jobQueue;
