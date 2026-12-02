const express = require('express');
const router = express.Router();
const lectureNotesController = require('../controllers/lectureNotesController');
const authMiddleware = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const audioUpload = require('../middleware/audioUpload');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

/**
 * Lecture Notes Routes
 * All routes require authentication and have appropriate rate limiting
 */

// Apply authentication to all routes
router.use(authMiddleware);

// Apply usage recording to all routes
router.use(aiRateLimits.recordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

/**
 * POST /generate
 * Generate structured lecture notes from existing transcript
 *
 * Body (JSON):
 * - transcript: Transcript text (required)
 * - title: Lecture title (required)
 * - options: Generation options (optional)
 *
 * Rate limit: Standard AI usage (Gemini for note generation)
 */
router.post('/generate',
  validateJsonBody,
  validateRequiredFields(['transcript', 'title']),
  aiRateLimits.gemini, // Standard rate limit for AI note generation (BEFORE token deduction)
  requireTokens('LECTURE_NOTES'), // 10 tokens (deduct AFTER rate limit check)
  lectureNotesController.generateLectureNotes
);

/**
 * POST /process-audio
 * Process uploaded audio file for lecture notes
 *
 * Body (multipart/form-data):
 * - audio: Audio file (required)
 * - courseId: Course ID (required)
 * - courseName: Course name (required)
 * - lectureTitle: Optional lecture title
 *
 * Rate limit: Heavy AI usage (transcription + summarization)
 * Note: Tokens are deducted in controller after transcription (duration-based: 1 token per 6 minutes)
 */
router.post('/process-audio',
  aiRateLimits.geminiHeavy, // Heavy rate limit due to Whisper + Gemini usage
  audioUpload.single, // Handle audio file upload
  audioUpload.validateAudioFile, // Validate the uploaded file
  lectureNotesController.processLectureAudio
);

/**
 * POST /process-audio-urls
 * Process audio from Firebase Storage URLs (for large files >95MB)
 * Frontend splits large files into 20MB chunks and uploads to Firebase Storage,
 * then sends URLs here for transcription via Groq's URL parameter
 *
 * Body (JSON):
 * - audioUrls: Array of Firebase Storage download URLs (required)
 * - courseId: Course ID (required)
 * - courseName: Course name (required)
 * - lectureTitle: Optional lecture title
 * - jobId: Job ID from frontend (required)
 * - originalFileName: Original file name (optional)
 * - originalFileSize: Original file size in bytes (optional)
 * - chunkCount: Number of chunks (optional)
 *
 * Rate limit: Heavy AI usage (transcription + summarization)
 * Note: Tokens are deducted in controller after transcription (duration-based: 1 token per 6 minutes)
 */
router.post('/process-audio-urls',
  validateJsonBody,
  validateRequiredFields(['audioUrls', 'courseId', 'courseName']),
  aiRateLimits.geminiHeavy, // Rate limit check
  lectureNotesController.processAudioFromUrls
);

/**
 * GET /jobs/:jobId/status
 * Get the detailed status of a lecture processing job with progress information
 *
 * Params:
 * - jobId: Job ID to check status for
 *
 * Rate limit: Light (no AI usage)
 */
router.get('/jobs/:jobId/status',
  lectureNotesController.getJobStatus
);

/**
 * GET /progress
 * Get progress for multiple jobs (for dashboard view)
 *
 * Query params:
 * - jobIds: Comma-separated list of job IDs to check
 *
 * Rate limit: Light (no AI usage)
 */
router.get('/progress',
  lectureNotesController.getJobsProgress
);

/**
 * GET /history
 * Get user's lecture notes history
 * 
 * Query params:
 * - courseId: Optional course ID filter
 * - limit: Maximum number of notes to return (default: 20)
 * 
 * Rate limit: Light (no AI usage)
 */
router.get('/history',
  lectureNotesController.getLectureNotesHistory
);

/**
 * GET /jobs
 * Get user's lecture processing jobs
 * 
 * Query params:
 * - limit: Maximum number of jobs to return (default: 20)
 * 
 * Rate limit: Light (no AI usage)
 */
router.get('/jobs',
  lectureNotesController.getLectureJobs
);

/**
 * POST /save
 * Save lecture notes to Firebase
 *
 * Body:
 * - notes: The lecture notes object (required)
 * - courseId: Course ID (required)
 * - courseName: Course name (required)
 * - title: Lecture title (required)
 *
 * Rate limit: Light (no AI usage)
 */
router.post('/save',
  validateJsonBody,
  validateRequiredFields(['notes', 'courseId', 'courseName', 'title']),
  lectureNotesController.saveLectureNotes
);

/**
 * POST /save-to-drive
 * Save completed lecture notes to Google Drive
 *
 * Body:
 * - jobId: Job ID with completed notes (required)
 * - courseId: Course ID for organization (required)
 * - courseName: Course name for folder creation (required)
 *
 * Rate limit: Light (no AI usage, just Google Drive API)
 */
router.post('/save-to-drive',
  validateJsonBody,
  validateRequiredFields(['jobId', 'courseId', 'courseName']),
  lectureNotesController.saveToGoogleDrive
);

/**
 * POST /transcribe-chunk
 * Transcribe a single audio chunk during live recording
 *
 * Body (JSON):
 * - jobId: Job ID to associate with (required)
 * - audioUrl: Firebase Storage URL of the audio chunk (required)
 * - chunkIndex: Index of the chunk (0, 1, 2...) (required)
 * - duration: Duration of this chunk in seconds (required)
 * - isLastChunk: Boolean indicating if this is the final chunk (required)
 * - courseId: Course ID (required)
 * - courseName: Course name (required)
 * - lectureTitle: Lecture title (required)
 *
 * Rate limit: Heavy AI usage (Whisper transcription)
 * Note: Tokens are deducted in controller after final chunk (duration-based: 1 token per 6 minutes)
 */
router.post('/transcribe-chunk',
  validateJsonBody,
  validateRequiredFields(['jobId', 'audioUrl', 'chunkIndex', 'duration', 'isLastChunk']),
  aiRateLimits.gemini, // Whisper API usage
  lectureNotesController.transcribeChunk
);

/**
 * GET /jobs/:jobId/transcript
 * Get the combined transcript for a lecture job
 *
 * Params:
 * - jobId: Job ID to get transcript for
 *
 * Rate limit: Light (no AI usage)
 */
router.get('/jobs/:jobId/transcript',
  lectureNotesController.getCombinedTranscript
);

/**
 * DELETE /jobs/:jobId
 * Delete a lecture job and its associated data
 *
 * Params:
 * - jobId: Job ID to delete
 *
 * Rate limit: Light (no AI usage)
 */
router.delete('/jobs/:jobId',
  lectureNotesController.deleteLectureJob
);

// Error handler for audio upload errors
router.use(audioUpload.handleUploadError);

module.exports = router;
