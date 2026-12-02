const BaseGeminiService = require('./baseGeminiService');
const axios = require('axios');
const FormData = require('form-data');
const firebaseService = require('./firebase');
const env = require('../config/env');
const audioSplitterService = require('./audioSplitterService');

/**
 * Lecture Notes Service
 * Handles the complete pipeline for lecture note-taking:
 * 1. Audio upload and transcription via Groq Whisper API
 * 2. Text summarization using Gemini AI
 * 3. Google Drive storage integration
 */
class LectureNotesService extends BaseGeminiService {
  constructor() {
    super();
    // Groq API for Whisper transcription
    this.groqApiKey = env.GROQ_API_KEY;
    this.groqApiUrl = 'https://api.groq.com/openai/v1/audio/transcriptions';

    // Validate API key
    if (!this.groqApiKey) {
      throw new Error('GROQ_API_KEY environment variable is required');
    }

    // Override model with explicit maxOutputTokens to prevent truncation on long transcripts
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: { maxOutputTokens: 65536 }
    });

    // Gemini token limits and cost considerations
    this.maxTokensPerRequest = 30000; // Conservative limit for Gemini 1.5 Flash
    this.wordsPerToken = 0.75; // Approximate words per token
  }

  /**
   * Format elapsed time in a human-readable way
   * @param {number} startTime - Start timestamp from Date.now()
   * @returns {string} Formatted elapsed time
   */
  formatElapsed(startTime) {
    const elapsed = Date.now() - startTime;
    if (elapsed < 1000) return `${elapsed}ms`;
    if (elapsed < 60000) return `${(elapsed / 1000).toFixed(2)}s`;
    return `${Math.floor(elapsed / 60000)}m ${((elapsed % 60000) / 1000).toFixed(1)}s`;
  }

  /**
   * Process lecture audio file through the complete pipeline
   * @param {Buffer} audioBuffer - Audio file buffer
   * @param {string} fileName - Original file name
   * @param {string} courseId - Course ID for organization
   * @param {string} courseName - Course name for folder creation
   * @param {string} uid - User ID
   * @param {Function} progressCallback - Callback for progress updates
   * @returns {Promise<Object>} Complete processing result
   */
  async processLectureAudio(audioBuffer, fileName, courseId, courseName, uid, progressCallback = null) {
    const jobId = `lecture_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const pipelineStart = Date.now();

    try {
      console.log(`[${jobId}] ⏱️ PIPELINE START | Starting lecture processing pipeline`);
      
      // Update progress: Starting
      if (progressCallback) {
        progressCallback({
          jobId,
          stage: 'starting',
          progress: 0,
          message: 'Initializing lecture processing...'
        });
      }

      // Store initial job status in Firebase
      await this.updateJobStatus(uid, jobId, {
        stage: 'starting',
        progress: 0,
        courseId,
        courseName,
        fileName,
        createdAt: new Date().toISOString()
      });

      // Step 1: Transcribe audio using Whisper API
      const transcriptionStart = Date.now();
      console.log(`[${jobId}] ⏱️ TRANSCRIPTION START | +${this.formatElapsed(pipelineStart)} | Step 1: Transcribing audio`);
      if (progressCallback) {
        progressCallback({
          jobId,
          stage: 'transcribing',
          progress: 10,
          message: 'Transcribing audio...'
        });
      }

      await this.updateJobStatus(uid, jobId, {
        stage: 'transcribing',
        progress: 10
      });

      const transcriptionResult = await this.transcribeAudio(audioBuffer, fileName, jobId);

      console.log(`[${jobId}] ⏱️ TRANSCRIPTION DONE | +${this.formatElapsed(pipelineStart)} | Took: ${this.formatElapsed(transcriptionStart)} | ${transcriptionResult.text.length} chars`);

      // Step 2: Prepare basic notes metadata
      const lectureTitle = `Lecture Notes - ${fileName.replace(/\.[^/.]+$/, "")}`;
      const basicNotes = {
        title: lectureTitle,
        date: new Date().toLocaleDateString(),
        time: new Date().toLocaleTimeString(),
        metadata: {
          originalFile: fileName,
          duration: transcriptionResult.duration,
          language: transcriptionResult.language,
          transcriptionLength: transcriptionResult.text.length,
          processedAt: new Date().toISOString()
        }
        // fullTranscript and segments removed - use transcription.text and transcription.segments instead
      };

      // Update progress: Transcription complete, starting background notes generation
      if (progressCallback) {
        progressCallback({
          jobId,
          stage: 'generating',
          progress: 60,
          message: 'Transcription complete - generating notes in background...',
          notes: basicNotes
        });
      }

      await this.updateJobStatus(uid, jobId, {
        stage: 'generating',
        progress: 60,
        transcription: {
          duration: transcriptionResult.duration,
          language: transcriptionResult.language
        },
        notes: basicNotes
      });

      console.log(`[${jobId}] ⏱️ TRANSCRIPTION COMPLETE | Total: ${this.formatElapsed(pipelineStart)} | Starting background notes generation...`);

      // Step 3: Start background notes generation (don't await - let it run in background)
      this.generateNotesInBackground(uid, jobId, transcriptionResult.text, lectureTitle, pipelineStart)
        .catch(err => console.error(`[${jobId}] Background notes generation failed:`, err.message));

      return {
        success: true,
        jobId,
        transcription: transcriptionResult,
        notes: basicNotes,
        courseId,
        courseName,
        notesGenerating: true // Flag to indicate notes are being generated
      };

    } catch (error) {
      console.error(`[${jobId}] Error in lecture processing pipeline:`, error);
      
      // Update job status with error
      await this.updateJobStatus(uid, jobId, {
        stage: 'error',
        progress: 0,
        error: error.message,
        errorAt: new Date().toISOString()
      });

      if (progressCallback) {
        progressCallback({
          jobId,
          stage: 'error',
          progress: 0,
          message: `Error: ${error.message}`
        });
      }

      throw error;
    }
  }

  /**
   * Transcribe audio using RunPod Whisper API with automatic splitting for large files
   * @param {Buffer} audioBuffer - Audio file buffer
   * @param {string} fileName - Original file name
   * @param {string} jobId - Job ID for tracking
   * @returns {Promise<Object>} Transcription result
   */
  async transcribeAudio(audioBuffer, fileName, jobId) {
    try {
      console.log(`[${jobId}] Starting transcription: ${fileName} (${Math.round(audioBuffer.length / (1024 * 1024))}MB)`);

      // Check if file needs splitting (>20MB)
      if (audioSplitterService.needsSplitting(audioBuffer)) {
        console.log(`[${jobId}] File is large, splitting into chunks...`);
        return await this.transcribeWithSplitting(audioBuffer, fileName, jobId);
      } else {
        console.log(`[${jobId}] File size OK, processing as single file`);
        return await this.transcribeSingleFile(audioBuffer, fileName, jobId);
      }

    } catch (error) {
      console.error(`[${jobId}] Transcription error:`, error.message);
      throw error;
    }
  }

  /**
   * Transcribe a single audio file using Groq Whisper API
   * Includes retry logic with exponential backoff for rate limits
   * @param {Buffer} audioBuffer - Audio file buffer
   * @param {string} fileName - Original file name
   * @param {string} jobId - Job ID for tracking
   * @param {number} retryCount - Current retry attempt (internal use)
   * @returns {Promise<Object>} Transcription result
   */
  async transcribeSingleFile(audioBuffer, fileName, jobId, retryCount = 0) {
    const MAX_RETRIES = 3;
    const BASE_DELAY = 30000; // 30 seconds base delay for rate limits
    const apiCallStart = Date.now();

    try {
      console.log(`[${jobId}] ⏱️ GROQ API START | Sending ${(audioBuffer.length / 1024 / 1024).toFixed(2)}MB to Groq Whisper API${retryCount > 0 ? ` (retry ${retryCount})` : ''}`);

      // Create form data for Groq API
      const formData = new FormData();
      formData.append('file', audioBuffer, {
        filename: fileName,
        contentType: this.getAudioMimeType(fileName)
      });

      // Groq Whisper API parameters - using turbo for cost savings (64% cheaper than large-v3)
      formData.append('model', 'whisper-large-v3-turbo');
      formData.append('response_format', 'verbose_json'); // Get timestamps and segments
      formData.append('language', 'en');

      // Make request to Groq Whisper API
      const response = await axios.post(this.groqApiUrl, formData, {
        headers: {
          'Authorization': `Bearer ${this.groqApiKey}`,
          ...formData.getHeaders()
        },
        timeout: 300000, // 5 minute timeout for transcription
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      });

      // Groq API returns OpenAI-compatible format
      if (!response.data || !response.data.text) {
        throw new Error('Invalid response from Groq Whisper API');
      }

      const transcriptText = response.data.text;
      const language = response.data.language || 'en';
      const duration = response.data.duration || null;
      const segments = response.data.segments || [];

      console.log(`[${jobId}] ⏱️ GROQ API DONE | Took: ${this.formatElapsed(apiCallStart)} | ${transcriptText.length} chars | Audio duration: ${duration ? duration.toFixed(1) + 's' : 'unknown'}`);

      return {
        text: transcriptText,
        language: language,
        duration: duration,
        segments: segments,
        confidence: null, // Groq doesn't return confidence scores
        processingTime: null
      };

    } catch (error) {
      console.error(`[${jobId}] Groq Whisper API error:`, error.response?.data || error.message);

      // Handle rate limiting with retry
      if (error.response?.status === 429 && retryCount < MAX_RETRIES) {
        // Parse retry delay from error message or use exponential backoff
        let waitTime = BASE_DELAY * Math.pow(2, retryCount);

        // Try to extract suggested wait time from error message
        const errorMessage = error.response?.data?.error?.message || '';
        const waitMatch = errorMessage.match(/try again in (\d+)m(\d+\.?\d*)s/i);
        if (waitMatch) {
          waitTime = (parseInt(waitMatch[1]) * 60 + parseFloat(waitMatch[2])) * 1000;
        }

        console.log(`[${jobId}] Rate limited, waiting ${Math.round(waitTime / 1000)}s before retry ${retryCount + 1}/${MAX_RETRIES}...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));

        return this.transcribeSingleFile(audioBuffer, fileName, jobId, retryCount + 1);
      }

      if (error.response?.status === 413) {
        throw new Error('Audio file too large for transcription (max 20MB per chunk)');
      } else if (error.response?.status === 400) {
        throw new Error('Invalid audio file format');
      } else if (error.response?.status === 401) {
        throw new Error('Invalid Groq API key');
      } else if (error.response?.status === 429) {
        throw new Error('Groq API rate limit exceeded after retries, please try again later');
      } else if (error.code === 'ECONNABORTED') {
        throw new Error('Transcription timeout - audio file may be too long');
      }

      throw new Error(`Transcription failed: ${error.message}`);
    }
  }

  /**
   * Transcribe audio from a URL using Groq Whisper API
   * Uses the URL parameter which supports up to 100MB on paid tier
   * @param {string} audioUrl - URL to the audio file (Firebase Storage download URL)
   * @param {string} jobId - Job ID for tracking
   * @param {number} chunkIndex - Chunk index for logging (optional)
   * @param {number} retryCount - Current retry attempt (internal use)
   * @returns {Promise<Object>} Transcription result
   */
  /**
   * Download audio file from Firebase Storage URL
   * @param {string} firebaseUrl - Firebase Storage download URL
   * @returns {Promise<Buffer>} Audio file buffer
   */
  async downloadFromFirebaseStorage(firebaseUrl) {
    try {
      const admin = require('firebase-admin');

      // Extract the file path from the Firebase Storage URL
      // URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encodedPath}?alt=media&token={token}
      const urlObj = new URL(firebaseUrl);
      const pathMatch = urlObj.pathname.match(/\/o\/(.+)/);

      if (!pathMatch) {
        throw new Error('Invalid Firebase Storage URL format');
      }

      // Decode the path (it's URL encoded)
      const filePath = decodeURIComponent(pathMatch[1]);

      console.log(`[FirebaseDownload] Downloading from path: ${filePath}`);

      // Get the Firebase app instance (ai-tools named app)
      let app;
      try {
        app = admin.app('ai-tools');
      } catch (e) {
        // Fallback to default app if ai-tools app doesn't exist
        app = admin.app();
      }

      // Get the file from Firebase Storage using Admin SDK
      const bucket = app.storage().bucket();
      const file = bucket.file(filePath);

      // Download the file
      const [buffer] = await file.download();

      console.log(`[FirebaseDownload] Downloaded ${(buffer.length / 1024 / 1024).toFixed(2)}MB`);

      return buffer;
    } catch (error) {
      console.error('[FirebaseDownload] Error downloading from Firebase Storage:', error);
      throw new Error(`Failed to download from Firebase Storage: ${error.message}`);
    }
  }

  /**
   * Check if URL is a Firebase Storage URL
   * @param {string} url - URL to check
   * @returns {boolean} True if Firebase Storage URL
   */
  isFirebaseStorageUrl(url) {
    return url.includes('firebasestorage.googleapis.com');
  }

  /**
   * Delete files from Firebase Storage
   * @param {string[]} urls - Array of Firebase Storage URLs to delete
   * @param {string} jobId - Job ID for logging
   */
  async deleteFirebaseStorageFiles(urls, jobId) {
    try {
      const admin = require('firebase-admin');

      // Get the Firebase app instance
      let app;
      try {
        app = admin.app('ai-tools');
      } catch (e) {
        app = admin.app();
      }

      const bucket = app.storage().bucket();
      const deletePromises = [];

      for (const url of urls) {
        try {
          // Extract file path from URL
          const urlObj = new URL(url);
          const pathMatch = urlObj.pathname.match(/\/o\/(.+)/);

          if (pathMatch) {
            const filePath = decodeURIComponent(pathMatch[1]);
            console.log(`[${jobId}] Deleting: ${filePath}`);

            const file = bucket.file(filePath);
            deletePromises.push(
              file.delete().catch(err => {
                console.warn(`[${jobId}] Failed to delete ${filePath}:`, err.message);
              })
            );
          }
        } catch (err) {
          console.warn(`[${jobId}] Failed to parse URL for deletion:`, err.message);
        }
      }

      await Promise.all(deletePromises);
      console.log(`[${jobId}] Deleted ${urls.length} files from Firebase Storage`);
    } catch (error) {
      console.error(`[${jobId}] Error deleting Firebase Storage files:`, error);
      throw error;
    }
  }

  async transcribeFromUrl(audioUrl, jobId, chunkIndex = 0, retryCount = 0) {
    const MAX_RETRIES = 3;
    const BASE_DELAY = 30000;
    const apiCallStart = Date.now();

    try {
      console.log(`[${jobId}] ⏱️ GROQ URL API START | Chunk ${chunkIndex + 1}${retryCount > 0 ? ` (retry ${retryCount})` : ''}`);
      console.log(`[${jobId}] Audio URL: ${audioUrl.substring(0, 100)}...`);

      // Use Groq's URL parameter for Firebase Storage URLs (supports up to 100MB)
      const formData = new FormData();
      formData.append('model', 'whisper-large-v3-turbo');
      formData.append('url', audioUrl);
      formData.append('response_format', 'verbose_json');
      formData.append('language', 'en');

      console.log(`[${jobId}] Sending request to Groq with URL parameter...`);

      const response = await axios.post(this.groqApiUrl, formData, {
        headers: {
          'Authorization': `Bearer ${this.groqApiKey}`,
          ...formData.getHeaders()
        },
        timeout: 300000 // 5 minute timeout
      });

      if (!response.data || !response.data.text) {
        throw new Error('Invalid response from Groq Whisper API');
      }

      const transcriptText = response.data.text;
      const language = response.data.language || 'en';
      const duration = response.data.duration || null;
      const segments = response.data.segments || [];

      console.log(`[${jobId}] ⏱️ GROQ URL API DONE | Chunk ${chunkIndex + 1} | Took: ${this.formatElapsed(apiCallStart)} | ${transcriptText.length} chars | Duration: ${duration ? duration.toFixed(1) + 's' : 'unknown'}`);

      return {
        text: transcriptText,
        language: language,
        duration: duration,
        segments: segments,
        confidence: null,
        chunkIndex: chunkIndex
      };

    } catch (error) {
      console.error(`[${jobId}] ❌ Groq URL API Error:`, {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: JSON.stringify(error.response?.data),
        message: error.message,
        url: audioUrl.substring(0, 100) + '...'
      });

      // Handle rate limiting with retry
      if (error.response?.status === 429 && retryCount < MAX_RETRIES) {
        let waitTime = BASE_DELAY * Math.pow(2, retryCount);

        const errorMessage = error.response?.data?.error?.message || '';
        const waitMatch = errorMessage.match(/try again in (\d+)m(\d+\.?\d*)s/i);
        if (waitMatch) {
          waitTime = (parseInt(waitMatch[1]) * 60 + parseFloat(waitMatch[2])) * 1000;
        }

        console.log(`[${jobId}] Rate limited, waiting ${Math.round(waitTime / 1000)}s before retry ${retryCount + 1}/${MAX_RETRIES}...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));

        return this.transcribeFromUrl(audioUrl, jobId, chunkIndex, retryCount + 1);
      }

      // Check for file size limit errors in response data
      const errorData = error.response?.data;
      if (errorData) {
        const errorString = typeof errorData === 'string' ? errorData : JSON.stringify(errorData);
        if (errorString.includes('media file too large')) {
          const sizeMatch = errorString.match(/size limit: (\d+)/);
          const limitMB = sizeMatch ? Math.round(parseInt(sizeMatch[1]) / 1024 / 1024) : 25;
          throw new Error(`Audio file exceeds Groq's ${limitMB}MB limit. This appears to be the free tier limit. Upgrade to Groq Dev tier for 100MB support, or split files into smaller chunks.`);
        }
      }

      if (error.response?.status === 413) {
        throw new Error('Audio file chunk too large (using 20MB chunks, Groq free tier limit: 25MB, dev tier: 100MB)');
      } else if (error.response?.status === 400) {
        throw new Error('Invalid audio URL or format');
      } else if (error.response?.status === 401) {
        throw new Error('Invalid Groq API key');
      } else if (error.response?.status === 429) {
        throw new Error('Groq API rate limit exceeded after retries');
      }

      throw new Error(`URL transcription failed: ${error.message}`);
    }
  }

  /**
   * Process lecture audio from Firebase Storage URLs
   * For large files that were split and uploaded to Firebase Storage by the frontend
   * @param {string[]} audioUrls - Array of Firebase Storage download URLs
   * @param {string} jobId - Job ID for tracking
   * @param {string} courseId - Course ID for organization
   * @param {string} courseName - Course name
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Complete processing result
   */
  async processLectureAudioFromUrls(audioUrls, jobId, courseId, courseName, uid) {
    const pipelineStart = Date.now();
    const MAX_CONCURRENT = 2; // Process 2 URLs at a time to avoid rate limits

    try {
      console.log(`[${jobId}] ⏱️ URL PIPELINE START | Processing ${audioUrls.length} audio URLs`);

      // Store initial job status
      await this.updateJobStatus(uid, jobId, {
        stage: 'starting',
        progress: 0,
        courseId,
        courseName,
        createdAt: new Date().toISOString(),
        uploadMethod: 'firebase_storage_urls',
        chunkCount: audioUrls.length
      });

      // Update status: transcribing
      await this.updateJobStatus(uid, jobId, {
        stage: 'transcribing',
        progress: 10
      });

      // Transcribe each URL
      console.log(`[${jobId}] ⏱️ TRANSCRIPTION START | Processing ${audioUrls.length} chunks via URL`);
      const transcriptionStart = Date.now();

      const transcripts = [];

      // Process URLs in batches to avoid rate limiting
      for (let i = 0; i < audioUrls.length; i += MAX_CONCURRENT) {
        const batch = audioUrls.slice(i, i + MAX_CONCURRENT);
        const batchPromises = batch.map(async (url, batchIndex) => {
          const chunkIndex = i + batchIndex;

          // Download from Firebase Storage first
          console.log(`[${jobId}] Downloading chunk ${chunkIndex} from Firebase Storage...`);
          const audioBuffer = await this.downloadFromFirebaseStorage(url);
          console.log(`[${jobId}] Downloaded chunk ${chunkIndex}: ${(audioBuffer.length / 1024 / 1024).toFixed(2)}MB`);

          // Use transcribeAudio which handles FFmpeg splitting for large files (>20MB)
          // This is critical for non-MP3 files (WebM, M4A) that come as single large files
          const fileName = `chunk_${chunkIndex}.webm`;
          const result = await this.transcribeAudio(audioBuffer, fileName, `${jobId}_chunk_${chunkIndex}`);

          // Add chunk index for proper ordering
          return {
            ...result,
            chunkIndex: chunkIndex
          };
        });

        const batchResults = await Promise.all(batchPromises);
        transcripts.push(...batchResults);

        // Update progress
        const progress = 10 + Math.round((transcripts.length / audioUrls.length) * 40);
        await this.updateJobStatus(uid, jobId, {
          stage: 'transcribing',
          progress,
          message: `Transcribed ${transcripts.length}/${audioUrls.length} chunks`
        });

        // Small delay between batches to be nice to the API
        if (i + MAX_CONCURRENT < audioUrls.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      console.log(`[${jobId}] ⏱️ TRANSCRIPTION DONE | Took: ${this.formatElapsed(transcriptionStart)} | ${transcripts.length} chunks processed`);

      // Combine transcripts in order
      const combinedTranscript = audioSplitterService.combineTranscripts(transcripts, jobId);

      // Update status for combined transcript (text not persisted — used in-memory only)
      await this.updateJobStatus(uid, jobId, {
        stage: 'ready',
        progress: 55,
        audioUrls: audioUrls,
        transcription: {
          duration: combinedTranscript.duration,
          language: combinedTranscript.language,
          chunkCount: audioUrls.length
        }
      });

      // Generate notes in background (same as regular flow)
      console.log(`[${jobId}] ⏱️ STARTING BACKGROUND NOTES | +${this.formatElapsed(pipelineStart)}`);

      this.generateNotesInBackground(uid, jobId, combinedTranscript.text, courseName, pipelineStart)
        .catch(err => console.error(`[${jobId}] Background notes generation error:`, err));

      return {
        jobId,
        transcription: combinedTranscript,
        notes: {
          title: `Lecture Notes - ${courseName}`,
          status: 'generating'
        }
      };

    } catch (error) {
      console.error(`[${jobId}] URL pipeline error:`, error);

      await this.updateJobStatus(uid, jobId, {
        stage: 'error',
        progress: 0,
        error: error.message
      });

      throw error;
    }
    // Audio chunks are kept in Firebase Storage for playback - no cleanup needed
  }

  /**
   * Transcribe large audio file by splitting it into chunks (parallel processing)
   * @param {Buffer} audioBuffer - Audio file buffer
   * @param {string} fileName - Original file name
   * @param {string} jobId - Job ID for tracking
   * @returns {Promise<Object>} Combined transcription result
   */
  async transcribeWithSplitting(audioBuffer, fileName, jobId) {
    let chunkPaths = [];
    const MAX_CONCURRENT = 3; // Limit concurrent API calls to avoid rate limiting
    const splitStart = Date.now();

    try {
      // Check if FFmpeg is available
      const ffmpegAvailable = await audioSplitterService.checkFFmpegAvailability();
      if (!ffmpegAvailable) {
        throw new Error('FFmpeg is required for processing large audio files but is not installed');
      }

      // Split the audio file
      console.log(`[${jobId}] ⏱️ SPLIT START | Splitting ${(audioBuffer.length / 1024 / 1024).toFixed(2)}MB audio file`);
      chunkPaths = await audioSplitterService.splitAudioFile(audioBuffer, fileName, jobId);
      console.log(`[${jobId}] ⏱️ SPLIT DONE | Took: ${this.formatElapsed(splitStart)} | ${chunkPaths.length} chunks created`);

      // Process chunks in parallel batches
      const transcripts = new Array(chunkPaths.length);

      for (let batchStart = 0; batchStart < chunkPaths.length; batchStart += MAX_CONCURRENT) {
        const batchEnd = Math.min(batchStart + MAX_CONCURRENT, chunkPaths.length);
        const batchPromises = [];
        const batchStartTime = Date.now();

        console.log(`[${jobId}] ⏱️ BATCH ${Math.floor(batchStart / MAX_CONCURRENT) + 1} START | +${this.formatElapsed(splitStart)} | Chunks ${batchStart + 1}-${batchEnd}`);

        for (let i = batchStart; i < batchEnd; i++) {
          const chunkPath = chunkPaths[i];
          const chunkFileName = `chunk_${i + 1}_${fileName}`;
          const chunkIndex = i;

          // Create promise for this chunk
          const chunkPromise = (async () => {
            try {
              const chunkBuffer = await audioSplitterService.readChunkBuffer(chunkPath);
              const chunkTranscript = await this.transcribeSingleFile(chunkBuffer, chunkFileName, `${jobId}_chunk_${chunkIndex + 1}`);
              console.log(`[${jobId}] Chunk ${chunkIndex + 1} transcribed: ${chunkTranscript.text.length} characters`);
              return { index: chunkIndex, transcript: chunkTranscript };
            } catch (chunkError) {
              console.error(`[${jobId}] Failed to transcribe chunk ${chunkIndex + 1}:`, chunkError.message);
              return {
                index: chunkIndex,
                transcript: {
                  text: `[Transcription failed for chunk ${chunkIndex + 1}: ${chunkError.message}]`,
                  duration: 0,
                  language: 'en',
                  confidence: 0
                }
              };
            }
          })();

          batchPromises.push(chunkPromise);
        }

        // Wait for all chunks in this batch to complete
        const batchResults = await Promise.all(batchPromises);

        // Store results in correct order
        for (const result of batchResults) {
          transcripts[result.index] = result.transcript;
        }

        console.log(`[${jobId}] ⏱️ BATCH ${Math.floor(batchStart / MAX_CONCURRENT) + 1} DONE | Took: ${this.formatElapsed(batchStartTime)} | ${batchResults.length} chunks completed`);
      }

      // Combine all transcripts (already in correct order)
      const combinedTranscript = audioSplitterService.combineTranscripts(transcripts, jobId);

      console.log(`[${jobId}] ⏱️ SPLIT TRANSCRIPTION COMPLETE | Total: ${this.formatElapsed(splitStart)} | ${combinedTranscript.text.length} chars | ${combinedTranscript.duration}s audio`);

      return combinedTranscript;

    } catch (error) {
      console.error(`[${jobId}] Error in split transcription:`, error);
      throw new Error(`Failed to transcribe large audio file: ${error.message}`);
    } finally {
      // Clean up chunk files
      if (chunkPaths.length > 0) {
        await audioSplitterService.cleanupChunks(chunkPaths, jobId);
      }
    }
  }

  /**
   * Summarize transcript using Gemini AI with chunking for long content
   * @param {string} transcript - Full transcript text
   * @param {string} jobId - Job ID for tracking
   * @param {string} userId - User ID for logging
   * @returns {Promise<Object>} Summary result
   */
  async summarizeTranscript(transcript, jobId, userId = 'anonymous') {
    try {
      console.log(`[${jobId}] Starting transcript summarization: ${transcript.length} characters`);

      // Estimate token count (rough approximation)
      const estimatedTokens = Math.ceil(transcript.split(' ').length / this.wordsPerToken);
      console.log(`[${jobId}] Estimated tokens: ${estimatedTokens}`);

      if (estimatedTokens <= this.maxTokensPerRequest) {
        // Process in single request
        return await this.summarizeSingleChunk(transcript, jobId, userId);
      } else {
        // Process in chunks
        return await this.summarizeInChunks(transcript, jobId, userId);
      }

    } catch (error) {
      console.error(`[${jobId}] Error in transcript summarization:`, error);
      throw new Error(`Summarization failed: ${error.message}`);
    }
  }

  /**
   * Summarize transcript in a single Gemini request
   * @param {string} transcript - Transcript text
   * @param {string} jobId - Job ID for logging
   * @param {string} userId - User ID for tracking
   * @returns {Promise<Object>} Summary result
   */
  async summarizeSingleChunk(transcript, jobId, userId = 'anonymous') {
    const prompt = this.createLectureSummaryPrompt(transcript);
    const geminiStart = Date.now();

    console.log(`[${jobId}] ⏱️ GEMINI API START | Sending ${transcript.length} chars to Gemini AI (single chunk)`);
    const text = await this.generateContent(prompt, { jobId, chunkType: 'single' }, userId, 'lecture-notes-summary');
    console.log(`[${jobId}] ⏱️ GEMINI API DONE | Took: ${this.formatElapsed(geminiStart)} | Response: ${text.length} chars`);

    return this.parseSummaryResponse(text);
  }

  /**
   * Summarize transcript in multiple chunks for long content
   * @param {string} transcript - Full transcript text
   * @param {string} jobId - Job ID for logging
   * @param {string} userId - User ID for tracking
   * @returns {Promise<Object>} Combined summary result
   */
  async summarizeInChunks(transcript, jobId, userId = 'anonymous') {
    console.log(`[${jobId}] Processing transcript in chunks due to length`);

    // Split transcript into chunks based on sentences/paragraphs
    const chunks = this.splitTranscriptIntoChunks(transcript);
    console.log(`[${jobId}] Split into ${chunks.length} chunks`);

    const chunkSummaries = [];

    // Process each chunk
    for (let i = 0; i < chunks.length; i++) {
      console.log(`[${jobId}] Processing chunk ${i + 1}/${chunks.length}`);

      const chunkPrompt = this.createChunkSummaryPrompt(chunks[i], i + 1, chunks.length);
      const text = await this.generateContent(chunkPrompt, {
        jobId,
        chunkType: 'multi',
        chunkIndex: i + 1,
        totalChunks: chunks.length
      }, userId, 'lecture-notes-chunk');

      chunkSummaries.push({
        chunkIndex: i + 1,
        summary: text.trim()
      });

      // Small delay to avoid rate limiting
      if (i < chunks.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // Combine chunk summaries into final summary
    console.log(`[${jobId}] Combining chunk summaries into final summary`);
    const finalSummary = await this.combineSummaries(chunkSummaries, jobId, userId);

    return finalSummary;
  }

  /**
   * Split transcript into manageable chunks
   * @param {string} transcript - Full transcript
   * @returns {Array<string>} Array of transcript chunks
   */
  splitTranscriptIntoChunks(transcript) {
    const maxWordsPerChunk = Math.floor(this.maxTokensPerRequest * this.wordsPerToken * 0.8); // Leave room for prompt
    const words = transcript.split(' ');
    const chunks = [];

    for (let i = 0; i < words.length; i += maxWordsPerChunk) {
      const chunk = words.slice(i, i + maxWordsPerChunk).join(' ');
      chunks.push(chunk);
    }

    return chunks;
  }

  /**
   * Combine multiple chunk summaries into a final comprehensive summary
   * @param {Array} chunkSummaries - Array of chunk summary objects
   * @param {string} jobId - Job ID for tracking
   * @param {string} userId - User ID for logging
   * @returns {Promise<Object>} Final combined summary
   */
  async combineSummaries(chunkSummaries, jobId, userId = 'anonymous') {
    const combinedText = chunkSummaries.map(cs => cs.summary).join('\n\n');
    const prompt = this.createFinalSummaryPrompt(combinedText);

    console.log(`[${jobId}] Creating final combined summary`);
    const text = await this.generateContent(prompt, {
      jobId,
      chunkType: 'final-combine',
      chunkCount: chunkSummaries.length
    }, userId, 'lecture-notes-combine');

    return this.parseSummaryResponse(text);
  }

  /**
   * Create prompt for single-chunk lecture summarization
   * Uses pedagogically-informed prompting for better note quality
   * @param {string} transcript - Lecture transcript
   * @returns {string} Formatted prompt
   */
  createLectureSummaryPrompt(transcript) {
    return `You are an expert educator and learning scientist. Your task is to transform this lecture transcript into exceptional study notes that maximize learning and retention.

IMPORTANT: Do NOT simply extract text or search for keywords. Instead:
1. First, deeply understand the lecture's content, structure, and pedagogical goals
2. Identify what concepts are foundationally important vs. supporting details
3. Recognize the instructor's teaching strategy and key emphases
4. Think about what a student needs to understand, not just remember

TRANSCRIPT:
${transcript}

Create comprehensive lecture notes with the following structure:

---

## 📋 TL;DR (2-3 sentences max)
Capture the essential takeaway that someone should remember even if they forget everything else.

---

## 🎯 Core Thesis & Learning Objectives
- What is the central argument or main point the instructor is making?
- What should students be able to understand or do after this lecture?
- How does this connect to the broader subject?

---

## 💡 Key Concepts & Ideas
For each major concept (identify 3-7 based on importance, not frequency):
- **[Concept Name]**: Explain in your own words what this means and WHY it matters
- Include the relationship between concepts when relevant

Focus on conceptual understanding. A "key concept" is something that:
- Is foundational to understanding other material
- Represents a significant idea the instructor emphasized
- Would appear on an exam or be essential for future learning

---

## 📚 Essential Vocabulary
List terms that are crucial for understanding this material. For each term:
- **[Term]**: Definition in plain language + context of how it's used in this lecture

Only include terms that are genuinely important - not every technical word mentioned.

---

## 🔍 Detailed Notes
Organize the lecture content logically (this may differ from the order presented):
- Use hierarchical structure (main points → supporting details → examples)
- Include specific examples, data, or evidence the instructor provided
- Note any diagrams, processes, or frameworks described
- Highlight cause-effect relationships and comparisons

---

## ⚡ Key Insights & Connections
- What surprising or counterintuitive points were made?
- How does this material connect to other topics or real-world applications?
- What are the implications or significance of the main ideas?

---

## ❓ Study Questions
Generate 5-7 questions that test genuine understanding (not just recall):
1. Include both factual and conceptual questions
2. Add 1-2 application questions ("How would you apply X to...?")
3. Include at least one question about relationships between concepts

---

## 📝 Summary for Review
A condensed version (bullet points) that captures the must-know information for exam prep.

---

Remember: Great notes help students UNDERSTAND, not just remember. Prioritize clarity and insight over completeness.`;
  }

  /**
   * Create prompt for chunk summarization
   * @param {string} chunk - Transcript chunk
   * @param {number} chunkIndex - Current chunk number
   * @param {number} totalChunks - Total number of chunks
   * @returns {string} Formatted prompt
   */
  createChunkSummaryPrompt(chunk, chunkIndex, totalChunks) {
    return `You are an expert educator analyzing section ${chunkIndex} of ${totalChunks} from a lecture transcript.

Your goal is to extract the pedagogically important content - focus on UNDERSTANDING what's being taught, not just listing what's mentioned.

TRANSCRIPT SECTION ${chunkIndex}/${totalChunks}:
${chunk}

Analyze this section and provide:

**Main Ideas in This Section:**
- What are the 2-4 most important concepts or points made here?
- Why do these matter in the context of the lecture?

**Key Terms Introduced:**
- List any important vocabulary with brief definitions
- Only include terms that are conceptually significant

**Supporting Details:**
- Important examples, evidence, or data mentioned
- Processes, frameworks, or relationships explained

**Notable Quotes or Emphases:**
- Any statements where the instructor emphasized importance
- Memorable examples or analogies used

**Questions This Section Might Answer:**
- What questions could be asked about this material?

Keep the summary focused on what a student NEEDS to understand, not everything that was said. Preserve enough detail that this can be combined with other sections into complete notes.`;
  }

  /**
   * Create prompt for combining chunk summaries
   * @param {string} combinedSummaries - All chunk summaries combined
   * @returns {string} Formatted prompt
   */
  createFinalSummaryPrompt(combinedSummaries) {
    return `You are an expert educator creating final lecture notes from multiple section summaries. Your task is to synthesize these into exceptional, unified study notes.

SECTION SUMMARIES TO COMBINE:
${combinedSummaries}

Now create comprehensive, unified lecture notes. Do NOT just concatenate the sections - truly synthesize them:

1. Identify the overarching narrative and main thesis of the entire lecture
2. Recognize how concepts build on each other across sections
3. Eliminate redundancy while preserving important details
4. Organize logically (which may differ from the original order)

Create notes with this structure:

---

## 📋 TL;DR (2-3 sentences max)
The essential takeaway from the entire lecture.

---

## 🎯 Core Thesis & Learning Objectives
- Central argument or main point of the lecture
- What students should understand after this lecture
- Connection to broader subject

---

## 💡 Key Concepts & Ideas
Identify the 5-10 most important concepts from the ENTIRE lecture:
- **[Concept]**: What it means and why it matters
- Show how concepts relate to each other

---

## 📚 Essential Vocabulary
All important terms from the lecture with plain-language definitions.

---

## 🔍 Detailed Notes
Comprehensive notes organized by topic/theme, not by section:
- Hierarchical structure (main points → details → examples)
- Include all important examples and evidence
- Show cause-effect relationships and comparisons

---

## ⚡ Key Insights & Connections
- Surprising or counterintuitive points
- Real-world applications
- Connections between topics

---

## ❓ Study Questions
7-10 questions covering the entire lecture:
- Mix of factual and conceptual
- Application questions
- Questions about relationships between concepts

---

## 📝 Summary for Review
Bullet-point summary of must-know information for exam prep.

---

Create notes that tell a coherent story, not a collection of fragments. Help students UNDERSTAND the material.`;
  }

  /**
   * Parse Gemini AI summary response into structured format
   * @param {string} text - Raw response text
   * @returns {Object} Parsed summary object
   */
  parseSummaryResponse(text) {
    return {
      summary: text.trim(),
      sections: this.extractSections(text),
      wordCount: text.trim().split(/\s+/).length,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Extract sections from summary text
   * @param {string} text - Summary text
   * @returns {Object} Sections object
   */
  extractSections(text) {
    const sections = {};
    const sectionRegex = /\*\*(.*?)\*\*\s*\n([\s\S]*?)(?=\n\*\*|$)/g;
    let match;

    while ((match = sectionRegex.exec(text)) !== null) {
      const sectionName = match[1].trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
      const sectionContent = match[2].trim();
      sections[sectionName] = sectionContent;
    }

    return sections;
  }

  /**
   * Format final lecture notes document
   * @param {Object} transcriptionResult - Transcription data
   * @param {Object} summaryResult - Summary data
   * @param {string} fileName - Original file name
   * @returns {Object} Formatted lecture notes
   */
  formatLectureNotes(transcriptionResult, summaryResult, fileName) {
    const date = new Date().toLocaleDateString();
    const time = new Date().toLocaleTimeString();

    return {
      title: `Lecture Notes - ${fileName.replace(/\.[^/.]+$/, "")}`,
      date: date,
      time: time,
      metadata: {
        originalFile: fileName,
        duration: transcriptionResult.duration,
        language: transcriptionResult.language,
        confidence: transcriptionResult.confidence,
        transcriptionLength: transcriptionResult.text.length,
        summaryLength: summaryResult.summary.length,
        processedAt: new Date().toISOString()
      },
      summary: summaryResult.summary,
      sections: summaryResult.sections
      // fullTranscript and segments removed - use transcription.text and transcription.segments instead
    };
  }

  /**
   * Update job status in Firebase
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {Object} statusUpdate - Status update data
   */
  async updateJobStatus(uid, jobId, statusUpdate) {
    try {
      await firebaseService.updateLectureJobStatus(uid, jobId, {
        ...statusUpdate,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error(`Error updating job status for ${jobId}:`, error);
      // Don't throw error to avoid breaking the main pipeline
    }
  }

  /**
   * Get job status from Firebase
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Job status
   */
  async getJobStatus(uid, jobId) {
    try {
      return await firebaseService.getLectureJobStatus(uid, jobId);
    } catch (error) {
      console.error(`Error getting job status for ${jobId}:`, error);
      return null;
    }
  }

  /**
   * Store a partial transcript for a lecture chunk
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {number} chunkIndex - Chunk index
   * @param {Object} transcriptData - Transcript data (text, duration, language, etc.)
   */
  async storePartialTranscript(uid, jobId, chunkIndex, transcriptData) {
    try {
      await firebaseService.storePartialTranscript(uid, jobId, chunkIndex, transcriptData);
      console.log(`[PartialTranscript] Stored chunk ${chunkIndex} for job ${jobId}`);
    } catch (error) {
      console.error(`[PartialTranscript] Error storing chunk ${chunkIndex}:`, error);
      throw error;
    }
  }

  /**
   * Combine partial transcripts and finalize the lecture job
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID
   * @param {string} courseId - Course ID
   * @param {string} courseName - Course name
   * @param {string} lectureTitle - Lecture title
   */
  async combineAndFinalizeTranscripts(uid, jobId, courseId, courseName, lectureTitle) {
    const combineStart = Date.now();

    try {
      console.log(`[CombineTranscripts] Starting for job ${jobId}`);

      // Retrieve all partial transcripts from Firebase
      const partialTranscripts = await firebaseService.getPartialTranscripts(uid, jobId);

      if (!partialTranscripts || partialTranscripts.length === 0) {
        throw new Error('No partial transcripts found for this job');
      }

      // Sort by chunk index to ensure correct order
      partialTranscripts.sort((a, b) => a.chunkIndex - b.chunkIndex);

      // Combine transcripts
      const combinedText = partialTranscripts.map(t => t.text).join(' ');
      const totalDuration = partialTranscripts.reduce((sum, t) => sum + (t.duration || 0), 0);
      const language = partialTranscripts[0]?.language || 'en';
      const audioUrls = partialTranscripts
        .filter(t => t.audioUrl)
        .sort((a, b) => a.chunkIndex - b.chunkIndex)
        .map(t => t.audioUrl);

      console.log(`[CombineTranscripts] Combined ${partialTranscripts.length} chunks: ${combinedText.length} chars, ${totalDuration}s`);

      // Update job status (transcript text kept temporarily for getCombinedTranscript call, cleaned up after notes generation)
      await this.updateJobStatus(uid, jobId, {
        stage: 'ready',
        progress: 100,
        audioUrls: audioUrls,
        transcription: {
          text: combinedText,
          duration: totalDuration,
          language: language,
          chunkCount: partialTranscripts.length
        },
        metadata: {
          courseId,
          courseName,
          lectureTitle,
          processedAt: new Date().toISOString()
        }
      });

      // Start background notes generation (will clean up transcript text when done)
      this.generateNotesInBackground(uid, jobId, combinedText, lectureTitle, combineStart)
        .catch(err => console.error(`[${jobId}] Background notes generation failed:`, err.message));

      console.log(`[CombineTranscripts] Complete in ${this.formatElapsed(combineStart)}`);

      return {
        transcript: combinedText,
        duration: totalDuration,
        language: language,
        chunkCount: partialTranscripts.length,
        audioUrls: audioUrls
      };

    } catch (error) {
      console.error(`[CombineTranscripts] Error:`, error);
      await this.updateJobStatus(uid, jobId, {
        stage: 'error',
        progress: 0,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Save lecture notes to Google Drive
   * @param {string} uid - User ID
   * @param {Object} lectureNotes - Formatted lecture notes
   * @param {string} courseId - Course ID
   * @param {string} courseName - Course name
   * @returns {Promise<Object>} Save result
   */
  async saveToGoogleDrive(uid, lectureNotes, courseId, courseName) {
    try {
      console.log(`Saving lecture notes to Google Drive for course: ${courseName}`);

      // Create a temporary Firebase token for internal service communication
      // For now, we'll use the uid directly and modify the expressjs-backend to handle this
      const backendUrl = process.env.EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await axios.post(`${backendUrl}/api/google/docs/lecture-notes`, {
        lectureNotes,
        courseId,
        courseName
      }, {
        headers: {
          'Authorization': `Bearer ${uid}`, // Pass uid as auth token for internal service
          'Content-Type': 'application/json',
          'X-Internal-Service': 'ai-tools' // Add header to identify internal service call
        }
      });

      if (!response.data || !response.data.success) {
        throw new Error('Failed to save to Google Drive');
      }

      console.log('Lecture notes saved to Google Drive successfully:', response.data.documentId);

      return response.data;
    } catch (error) {
      console.error('Error saving to Google Drive:', error);

      if (error.response?.status === 401) {
        throw new Error('Google Drive authentication required. Please connect your Google account.');
      } else if (error.response?.status === 403) {
        throw new Error('Google Drive access denied. Please check your permissions.');
      }

      throw new Error(`Failed to save to Google Drive: ${error.message}`);
    }
  }

  /**
   * Get appropriate MIME type for audio file
   * @param {string} fileName - File name
   * @returns {string} MIME type
   */
  getAudioMimeType(fileName) {
    const ext = fileName.toLowerCase().split('.').pop();
    const mimeTypes = {
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'm4a': 'audio/mp4',
      'flac': 'audio/flac',
      'ogg': 'audio/ogg',
      'aac': 'audio/aac',
      'wma': 'audio/x-ms-wma',
      'webm': 'audio/webm'
    };
    return mimeTypes[ext] || 'audio/mpeg';
  }

  /**
   * Validate audio file
   * @param {Object} file - Multer file object
   * @throws {Error} If file is invalid
   */
  validateAudioFile(file) {
    if (!file) {
      throw new Error('No audio file provided');
    }

    const allowedTypes = [
      'audio/mpeg', 'audio/mp3',           // MP3
      'audio/wav', 'audio/wave', 'audio/x-wav',  // WAV variants
      'audio/mp4', 'audio/m4a', 'audio/x-m4a',   // M4A/MP4 variants
      'audio/flac', 'audio/x-flac',        // FLAC variants
      'audio/ogg', 'audio/vorbis',         // OGG variants
      'audio/aac', 'audio/x-aac',          // AAC variants
      'audio/x-ms-wma', 'audio/wma',       // WMA variants
      'audio/webm'                         // WebM
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      throw new Error(`Unsupported audio format: ${file.mimetype}`);
    }

    // No size limit here - files >20MB will be automatically split by audioSplitterService
    // Upper limit of 500MB is enforced by multer middleware
    console.log(`Audio file validated: ${Math.round(file.size / (1024 * 1024))}MB - ${file.size > 20 * 1024 * 1024 ? 'will be split into chunks' : 'single file processing'}`);
  }

  /**
   * Generate notes in background after transcription completes
   * Updates Firebase with progress and final notes
   * @param {string} uid - User ID
   * @param {string} jobId - Job ID for tracking
   * @param {string} transcript - Transcript text
   * @param {string} title - Lecture title
   * @param {number} pipelineStart - Pipeline start time for logging
   */
  async generateNotesInBackground(uid, jobId, transcript, title, pipelineStart) {
    const bgStart = Date.now();
    console.log(`[${jobId}] ⏱️ BACKGROUND NOTES START | +${this.formatElapsed(pipelineStart)} | Starting AI notes generation`);

    try {
      // Update status to show notes are being generated
      await this.updateJobStatus(uid, jobId, {
        stage: 'generating',
        progress: 70,
        notesStatus: 'generating'
      });

      // Generate the structured notes
      const notes = await this.generateStructuredNotes(transcript, title, {
        maxKeyPoints: 12,
        summaryLength: 'comprehensive',
        includeQuestions: true
      });

      // Update job status (notes stored only in lectureNotes collection to avoid duplication)
      await this.updateJobStatus(uid, jobId, {
        stage: 'ready',
        progress: 100,
        notesStatus: 'completed'
      });

      // Save generated notes to lectureNotes collection (single source of truth)
      try {
        const firebaseService = require('./firebase');
        await firebaseService.saveLectureNotesMetadata(uid, {
          id: jobId,
          generatedNotes: notes,
          status: 'completed',
          notesGeneratedAt: new Date().toISOString()
        });
        console.log(`[${jobId}] ⏱️ Saved generated notes to lectureNotes collection`);
      } catch (saveError) {
        console.warn(`[${jobId}] ⚠️ Failed to save generated notes to lectureNotes:`, saveError.message);
      }

      // Clean up transcription text from job (no longer needed after notes generated)
      try {
        const firebaseService = require('./firebase');
        await firebaseService.clearTranscriptionText(uid, jobId);
        await firebaseService.deletePartialTranscripts(uid, jobId);
        console.log(`[${jobId}] Cleaned up transcription data from job`);
      } catch (cleanupError) {
        console.warn(`[${jobId}] ⚠️ Failed to clean up transcription data:`, cleanupError.message);
      }

      console.log(`[${jobId}] ⏱️ BACKGROUND NOTES DONE | +${this.formatElapsed(pipelineStart)} | Took: ${this.formatElapsed(bgStart)} | Notes ready`);
      return notes;

    } catch (error) {
      console.error(`[${jobId}] ⏱️ BACKGROUND NOTES ERROR | +${this.formatElapsed(pipelineStart)} | ${error.message}`);

      // Update job with error status but don't fail - user can still manually generate
      await this.updateJobStatus(uid, jobId, {
        stage: 'ready',
        progress: 90,
        notesStatus: 'failed',
        notesError: error.message
      });

      throw error;
    }
  }

  /**
   * Generate structured lecture notes from transcript using AI
   * @param {string} transcript - Raw transcript text
   * @param {string} title - Lecture title
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Structured lecture notes
   */
  async generateStructuredNotes(transcript, title, options = {}) {
    const notesGenStart = Date.now();
    try {
      console.log(`⏱️ NOTES GEN START | Title: "${title}" | Transcript: ${transcript.length} chars`);

      // Check if Gemini API key is available
      if (!process.env.GEMINI_API_KEY) {
        console.warn('⚠️  FALLBACK TRIGGERED: GEMINI_API_KEY not found in environment');
        throw new Error('Gemini API key not configured');
      }

      // Prepare the prompt for Gemini
      const prompt = this.buildNotesGenerationPrompt(transcript, title, options);
      console.log(`⏱️ PROMPT BUILT | +${this.formatElapsed(notesGenStart)} | Prompt: ${prompt.length} chars`);

      // Generate notes using Gemini
      const geminiStart = Date.now();
      console.log(`⏱️ GEMINI API START (structured notes) | +${this.formatElapsed(notesGenStart)}`);
      const response = await this.generateContent(prompt);
      console.log(`⏱️ GEMINI API DONE (structured notes) | Took: ${this.formatElapsed(geminiStart)} | Response: ${response?.length || 0} chars`);

      // Parse the response
      const parseStart = Date.now();
      const notes = this.parseNotesResponse(response, title, options);
      console.log(`⏱️ PARSING DONE | Took: ${this.formatElapsed(parseStart)} | Key points: ${notes.keyPoints?.length || 0}`);

      console.log(`⏱️ NOTES GEN COMPLETE | Total: ${this.formatElapsed(notesGenStart)} | Gemini: ${this.formatElapsed(geminiStart)}`);
      return notes;

    } catch (error) {
      console.error('⚠️  FALLBACK TRIGGERED: Error generating structured notes with Gemini AI:', error);
      console.log('🔄 Falling back to basic notes generation...');
      console.log('❌ Original error details:', {
        message: error.message,
        stack: error.stack?.split('\n')[0],
        name: error.name
      });

      // Fallback to basic notes generation if Gemini fails
      try {
        console.log('🔧 Attempting fallback notes generation...');
        const fallbackNotes = this.generateBasicNotesFromTranscript(transcript, title, options);
        console.log('✅ Fallback notes generated successfully');

        const finalFallbackNotes = {
          ...fallbackNotes,
          generatedBy: 'Fallback (Gemini AI unavailable)',
          error: `AI generation failed: ${error.message}`
        };

        return finalFallbackNotes;
      } catch (fallbackError) {
        console.error('❌ Fallback notes generation also failed:', fallbackError);
        throw new Error(`Failed to generate lecture notes: ${error.message}. Fallback also failed: ${fallbackError.message}`);
      }
    }
  }

  /**
   * Build the prompt for Gemini to generate lecture notes
   * @param {string} transcript - Raw transcript text
   * @param {string} title - Lecture title
   * @param {Object} options - Generation options
   * @returns {string} Formatted prompt
   */
  buildNotesGenerationPrompt(transcript, title, options) {
    const maxKeyPoints = options.maxKeyPoints || 12;
    const summaryLength = options.summaryLength || 'comprehensive';
    const includeQuestions = options.includeQuestions !== false; // Default to true
    const needsTitleGeneration = !title || title.trim() === '' || title === 'Lecture Notes' || title.includes('Lecture Notes -');

    return `# Expert Educator Lecture Notes Generator

You are an expert educator and learning scientist transforming this lecture into study materials that help students truly UNDERSTAND the content - not just memorize facts.

## CRITICAL INSTRUCTION
Do NOT simply extract text or search for keywords. Instead:
1. First, deeply UNDERSTAND the lecture's content, structure, and pedagogical goals
2. Identify what concepts are FOUNDATIONALLY IMPORTANT vs. supporting details
3. Think about what a student needs to UNDERSTAND, not just remember
4. Focus on the WHY behind concepts, not just the WHAT

## Input
- **Title:** ${title || 'Generate based on content'}
- **Generate Title:** ${needsTitleGeneration}
- **Transcript:** ${transcript}
- **Summary Length:** ${summaryLength}
- **Max Key Points:** ${maxKeyPoints}

## Your Approach

### Step 1: Understand Before Extracting
Before writing anything, ask yourself:
- What is the instructor's main argument or thesis?
- What concepts are foundational (students can't understand the rest without these)?
- What would appear on an exam?
- What connections exist between ideas?

### Step 2: Identify What Matters
A concept is "key" if it:
- Is foundational to understanding other material
- Was emphasized or repeated by the instructor
- Represents a significant idea, not just a mentioned fact
- Would be essential for future learning in this subject

A term needs definition only if:
- It's genuinely technical or specialized
- Understanding it is necessary to grasp the main ideas
- It's used throughout the lecture in important ways

### Step 3: Generate Understanding-Focused Notes
For each key point, explain:
- What the concept IS (clear explanation)
- WHY it matters (significance)
- HOW it connects to other ideas

## Output Format

Return ONLY valid JSON:

{
  ${needsTitleGeneration ? '"title": "Clear, descriptive title capturing the main topic",' : ''}
  "tldr": "2-3 sentence essential takeaway - what should someone remember even if they forget everything else?",
  "contentAnalysis": {
    "subjectArea": "Academic discipline",
    "contentType": "conceptual/procedural/factual/analytical",
    "complexityLevel": "basic/intermediate/advanced",
    "mainThesis": "The central argument or point of this lecture in one sentence",
    "selectedSections": ["keyPoints", "definitions", "examples", "studyQuestions", "insights"]
  },
  "summary": "Comprehensive overview focusing on the main ideas and their significance. Explain what the lecture argues, why it matters, and how the pieces fit together. Include specific details but organize them around understanding, not just listing. ${summaryLength === 'brief' ? '150+ words' : summaryLength === 'detailed' ? '300+ words' : '400+ words'}",
  "keyPoints": [
    "Each key point should explain a foundational concept: what it is, why it matters, and how it connects to other ideas. 2-3 substantive sentences focusing on UNDERSTANDING, not just facts. Limit to ${maxKeyPoints} most important concepts based on pedagogical importance, not frequency of mention."
  ],
  "definitions": [
    {
      "term": "Only genuinely important terms",
      "definition": "Plain-language explanation + why this term matters + how it's used in this context"
    }
  ],
  "examples": [
    {
      "title": "Example name or description",
      "description": "What the example illustrates with specific details",
      "significance": "Why this example matters - what concept does it clarify? What insight does it provide?"
    }
  ],
  "insights": [
    {
      "insight": "Surprising, counterintuitive, or particularly important point",
      "significance": "Why this matters or how it changes understanding"
    }
  ],
  "connections": [
    {
      "concepts": ["Concept A", "Concept B"],
      "relationship": "How these concepts relate to each other"
    }
  ],
  "studyQuestions": [
    "Conceptual question testing understanding (not just recall): 'Why does X lead to Y?'",
    "Application question: 'How would you apply X to a new situation?'",
    "Relationship question: 'What is the connection between X and Y?'",
    "Analysis question: 'What would happen if X were different?'",
    "5-8 questions total, focusing on understanding over memorization"
  ],
  "quickReview": [
    "Bullet point 1: Most important takeaway",
    "Bullet point 2: Second most important",
    "Bullet point 3: Third most important",
    "4-6 bullet points maximum - only the must-know information for exam prep"
  ],
  "topics": ["Main topic areas covered"]
}

## Quality Standards

**Focus on Understanding:**
- Every key point should help students UNDERSTAND, not just remember
- Explain the WHY behind facts and concepts
- Show relationships between ideas
- Include specific details that illuminate concepts (not random facts)

**Be Selective:**
- Not every mentioned term needs a definition - only genuinely important ones
- Not every fact is a key point - only foundationally important concepts
- Quality over quantity - fewer excellent points beat many mediocre ones

**Study Questions Must Test Understanding:**
- ❌ Bad: "What year did X happen?" (pure recall)
- ✅ Good: "Why did X lead to Y?" (tests understanding)
- ✅ Good: "How would the outcome differ if Z?" (tests analysis)
- ✅ Good: "Apply concept X to situation Y" (tests application)

**Examples of Good vs. Bad Notes:**

❌ BAD (extraction): "The professor mentioned mitosis, meiosis, and cell division."
✅ GOOD (understanding): "Mitosis creates identical copies (for growth/repair) while meiosis creates genetic diversity (for reproduction) - this distinction explains why organisms can both maintain stability AND evolve."

❌ BAD (listing): "Factors include: inflation, unemployment, GDP."
✅ GOOD (connecting): "Inflation and unemployment often move inversely (Phillips Curve), which creates a policy dilemma - fixing one can worsen the other."

## Final Reminder

Output ONLY valid JSON. Help students UNDERSTAND, don't just list what was said.`;
  }

  /**
   * Parse the Gemini responsej into structured notes
   * @param {string} response - Raw Gemini response
   * @param {string} title - Lecture title
   * @param {Object} options - Generation options
   * @returns {Object} Parsed lecture notes
   */
  parseNotesResponse(response, title, options) {
    try {
      console.log('🔍 Parsing Gemini AI response, length:', response.length);

      // Clean the response - remove any text before/after JSON
      let cleanResponse = response.trim();

      // Check if response contains JSON within markdown code blocks
      const codeBlockMatch = cleanResponse.match(/```json\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        console.log('📦 Found JSON in markdown code block, extracting...');
        cleanResponse = codeBlockMatch[1].trim();
      } else {
        // Find JSON object boundaries
        const jsonStart = cleanResponse.indexOf('{');
        const jsonEnd = cleanResponse.lastIndexOf('}');

        if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
          cleanResponse = cleanResponse.substring(jsonStart, jsonEnd + 1);
        }
      }

      console.log('🧹 Cleaned response preview:', cleanResponse.substring(0, 200) + '...');

      // Try to parse as JSON, with repair attempts on failure
      let parsed;
      try {
        parsed = JSON.parse(cleanResponse);
      } catch (firstError) {
        console.warn('⚠️  Initial JSON.parse failed, attempting repair:', firstError.message);
        parsed = this._repairAndParseJSON(cleanResponse, firstError);
      }
      console.log('✅ Successfully parsed JSON response');

      // Build the response with adaptive sections
      const noteResponse = {
        title: parsed.title || title || 'Lecture Notes', // Use AI-generated title if available, otherwise fallback
        tldr: parsed.tldr || null, // Add TLDR field
        summary: parsed.summary || 'Summary not available',
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        studyQuestions: Array.isArray(parsed.studyQuestions) ? parsed.studyQuestions : [],
        topics: Array.isArray(parsed.topics) ? parsed.topics : [],
        timestamp: new Date().toISOString(),
        generatedBy: 'Gemini AI (Adaptive)',
        contentAnalysis: parsed.contentAnalysis || {
          subjectArea: 'General',
          contentType: 'Mixed',
          selectedSections: ['keyPoints', 'summary']
        }
      };

      // Add the detailed notes as a formatted string for display
      if (parsed.detailedNotes || Object.keys(parsed).length > 5) {
        noteResponse.detailedNotes = JSON.stringify(parsed, null, 2);
      }

      // Add adaptive sections only if they contain content
      if (Array.isArray(parsed.definitions) && parsed.definitions.length > 0) {
        noteResponse.definitions = parsed.definitions;
      }

      if (Array.isArray(parsed.stepByStep) && parsed.stepByStep.length > 0) {
        noteResponse.stepByStep = parsed.stepByStep;
      }

      if (Array.isArray(parsed.examples) && parsed.examples.length > 0) {
        noteResponse.examples = parsed.examples;
      }

      if (Array.isArray(parsed.formulas) && parsed.formulas.length > 0) {
        noteResponse.formulas = parsed.formulas;
      }

      if (Array.isArray(parsed.timeline) && parsed.timeline.length > 0) {
        noteResponse.timeline = parsed.timeline;
      }

      if (Array.isArray(parsed.causeEffect) && parsed.causeEffect.length > 0) {
        noteResponse.causeEffect = parsed.causeEffect;
      }

      if (Array.isArray(parsed.comparisons) && parsed.comparisons.length > 0) {
        noteResponse.comparisons = parsed.comparisons;
      }

      // Add insights, connections, and quickReview if they contain content
      if (Array.isArray(parsed.insights) && parsed.insights.length > 0) {
        noteResponse.insights = parsed.insights;
      }

      if (Array.isArray(parsed.connections) && parsed.connections.length > 0) {
        noteResponse.connections = parsed.connections;
      }

      if (Array.isArray(parsed.quickReview) && parsed.quickReview.length > 0) {
        noteResponse.quickReview = parsed.quickReview;
      }

      console.log('📊 Final parsed response structure:', {
        hasTldr: !!noteResponse.tldr,
        hasSummary: !!noteResponse.summary,
        keyPointsCount: noteResponse.keyPoints.length,
        studyQuestionsCount: noteResponse.studyQuestions.length,
        topicsCount: noteResponse.topics.length,
        hasQuickReview: !!noteResponse.quickReview,
        insightsCount: noteResponse.insights?.length || 0,
        connectionsCount: noteResponse.connections?.length || 0,
        definitionsCount: noteResponse.definitions?.length || 0,
        hasDetailedNotes: !!noteResponse.detailedNotes,
        generatedBy: noteResponse.generatedBy
      });

      return noteResponse;
    } catch (error) {
      console.warn('Failed to parse JSON response, using fallback parsing:', error);
      console.log('Raw response:', response.substring(0, 500) + '...');

      // Fallback: extract content using regex patterns
      return this.fallbackParseNotes(response, title);
    }
  }

  /**
   * Attempt to repair malformed JSON from LLM output.
   * Tries progressively more aggressive strategies.
   */
  _repairAndParseJSON(jsonStr, originalError) {
    // Strategy 1: Remove trailing commas before ] or }
    let repaired = jsonStr.replace(/,\s*([\]}])/g, '$1');
    try {
      return JSON.parse(repaired);
    } catch (_) { /* continue */ }

    // Strategy 2: Fix unescaped control characters inside string values
    // Replace literal newlines/tabs that appear between quotes
    repaired = repaired.replace(/(:\s*")([\s\S]*?)("(?:\s*[,}\]]))/g, (match, prefix, content, suffix) => {
      const fixed = content
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t');
      return prefix + fixed + suffix;
    });
    try {
      return JSON.parse(repaired);
    } catch (_) { /* continue */ }

    // Strategy 3: Field-by-field extraction from the raw string
    console.warn('⚠️  Repair failed, attempting field-by-field extraction');
    const result = {};
    const fieldPattern = /"(\w+)":\s*/g;
    let match;
    const fieldPositions = [];
    while ((match = fieldPattern.exec(jsonStr)) !== null) {
      fieldPositions.push({ key: match[1], start: match.index + match[0].length });
    }

    for (let i = 0; i < fieldPositions.length; i++) {
      const { key, start } = fieldPositions[i];
      const ch = jsonStr[start];
      try {
        if (ch === '"') {
          // String value — find closing quote handling escapes
          let end = start + 1;
          while (end < jsonStr.length) {
            if (jsonStr[end] === '\\') { end += 2; continue; }
            if (jsonStr[end] === '"') break;
            end++;
          }
          result[key] = jsonStr.substring(start + 1, end);
        } else if (ch === '[') {
          // Array — find matching bracket
          let depth = 1, end = start + 1;
          while (end < jsonStr.length && depth > 0) {
            if (jsonStr[end] === '[') depth++;
            else if (jsonStr[end] === ']') depth--;
            end++;
          }
          const arrayStr = jsonStr.substring(start, end).replace(/,\s*([\]}])/g, '$1');
          try { result[key] = JSON.parse(arrayStr); } catch (_) { /* skip */ }
        } else if (ch === '{') {
          // Object — find matching brace
          let depth = 1, end = start + 1;
          while (end < jsonStr.length && depth > 0) {
            if (jsonStr[end] === '{') depth++;
            else if (jsonStr[end] === '}') depth--;
            end++;
          }
          const objStr = jsonStr.substring(start, end).replace(/,\s*([\]}])/g, '$1');
          try { result[key] = JSON.parse(objStr); } catch (_) { /* skip */ }
        }
      } catch (_) { /* skip field */ }
    }

    if (Object.keys(result).length > 0) {
      console.log(`✅ Extracted ${Object.keys(result).length} fields via field-by-field parsing:`, Object.keys(result));
      return result;
    }

    // Nothing worked — rethrow original error to trigger fallbackParseNotes
    throw originalError;
  }

  /**
   * Fallback parsing when JSON parsing fails
   * @param {string} response - Raw response text
   * @param {string} title - Lecture title
   * @returns {Object} Basic parsed notes
   */
  fallbackParseNotes(response, title) {
    console.log('Using fallback parsing for malformed response');

    const lines = response.split('\n').filter(line => line.trim());

    // Try to extract summary (look for summary section)
    let summary = 'AI-generated summary not available';
    const summaryMatch = response.match(/"summary":\s*"([^"]+)"/);
    if (summaryMatch) {
      summary = summaryMatch[1];
    } else {
      // Fallback: use first few meaningful lines
      const meaningfulLines = lines.filter(line => line.length > 20).slice(0, 3);
      if (meaningfulLines.length > 0) {
        summary = meaningfulLines.join(' ').substring(0, 300) + '...';
      }
    }

    // Try to extract key points
    let keyPoints = [];
    const keyPointsMatch = response.match(/"keyPoints":\s*\[(.*?)\]/s);
    if (keyPointsMatch) {
      try {
        keyPoints = JSON.parse(`[${keyPointsMatch[1]}]`);
      } catch (e) {
        // Extract individual quoted strings
        const quotedStrings = keyPointsMatch[1].match(/"([^"]+)"/g);
        if (quotedStrings) {
          keyPoints = quotedStrings.map(s => s.replace(/"/g, ''));
        }
      }
    }

    // If no key points found, extract bullet points or numbered items
    if (keyPoints.length === 0) {
      keyPoints = lines
        .filter(line => line.match(/^[\s]*[-•*]\s+/) || line.match(/^\d+\.\s+/))
        .map(line => line.replace(/^[\s]*[-•*]\s+/, '').replace(/^\d+\.\s+/, ''))
        .slice(0, 6);
    }

    // Try to generate a title from the response if no title provided
    let finalTitle = title;
    if (!title || title.trim() === '' || title === 'Lecture Notes' || title.includes('Lecture Notes -')) {
      // Try to extract title from AI response first
      const titleMatch = response.match(/"title":\s*"([^"]+)"/);
      if (titleMatch) {
        finalTitle = titleMatch[1];
      } else {
        // Fallback: use first meaningful line from summary or key points
        const firstMeaningfulLine = keyPoints[0] || summary.split('.')[0];
        if (firstMeaningfulLine && firstMeaningfulLine.length > 10) {
          finalTitle = firstMeaningfulLine.substring(0, 60).trim();
          if (finalTitle.endsWith('.')) finalTitle = finalTitle.slice(0, -1);
        } else {
          finalTitle = 'Lecture Notes';
        }
      }
    }

    return {
      title: finalTitle,
      summary,
      keyPoints,
      detailedNotes: response,
      studyQuestions: [],
      topics: [],
      timestamp: new Date().toISOString(),
      generatedBy: 'Gemini AI (Fallback Parser)'
    };
  }

  /**
   * Generate basic structured notes from transcript (fallback method)
   * @param {string} transcript - Raw transcript text
   * @param {string} title - Lecture title
   * @param {Object} options - Generation options
   * @returns {Object} Basic structured notes
   */
  generateBasicNotesFromTranscript(transcript, title, options = {}) {
    console.log('Generating basic notes from transcript...');

    // Split transcript into sentences
    const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 15);
    const words = transcript.split(/\s+/);

    // Generate basic summary (first few sentences)
    const summary = sentences.slice(0, 4).join('. ').trim() + '.';

    // Extract key points (longer, more meaningful sentences)
    const keyPoints = sentences
      .filter(s => s.length > 50) // Longer sentences likely contain key information
      .slice(0, options.maxKeyPoints || 8)
      .map(s => s.trim());

    // Create structured detailed notes
    const paragraphs = [];
    for (let i = 0; i < sentences.length; i += 5) {
      const paragraph = sentences.slice(i, i + 5).join('. ').trim();
      if (paragraph.length > 0) {
        paragraphs.push(paragraph + '.');
      }
    }

    // Generate basic study questions
    const studyQuestions = [
      `What are the main themes discussed in "${title}"?`,
      `What key concepts were explained in this lecture?`,
      `How do the ideas in this lecture connect to the broader subject?`,
      `What examples or applications were provided?`
    ];

    // Extract potential topics (look for repeated important words)
    const wordFreq = {};
    words.forEach(word => {
      const cleanWord = word.toLowerCase().replace(/[^\w]/g, '');
      if (cleanWord.length > 4) { // Only consider longer words
        wordFreq[cleanWord] = (wordFreq[cleanWord] || 0) + 1;
      }
    });

    const topics = Object.entries(wordFreq)
      .filter(([word, freq]) => freq > 2) // Words mentioned multiple times
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));

    // Generate a title if none provided
    let finalTitle = title;
    if (!title || title.trim() === '' || title === 'Lecture Notes' || title.includes('Lecture Notes -')) {
      // Try to create a title from the most frequent meaningful words
      if (topics.length >= 2) {
        finalTitle = `${topics[0]} and ${topics[1]} - Lecture Notes`;
      } else if (topics.length === 1) {
        finalTitle = `${topics[0]} - Lecture Notes`;
      } else if (keyPoints.length > 0) {
        // Use first key point as basis for title
        const firstPoint = keyPoints[0].substring(0, 50).trim();
        finalTitle = firstPoint.endsWith('.') ? firstPoint.slice(0, -1) : firstPoint;
      } else {
        finalTitle = 'Lecture Notes';
      }
    }

    return {
      title: finalTitle,
      summary: summary || 'Summary of lecture content',
      keyPoints: keyPoints.length > 0 ? keyPoints : ['Key points extracted from lecture'],
      detailedNotes: paragraphs.join('\n\n') || transcript,
      studyQuestions: options.includeQuestions !== false ? studyQuestions : [],
      topics: topics,
      timestamp: new Date().toISOString(),
      wordCount: words.length,
      generatedBy: 'Basic Processing'
    };
  }
}

module.exports = new LectureNotesService();
