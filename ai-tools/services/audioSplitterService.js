const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');
const os = require('os');

/**
 * Audio Splitter Service
 * Handles splitting large audio files into smaller chunks for processing
 */
class AudioSplitterService {
  constructor() {
    this.maxChunkSize = 20 * 1024 * 1024; // 20MB chunks (conservative limit for Groq Whisper API)
    this.tempDir = path.join(os.tmpdir(), 'audio-splits');
  }

  /**
   * Initialize the service by creating temp directory
   */
  async initialize() {
    try {
      await fs.mkdir(this.tempDir, { recursive: true });
      console.log('Audio splitter temp directory created:', this.tempDir);
    } catch (error) {
      console.error('Failed to create temp directory:', error);
      throw error;
    }
  }

  /**
   * Check if audio file needs to be split
   * @param {Buffer} audioBuffer - Audio file buffer
   * @returns {boolean} True if file needs splitting
   */
  needsSplitting(audioBuffer) {
    return audioBuffer.length > this.maxChunkSize;
  }

  /**
   * Split audio file into smaller chunks using FFmpeg
   * @param {Buffer} audioBuffer - Original audio file buffer
   * @param {string} fileName - Original file name
   * @param {string} jobId - Job ID for tracking
   * @returns {Promise<Array>} Array of chunk file paths
   */
  async splitAudioFile(audioBuffer, fileName, jobId) {
    try {
      console.log(`[${jobId}] Splitting large audio file: ${fileName} (${Math.round(audioBuffer.length / (1024 * 1024))}MB)`);

      await this.initialize();

      // Create temporary input file
      const inputPath = path.join(this.tempDir, `${jobId}_input_${fileName}`);
      await fs.writeFile(inputPath, audioBuffer);

      // Get audio duration first
      const duration = await this.getAudioDuration(inputPath);
      console.log(`[${jobId}] Audio duration: ${duration} seconds`);

      // Calculate chunk duration (aim for ~20MB chunks - conservative Groq API limit)
      // Estimate: 1 minute of audio ≈ 1MB for typical lecture recordings
      const estimatedSizePerSecond = audioBuffer.length / duration;
      const targetChunkDuration = Math.floor(this.maxChunkSize / estimatedSizePerSecond);
      
      // Ensure minimum 5 minutes per chunk, maximum 30 minutes
      const chunkDuration = Math.max(300, Math.min(1800, targetChunkDuration));
      
      console.log(`[${jobId}] Splitting into ${chunkDuration}s chunks`);

      // Split the audio file
      const chunkPaths = await this.splitWithFFmpeg(inputPath, chunkDuration, jobId, fileName);

      // Clean up input file
      await fs.unlink(inputPath);

      console.log(`[${jobId}] Audio split into ${chunkPaths.length} chunks`);
      return chunkPaths;

    } catch (error) {
      console.error(`[${jobId}] Error splitting audio file:`, error);
      throw new Error(`Failed to split audio file: ${error.message}`);
    }
  }

  /**
   * Get audio duration using FFprobe
   * @param {string} filePath - Path to audio file
   * @returns {Promise<number>} Duration in seconds
   */
  async getAudioDuration(filePath) {
    return new Promise((resolve, reject) => {
      const ffprobe = spawn('ffprobe', [
        '-v', 'quiet',
        '-show_entries', 'format=duration',
        '-of', 'csv=p=0',
        filePath
      ]);

      let output = '';
      ffprobe.stdout.on('data', (data) => {
        output += data.toString();
      });

      ffprobe.on('close', (code) => {
        if (code === 0) {
          const duration = parseFloat(output.trim());
          resolve(duration);
        } else {
          reject(new Error('Failed to get audio duration'));
        }
      });

      ffprobe.on('error', (error) => {
        reject(new Error(`FFprobe error: ${error.message}`));
      });
    });
  }

  /**
   * Split audio using FFmpeg
   * @param {string} inputPath - Input file path
   * @param {number} chunkDuration - Duration of each chunk in seconds
   * @param {string} jobId - Job ID for tracking
   * @param {string} originalFileName - Original file name
   * @returns {Promise<Array>} Array of chunk file paths
   */
  async splitWithFFmpeg(inputPath, chunkDuration, jobId, originalFileName) {
    return new Promise((resolve, reject) => {
      const outputPattern = path.join(this.tempDir, `${jobId}_chunk_%03d_${originalFileName}`);
      
      const ffmpeg = spawn('ffmpeg', [
        '-i', inputPath,
        '-f', 'segment',
        '-segment_time', chunkDuration.toString(),
        '-c', 'copy',
        '-reset_timestamps', '1',
        outputPattern
      ]);

      let errorOutput = '';
      ffmpeg.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      ffmpeg.on('close', async (code) => {
        if (code === 0) {
          try {
            // Find all generated chunk files
            const files = await fs.readdir(this.tempDir);
            const chunkFiles = files
              .filter(file => file.startsWith(`${jobId}_chunk_`))
              .sort()
              .map(file => path.join(this.tempDir, file));

            resolve(chunkFiles);
          } catch (error) {
            reject(new Error(`Failed to read chunk files: ${error.message}`));
          }
        } else {
          reject(new Error(`FFmpeg failed with code ${code}: ${errorOutput}`));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg error: ${error.message}`));
      });
    });
  }

  /**
   * Read chunk file as buffer
   * @param {string} chunkPath - Path to chunk file
   * @returns {Promise<Buffer>} Chunk file buffer
   */
  async readChunkBuffer(chunkPath) {
    try {
      return await fs.readFile(chunkPath);
    } catch (error) {
      throw new Error(`Failed to read chunk file: ${error.message}`);
    }
  }

  /**
   * Clean up chunk files
   * @param {Array} chunkPaths - Array of chunk file paths
   * @param {string} jobId - Job ID for logging
   */
  async cleanupChunks(chunkPaths, jobId) {
    try {
      console.log(`[${jobId}] Cleaning up ${chunkPaths.length} chunk files`);
      
      for (const chunkPath of chunkPaths) {
        try {
          await fs.unlink(chunkPath);
        } catch (error) {
          console.warn(`[${jobId}] Failed to delete chunk file ${chunkPath}:`, error.message);
        }
      }
      
      console.log(`[${jobId}] Chunk cleanup completed`);
    } catch (error) {
      console.error(`[${jobId}] Error during chunk cleanup:`, error);
    }
  }

  /**
   * Combine multiple transcripts into one
   * @param {Array} transcripts - Array of transcript objects
   * @param {string} jobId - Job ID for logging
   * @returns {Object} Combined transcript
   */
  combineTranscripts(transcripts, jobId) {
    try {
      console.log(`[${jobId}] Combining ${transcripts.length} transcripts`);

      if (transcripts.length === 0) {
        throw new Error('No transcripts to combine');
      }

      if (transcripts.length === 1) {
        return transcripts[0];
      }

      // Combine text
      const combinedText = transcripts
        .map(t => t.text || '')
        .filter(text => text.trim().length > 0)
        .join(' ');

      // Calculate combined duration
      const totalDuration = transcripts.reduce((sum, t) => sum + (t.duration || 0), 0);

      // Use the language from the first transcript (they should all be the same)
      const language = transcripts[0].language || 'en';

      // Average confidence scores
      const avgConfidence = transcripts.reduce((sum, t) => sum + (t.confidence || 0), 0) / transcripts.length;

      const combined = {
        text: combinedText,
        duration: totalDuration,
        language: language,
        confidence: avgConfidence,
        chunks: transcripts.length,
        combinedAt: new Date().toISOString()
      };

      console.log(`[${jobId}] Combined transcript: ${combinedText.length} characters, ${totalDuration}s duration`);
      return combined;

    } catch (error) {
      console.error(`[${jobId}] Error combining transcripts:`, error);
      throw new Error(`Failed to combine transcripts: ${error.message}`);
    }
  }

  /**
   * Check if FFmpeg is available
   * @returns {Promise<boolean>} True if FFmpeg is available
   */
  async checkFFmpegAvailability() {
    return new Promise((resolve) => {
      const ffmpeg = spawn('ffmpeg', ['-version']);
      
      ffmpeg.on('close', (code) => {
        resolve(code === 0);
      });

      ffmpeg.on('error', () => {
        resolve(false);
      });
    });
  }
}

module.exports = new AudioSplitterService();
