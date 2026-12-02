const lectureNotesService = require('../services/lectureNotesService');
const firebaseService = require('../services/firebase');
const { db } = require('../config/firebase');
const analyticsTrackingService = require('../services/analyticsTrackingService');
const { deductLectureNotesTokens } = require('../utils/tokenUtils');
const { AI_TOOL_NAMES } = require('../utils/constants');

/**
 * Lecture Notes Controller
 * Handles API endpoints for lecture note-taking functionality
 */
const lectureNotesController = {
  /**
   * Process uploaded audio file for lecture notes
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  processLectureAudio: async (req, res) => {
    const { uid } = req.user;
    const startTime = Date.now();

    try {
      const { courseId, courseName, lectureTitle } = req.body;

      console.log('Lecture audio processing request:', {
        uid,
        courseId,
        courseName,
        lectureTitle,
        hasFile: !!req.file,
        fileName: req.file?.originalname
      });

      // Validate required parameters
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No audio file provided',
          message: 'Please upload an audio file'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required',
          message: 'Please select a course for the lecture notes'
        });
      }

      if (!courseName) {
        return res.status(400).json({
          success: false,
          error: 'Course name is required',
          message: 'Course name is required for organization'
        });
      }

      // Validate audio file
      lectureNotesService.validateAudioFile(req.file);

      // Process the audio file through the complete pipeline
      const result = await lectureNotesService.processLectureAudio(
        req.file.buffer,
        req.file.originalname,
        courseId,
        courseName,
        uid
      );

      // Deduct tokens based on audio duration (1 token per 6 minutes)
      // This happens AFTER transcription to ensure accurate duration-based pricing
      const authHeader = req.headers.authorization;
      const firebaseToken = authHeader.split('Bearer ')[1];

      try {
        const tokenResult = await deductLectureNotesTokens(
          uid,
          firebaseToken,
          result.transcription.duration,
          {
            endpoint: req.path,
            method: req.method,
            fileName: req.file.originalname,
            courseId: courseId
          }
        );

        console.log(`Lecture notes tokens deducted: ${tokenResult.cost} tokens for ${(result.transcription.duration / 60).toFixed(1)} minutes of audio`);

      } catch (tokenError) {
        console.error('Token deduction failed:', tokenError);

        // If insufficient tokens, return error without saving results
        if (tokenError.code === 'INSUFFICIENT_TOKENS') {
          return res.status(402).json({
            success: false,
            error: 'Insufficient tokens',
            code: 'INSUFFICIENT_TOKENS',
            message: tokenError.message,
            required: tokenError.required,
            available: tokenError.available,
            balance: tokenError.balance,
            audioDuration: result.transcription.duration,
            audioDurationMinutes: (result.transcription.duration / 60).toFixed(1)
          });
        }

        // For other token errors, return error
        throw tokenError;
      }

      // Save lecture notes metadata to Firebase
      // Use jobId as the document ID for consistent deletion
      // Generate a proper title - prefer user input, then notes title, then filename-based
      const fileName = req.file.originalname;
      const fileBaseName = fileName.replace(/\.[^/.]+$/, "");
      const finalTitle = lectureTitle?.trim() || result.notes.title || `Lecture Notes - ${fileBaseName}`;

      const lectureNotesMetadata = {
        id: result.jobId, // Use jobId as document ID for consistent deletion
        jobId: result.jobId,
        title: finalTitle,
        courseId: courseId,
        courseName: courseName,
        fileName: fileName,
        fileSize: req.file.size,
        // Store metadata in a structured format for dashboard (no transcript - too large)
        metadata: {
          duration: result.transcription.duration,
          language: result.transcription.language,
          wordCount: result.transcription.text.split(/\s+/).length,
          fileName: fileName,
          fileSize: req.file.size
        },
        status: 'transcribed' // Status is now "transcribed" - notes generated separately
        // Note: NOT storing notes.fullTranscript here - too large for dashboard reads
      };

      await firebaseService.saveLectureNotesMetadata(uid, lectureNotesMetadata);

      console.log('Transcription completed successfully:', result.jobId);

      // Track successful lecture notes generation
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: true,
          duration,
          metadata: {
            audioDuration: result.transcription.duration,
            audioDurationMinutes: (result.transcription.duration / 60).toFixed(1),
            wordCount: result.transcription.text.split(/\s+/).length,
            fileName: req.file.originalname,
            courseId
          }
        }
      );

      res.json({
        success: true,
        jobId: result.jobId,
        transcript: result.transcription.text, // Raw transcript for frontend
        notes: result.notes,
        metadata: {
          duration: result.transcription.duration,
          language: result.transcription.language,
          confidence: result.transcription.confidence,
          wordCount: result.transcription.text.split(/\s+/).length
        },
        message: 'Transcription complete - ready for notes generation'
      });

    } catch (error) {
      console.error('Error processing lecture audio:', error);

      // Track failure
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            error: error.message,
            fileName: req.file?.originalname
          }
        }
      ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));

      // Determine appropriate error status code and error type
      let statusCode = 500;
      let errorType = 'processing_error';
      let userMessage = error.message;

      if (error.message.includes('Unsupported audio format')) {
        statusCode = 400;
        errorType = 'unsupported_format';
        userMessage = 'This file type is not supported. Please upload an audio file in one of these formats: MP3, WAV, M4A, FLAC, OGG, AAC, WMA, or WebM.';
      } else if (error.message.includes('File too large')) {
        statusCode = 413;
        errorType = 'file_too_large';
      } else if (error.message.includes('No audio file')) {
        statusCode = 400;
        errorType = 'no_file';
      } else if (error.message.includes('timeout')) {
        statusCode = 408;
        errorType = 'timeout';
      } else if (error.message.includes('too large for transcription')) {
        statusCode = 413;
        errorType = 'file_too_large';
      }

      res.status(statusCode).json({
        success: false,
        error: errorType,
        message: userMessage,
        supportedFormats: errorType === 'unsupported_format' ? ['MP3', 'WAV', 'M4A', 'FLAC', 'OGG', 'AAC', 'WMA', 'WebM'] : undefined
      });
    }
  },

  /**
   * Process audio from Firebase Storage URLs (for large files >95MB)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  processAudioFromUrls: async (req, res) => {
    const startTime = Date.now();
    try {
      const { uid } = req.user;
      const {
        audioUrls,
        courseId,
        courseName,
        lectureTitle,
        jobId,
        originalFileName,
        originalFileSize,
        chunkCount
      } = req.body;

      console.log('Processing audio from URLs:', {
        uid,
        courseId,
        courseName,
        lectureTitle,
        jobId,
        urlCount: audioUrls?.length,
        originalFileName,
        originalFileSize,
        chunkCount
      });

      // Validate required parameters
      if (!audioUrls || !Array.isArray(audioUrls) || audioUrls.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Audio URLs are required',
          message: 'Please provide at least one audio URL'
        });
      }

      if (!courseId) {
        return res.status(400).json({
          success: false,
          error: 'Course ID is required',
          message: 'Please select a course for the lecture notes'
        });
      }

      if (!courseName) {
        return res.status(400).json({
          success: false,
          error: 'Course name is required',
          message: 'Course name is required for organization'
        });
      }

      // Process the audio URLs through the transcription pipeline
      const result = await lectureNotesService.processLectureAudioFromUrls(
        audioUrls,
        jobId || `job_${Date.now()}`,
        courseId,
        courseName,
        uid
      );

      // Deduct tokens based on audio duration (1 token per 6 minutes)
      const authHeader = req.headers.authorization;
      const firebaseToken = authHeader.split('Bearer ')[1];

      try {
        const tokenResult = await deductLectureNotesTokens(
          uid,
          firebaseToken,
          result.transcription.duration,
          {
            endpoint: req.path,
            method: req.method,
            fileName: originalFileName || 'large_audio_file',
            courseId: courseId,
            chunkCount: audioUrls.length
          }
        );

        console.log(`Lecture notes tokens deducted: ${tokenResult.cost} tokens for ${(result.transcription.duration / 60).toFixed(1)} minutes of audio (${audioUrls.length} chunks)`);

      } catch (tokenError) {
        console.error('Token deduction failed:', tokenError);

        if (tokenError.code === 'INSUFFICIENT_TOKENS') {
          return res.status(402).json({
            success: false,
            error: 'Insufficient tokens',
            code: 'INSUFFICIENT_TOKENS',
            message: tokenError.message,
            required: tokenError.required,
            available: tokenError.available,
            balance: tokenError.balance,
            audioDuration: result.transcription.duration,
            audioDurationMinutes: (result.transcription.duration / 60).toFixed(1)
          });
        }

        throw tokenError;
      }

      // Generate title
      const fileBaseName = originalFileName ? originalFileName.replace(/\.[^/.]+$/, "") : 'Audio';
      const finalTitle = lectureTitle?.trim() || result.notes?.title || `Lecture Notes - ${fileBaseName}`;

      // Save lecture notes metadata to Firebase
      const lectureNotesMetadata = {
        id: result.jobId,
        jobId: result.jobId,
        title: finalTitle,
        courseId: courseId,
        courseName: courseName,
        fileName: originalFileName || 'large_audio_file',
        fileSize: originalFileSize || 0,
        audioUrls: audioUrls,
        metadata: {
          duration: result.transcription.duration,
          language: result.transcription.language,
          wordCount: result.transcription.text.split(/\s+/).length,
          fileName: originalFileName || 'large_audio_file',
          fileSize: originalFileSize || 0,
          chunkCount: chunkCount || audioUrls.length,
          uploadMethod: 'firebase_storage_urls'
        },
        status: 'transcribed'
      };

      await firebaseService.saveLectureNotesMetadata(uid, lectureNotesMetadata);

      console.log('URL-based transcription completed successfully:', result.jobId);

      // Track successful lecture notes generation (URL-based)
      const duration = Date.now() - startTime;
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: true,
          duration,
          metadata: {
            audioDuration: result.transcription.duration,
            audioDurationMinutes: (result.transcription.duration / 60).toFixed(1),
            wordCount: result.transcription.text.split(/\s+/).length,
            fileName: originalFileName || 'large_audio_file',
            courseId,
            chunkCount: chunkCount || audioUrls.length,
            uploadMethod: 'firebase_storage_urls'
          }
        }
      );

      res.json({
        success: true,
        jobId: result.jobId,
        transcript: result.transcription.text,
        notes: result.notes,
        metadata: {
          duration: result.transcription.duration,
          language: result.transcription.language,
          confidence: result.transcription.confidence,
          wordCount: result.transcription.text.split(/\s+/).length,
          chunkCount: chunkCount || audioUrls.length
        },
        message: 'Transcription complete - ready for notes generation'
      });

    } catch (error) {
      console.error('Error processing audio from URLs:', error);

      // Track failure (URL-based)
      await analyticsTrackingService.trackAIToolUsage(
        req.user?.uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: false,
          metadata: {
            error: error.message,
            uploadMethod: 'firebase_storage_urls'
          }
        }
      ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));

      let statusCode = 500;
      let errorType = 'processing_error';
      let userMessage = error.message;

      if (error.message.includes('Unsupported audio format')) {
        statusCode = 400;
        errorType = 'unsupported_format';
        userMessage = 'This file type is not supported. Please upload an audio file in one of these formats: MP3, WAV, M4A, FLAC, OGG, AAC, WMA, or WebM.';
      } else if (error.message.includes('URL') || error.message.includes('Invalid')) {
        statusCode = 400;
        errorType = 'invalid_url';
      } else if (error.message.includes('timeout')) {
        statusCode = 408;
        errorType = 'timeout';
      }

      res.status(statusCode).json({
        success: false,
        error: errorType,
        message: userMessage,
        supportedFormats: errorType === 'unsupported_format' ? ['MP3', 'WAV', 'M4A', 'FLAC', 'OGG', 'AAC', 'WMA', 'WebM'] : undefined
      });
    }
  },

  /**
   * Get job status for lecture processing with detailed progress information
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getJobStatus: async (req, res) => {
    try {
      const { uid } = req.user;
      const { jobId } = req.params;

      if (!jobId) {
        return res.status(400).json({
          success: false,
          error: 'Job ID is required'
        });
      }

      const jobStatus = await lectureNotesService.getJobStatus(uid, jobId);

      if (!jobStatus) {
        return res.status(404).json({
          success: false,
          error: 'Job not found',
          message: 'The specified job ID was not found'
        });
      }

      // If notes are completed, fetch generatedNotes from lectureNotes collection
      let generatedNotes = null;
      if (jobStatus.notesStatus === 'completed') {
        try {
          const notes = await firebaseService.getUserLectureNotes(uid, null, 50);
          const lectureNote = notes.find(n => n.id === jobId || n.jobId === jobId);
          generatedNotes = lectureNote?.generatedNotes || null;
        } catch (err) {
          console.warn('Could not fetch generatedNotes from lectureNotes:', err.message);
        }
      }

      // Enhance status with progress information
      const enhancedStatus = {
        ...jobStatus,
        progressSteps: [
          {
            step: 'starting',
            label: 'Initializing',
            completed: ['transcribing', 'generating', 'ready', 'saved', 'error'].includes(jobStatus.stage),
            current: jobStatus.stage === 'starting',
            icon: '🚀'
          },
          {
            step: 'transcribing',
            label: 'Transcribing Audio',
            completed: ['generating', 'ready', 'saved'].includes(jobStatus.stage),
            current: jobStatus.stage === 'transcribing',
            icon: '🎤'
          },
          {
            step: 'generating',
            label: 'Generating Notes',
            completed: jobStatus.stage === 'ready' && jobStatus.notesStatus === 'completed',
            current: jobStatus.stage === 'generating' || (jobStatus.stage === 'ready' && jobStatus.notesStatus === 'generating'),
            icon: '📝'
          },
          {
            step: 'ready',
            label: 'Notes Ready',
            completed: jobStatus.stage === 'saved',
            current: jobStatus.stage === 'ready' && jobStatus.notesStatus === 'completed',
            icon: '✅'
          },
          {
            step: 'saved',
            label: 'Saved to Drive',
            completed: jobStatus.stage === 'saved',
            current: false,
            icon: '💾'
          }
        ],
        isComplete: jobStatus.stage === 'ready' && jobStatus.notesStatus === 'completed',
        notesReady: jobStatus.notesStatus === 'completed' && generatedNotes,
        notesGenerating: jobStatus.notesStatus === 'generating',
        hasError: jobStatus.stage === 'error',
        canSaveToDrive: jobStatus.stage === 'ready' && (jobStatus.notes || generatedNotes),
        generatedNotes: generatedNotes // Include fetched notes from lectureNotes collection
      };

      res.json({
        success: true,
        jobId,
        status: enhancedStatus
      });

    } catch (error) {
      console.error('Error getting job status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get job status',
        message: error.message
      });
    }
  },

  /**
   * Get progress for multiple jobs (for dashboard view)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getJobsProgress: async (req, res) => {
    try {
      const { uid } = req.user;
      const { jobIds } = req.query; // Comma-separated job IDs

      if (!jobIds) {
        return res.status(400).json({
          success: false,
          error: 'Job IDs are required'
        });
      }

      const jobIdArray = jobIds.split(',').map(id => id.trim()).filter(id => id);
      const progressData = {};

      // Get status for each job
      for (const jobId of jobIdArray) {
        try {
          const jobStatus = await lectureNotesService.getJobStatus(uid, jobId);
          if (jobStatus) {
            progressData[jobId] = {
              stage: jobStatus.stage,
              progress: jobStatus.progress || 0,
              message: this.getProgressMessage(jobStatus.stage),
              isComplete: ['ready', 'saved'].includes(jobStatus.stage),
              hasError: jobStatus.stage === 'error',
              error: jobStatus.error || null
            };
          }
        } catch (error) {
          console.error(`Error getting status for job ${jobId}:`, error);
          progressData[jobId] = {
            stage: 'error',
            progress: 0,
            message: 'Error retrieving status',
            isComplete: false,
            hasError: true,
            error: error.message
          };
        }
      }

      res.json({
        success: true,
        progress: progressData
      });

    } catch (error) {
      console.error('Error getting jobs progress:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get jobs progress',
        message: error.message
      });
    }
  },

  /**
   * Get progress message for a given stage
   * @param {string} stage - Current processing stage
   * @returns {string} Human-readable progress message
   */
  getProgressMessage(stage) {
    const messages = {
      'starting': 'Initializing lecture processing...',
      'transcribing': 'Transcribing audio to text...',
      'ready': 'Transcription complete - ready for notes!',
      'saved': 'Saved to Google Drive',
      'error': 'Processing failed'
    };
    return messages[stage] || 'Processing...';
  },

  /**
   * Get user's lecture notes history
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getLectureNotesHistory: async (req, res) => {
    try {
      const { uid } = req.user;
      const { courseId, limit = 20 } = req.query;

      console.log('Getting lecture notes history:', { uid, courseId, limit });

      const lectureNotes = await firebaseService.getUserLectureNotes(
        uid, 
        courseId || null, 
        parseInt(limit)
      );

      res.json({
        success: true,
        notes: lectureNotes,
        count: lectureNotes.length
      });

    } catch (error) {
      console.error('Error getting lecture notes history:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get lecture notes history',
        message: error.message
      });
    }
  },

  /**
   * Get user's lecture processing jobs
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getLectureJobs: async (req, res) => {
    try {
      const { uid } = req.user;
      const { limit = 20 } = req.query;

      console.log('Getting lecture jobs:', { uid, limit });

      const jobs = await firebaseService.getUserLectureJobs(uid, parseInt(limit));

      res.json({
        success: true,
        jobs: jobs,
        count: jobs.length
      });

    } catch (error) {
      console.error('Error getting lecture jobs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get lecture jobs',
        message: error.message
      });
    }
  },

  /**
   * Save lecture notes to Firebase
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  saveLectureNotes: async (req, res) => {
    try {
      const { uid } = req.user;
      const { notes, courseId, courseName, title } = req.body;

      console.log('Saving lecture notes to Firebase:', { uid, courseId, title });

      // Extract metadata from notes object for easier access
      const metadata = {
        duration: notes?.duration || notes?.metadata?.duration,
        wordCount: notes?.wordCount || notes?.metadata?.wordCount,
        language: notes?.language || notes?.metadata?.language
      };

      const lectureNotesData = {
        title: title,
        courseId: courseId,
        courseName: courseName,
        notes: notes,
        generatedNotes: notes, // Also save as generatedNotes for consistency
        metadata: metadata,
        status: 'saved',
        savedAt: new Date().toISOString()
      };

      const result = await firebaseService.saveLectureNotesMetadata(uid, lectureNotesData);

      console.log('Lecture notes saved successfully:', result.id);

      res.json({
        success: true,
        id: result.id,
        message: 'Lecture notes saved successfully'
      });

    } catch (error) {
      console.error('Error saving lecture notes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save lecture notes',
        message: error.message
      });
    }
  },

  /**
   * Save lecture notes to Google Drive
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  saveToGoogleDrive: async (req, res) => {
    try {
      const { uid } = req.user;
      const { jobId, courseId, courseName } = req.body;

      if (!jobId) {
        return res.status(400).json({
          success: false,
          error: 'Job ID is required'
        });
      }

      if (!courseId || !courseName) {
        return res.status(400).json({
          success: false,
          error: 'Course information is required'
        });
      }

      // Get the job status to retrieve the notes
      const jobStatus = await lectureNotesService.getJobStatus(uid, jobId);

      if (!jobStatus || !jobStatus.notes) {
        return res.status(404).json({
          success: false,
          error: 'Lecture notes not found',
          message: 'The specified job does not have completed notes'
        });
      }

      // Combine notes with transcript for Google Drive (transcript stored in transcription.text)
      const notesForDrive = {
        ...jobStatus.notes,
        fullTranscript: jobStatus.transcription?.text || '',
        segments: jobStatus.transcription?.segments || []
      };

      // Save to Google Drive
      const driveResult = await lectureNotesService.saveToGoogleDrive(
        uid,
        notesForDrive,
        courseId,
        courseName
      );

      // Update job status with Google Drive information
      await lectureNotesService.updateJobStatus(uid, jobId, {
        stage: 'saved',
        progress: 100,
        googleDrive: driveResult
      });

      console.log('Lecture notes saved to Google Drive:', driveResult);

      res.json({
        success: true,
        jobId,
        googleDrive: driveResult,
        message: 'Lecture notes saved to Google Drive successfully'
      });

    } catch (error) {
      console.error('Error saving to Google Drive:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save to Google Drive',
        message: error.message
      });
    }
  },

  /**
   * Delete a lecture job/note and its associated data
   * Tries to delete from both lectureJobs and lectureNotes collections
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  deleteLectureJob: async (req, res) => {
    try {
      const { uid } = req.user;
      const { jobId } = req.params;

      if (!jobId) {
        return res.status(400).json({
          success: false,
          error: 'Job ID is required'
        });
      }

      // Try to delete from both collections since the ID could be in either
      let deletedFromJobs = false;
      let deletedFromNotes = false;

      // Try to delete from lectureJobs collection
      try {
        await firebaseService.deleteLectureJob(uid, jobId);
        deletedFromJobs = true;
        console.log('Deleted from lectureJobs:', jobId);
      } catch (jobError) {
        console.log('Not found in lectureJobs or error:', jobError.message);
      }

      // Try to delete from lectureNotes collection
      try {
        const noteResult = await firebaseService.deleteLectureNote(uid, jobId);
        if (noteResult.success) {
          deletedFromNotes = true;
          console.log('Deleted from lectureNotes:', jobId);
        }
      } catch (noteError) {
        console.log('Not found in lectureNotes or error:', noteError.message);
      }

      if (!deletedFromJobs && !deletedFromNotes) {
        return res.status(404).json({
          success: false,
          error: 'Lecture note not found',
          message: 'The specified note was not found in any collection'
        });
      }

      console.log('Lecture data deleted:', jobId, { deletedFromJobs, deletedFromNotes });

      res.json({
        success: true,
        jobId,
        deletedFromJobs,
        deletedFromNotes,
        message: 'Lecture data deleted successfully'
      });

    } catch (error) {
      console.error('Error deleting lecture data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete lecture data',
        message: error.message
      });
    }
  },

  /**
   * Generate structured lecture notes from transcript
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  generateLectureNotes: async (req, res) => {
    const startTime = Date.now();
    try {
      const { uid } = req.user;
      const { transcript, title, jobId, options = {} } = req.body;

      console.log('🎯 [CONTROLLER] Lecture notes generation request received:', {
        uid,
        title,
        jobId,
        transcriptLength: transcript?.length,
        transcriptPreview: transcript?.substring(0, 100) + '...',
        options
      });

      // Check if we have pre-generated notes from background generation
      if (jobId) {
        const jobStatus = await lectureNotesService.getJobStatus(uid, jobId);
        if (jobStatus?.notesStatus === 'completed') {
          // Notes are in lectureNotes collection, not on the job document
          try {
            const notesRef = db.collection('users').doc(uid).collection('lectureNotes').doc(jobId);
            const noteDoc = await notesRef.get();
            if (noteDoc.exists && noteDoc.data()?.generatedNotes) {
              console.log('✅ [CONTROLLER] Using pre-generated notes from lectureNotes collection:', jobId);
              return res.json({
                success: true,
                ...noteDoc.data().generatedNotes,
                fromBackground: true
              });
            }
          } catch (err) {
            console.warn('[CONTROLLER] Could not fetch pre-generated notes:', err.message);
          }
        }
        // If notes are still generating, let the client know
        if (jobStatus?.notesStatus === 'generating') {
          console.log('⏳ [CONTROLLER] Notes still generating in background:', jobId);
          return res.json({
            success: true,
            generating: true,
            message: 'Notes are still being generated, please wait...'
          });
        }
      }

      // Validate required parameters
      if (!transcript || transcript.trim().length === 0) {
        console.warn('❌ [CONTROLLER] Validation failed: No transcript provided');
        return res.status(400).json({
          success: false,
          error: 'Transcript is required',
          message: 'Please provide a transcript to generate notes from'
        });
      }

      if (!title || title.trim().length === 0) {
        console.warn('❌ [CONTROLLER] Validation failed: No title provided');
        return res.status(400).json({
          success: false,
          error: 'Title is required',
          message: 'Please provide a title for the lecture'
        });
      }

      console.log('✅ [CONTROLLER] Validation passed, calling service...');

      // Generate lecture notes using AI
      const notes = await lectureNotesService.generateStructuredNotes(
        transcript,
        title,
        {
          includeKeyPoints: options.includeKeyPoints !== false,
          includeSummary: options.includeSummary !== false,
          includeDetailedNotes: options.includeDetailedNotes !== false,
          includeQuestions: options.includeQuestions !== false,
          maxKeyPoints: options.maxKeyPoints || 8,
          summaryLength: options.summaryLength || 'medium'
        }
      );

      console.log('✅ [CONTROLLER] Lecture notes generated successfully:', {
        uid,
        title,
        keyPointsCount: notes.keyPoints?.length,
        hasStudyQuestions: !!notes.studyQuestions?.length,
        generatedBy: notes.generatedBy,
        hasError: !!notes.error
      });

      if (notes.error) {
        console.warn('⚠️  [CONTROLLER] Notes generated with fallback due to error:', notes.error);
      }

      // Track successful notes generation
      await analyticsTrackingService.trackAIToolUsage(
        uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: true,
          duration: Date.now() - startTime,
          metadata: {
            action: 'generate_notes',
            transcriptLength: transcript?.length,
            title,
            keyPointsCount: notes.keyPoints?.length || 0,
            generatedBy: notes.generatedBy || 'unknown'
          }
        }
      ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));

      res.json({
        success: true,
        ...notes
      });

    } catch (error) {
      console.error('❌ [CONTROLLER] Error generating lecture notes:', error);

      // Track failure for notes generation
      await analyticsTrackingService.trackAIToolUsage(
        req.user?.uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            action: 'generate_notes',
            error: error.message
          }
        }
      ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: 'Failed to generate lecture notes',
        message: error.message
      });
    }
  },

  /**
   * Transcribe a single audio chunk during live recording
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  transcribeChunk: async (req, res) => {
    const startTime = Date.now();
    try {
      const { uid } = req.user;
      const { jobId, audioUrl, chunkIndex, duration, isLastChunk, courseId, courseName, lectureTitle } = req.body;

      console.log(`[ChunkTranscribe] Processing chunk ${chunkIndex} for job ${jobId}`);

      // Transcribe this chunk using Groq Whisper API
      const transcriptResult = await lectureNotesService.transcribeFromUrl(
        audioUrl,
        jobId,
        chunkIndex
      );

      // Store partial transcript in Firebase
      await lectureNotesService.storePartialTranscript(
        uid,
        jobId,
        chunkIndex,
        {
          text: transcriptResult.text,
          duration: transcriptResult.duration || duration,
          language: transcriptResult.language,
          startTime: chunkIndex * 300, // 5 minutes (300s) per chunk
          transcribedAt: new Date().toISOString(),
          audioUrl: audioUrl
        }
      );

      // If this is the last chunk, trigger combination, token deduction, and metadata save
      if (isLastChunk) {
        console.log(`[ChunkTranscribe] Last chunk received, combining transcripts for job ${jobId}`);
        const combinedResult = await lectureNotesService.combineAndFinalizeTranscripts(
          uid,
          jobId,
          courseId,
          courseName,
          lectureTitle
        );

        // Deduct tokens based on total audio duration (1 token per 6 minutes)
        const authHeader = req.headers.authorization;
        const firebaseToken = authHeader.split('Bearer ')[1];

        try {
          const tokenResult = await deductLectureNotesTokens(
            uid,
            firebaseToken,
            combinedResult.duration,
            {
              endpoint: req.path,
              method: req.method,
              courseId: courseId,
              chunkCount: combinedResult.chunkCount
            }
          );

          console.log(`[ChunkTranscribe] Tokens deducted: ${tokenResult.cost} tokens for ${(combinedResult.duration / 60).toFixed(1)} minutes of audio (${combinedResult.chunkCount} chunks)`);

        } catch (tokenError) {
          console.error('[ChunkTranscribe] Token deduction failed:', tokenError);

          if (tokenError.code === 'INSUFFICIENT_TOKENS') {
            return res.status(402).json({
              success: false,
              error: 'Insufficient tokens',
              code: 'INSUFFICIENT_TOKENS',
              message: tokenError.message,
              required: tokenError.required,
              available: tokenError.available,
              balance: tokenError.balance,
              audioDuration: combinedResult.duration,
              audioDurationMinutes: (combinedResult.duration / 60).toFixed(1)
            });
          }

          throw tokenError;
        }

        // Save lecture notes metadata to Firebase
        const finalTitle = lectureTitle?.trim() || `Lecture Notes - ${new Date().toLocaleDateString()}`;

        const lectureNotesMetadata = {
          id: jobId,
          jobId: jobId,
          title: finalTitle,
          courseId: courseId,
          courseName: courseName,
          audioUrls: combinedResult.audioUrls || [],
          metadata: {
            duration: combinedResult.duration,
            language: combinedResult.language,
            wordCount: combinedResult.transcript.split(/\s+/).length,
            chunkCount: combinedResult.chunkCount,
            uploadMethod: 'live_recording'
          },
          status: 'transcribed'
        };

        await firebaseService.saveLectureNotesMetadata(uid, lectureNotesMetadata);

        console.log(`[ChunkTranscribe] Metadata saved for job ${jobId}`);

        // Track successful live recording completion
        await analyticsTrackingService.trackAIToolUsage(
          uid,
          AI_TOOL_NAMES.LECTURE_NOTES,
          {
            success: true,
            duration: Date.now() - startTime,
            metadata: {
              action: 'live_recording',
              audioDuration: combinedResult.duration,
              audioDurationMinutes: (combinedResult.duration / 60).toFixed(1),
              wordCount: combinedResult.transcript.split(/\s+/).length,
              courseId,
              chunkCount: combinedResult.chunkCount,
              uploadMethod: 'live_recording'
            }
          }
        ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));
      }

      res.json({
        success: true,
        jobId,
        chunkIndex,
        message: isLastChunk ? 'Final chunk processed, combining transcripts' : 'Chunk processed successfully'
      });

    } catch (error) {
      console.error('[ChunkTranscribe] Error:', error);

      // Track failure for chunk transcription
      await analyticsTrackingService.trackAIToolUsage(
        req.user?.uid,
        AI_TOOL_NAMES.LECTURE_NOTES,
        {
          success: false,
          duration: Date.now() - startTime,
          metadata: {
            action: 'live_recording',
            error: error.message,
            chunkIndex: req.body?.chunkIndex
          }
        }
      ).catch(err => console.error('[LectureNotesController] Analytics tracking error:', err));

      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  },

  /**
   * Get the combined transcript for a lecture job
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getCombinedTranscript: async (req, res) => {
    try {
      const { uid } = req.user;
      const { jobId } = req.params;

      console.log(`[GetTranscript] Retrieving combined transcript for job ${jobId}`);

      const job = await firebaseService.getLectureJob(uid, jobId);

      if (!job.transcription || !job.transcription.text) {
        return res.status(404).json({
          success: false,
          error: 'Transcript not found',
          message: 'The transcript for this job has not been generated yet'
        });
      }

      res.json({
        success: true,
        transcript: job.transcription.text,
        duration: job.transcription.duration,
        language: job.transcription.language,
        chunkCount: job.transcription.chunkCount
      });

    } catch (error) {
      console.error('[GetTranscript] Error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
};

module.exports = lectureNotesController;
