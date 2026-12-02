const express = require('express');
const router = express.Router();
const { getRateLimitStatus } = require('../middleware/aiRateLimit');

// Import route modules
const analyticsRoutes = require('./analyticsRoutes');
const citationRoutes = require('./citationRoutes');
const documentAnalysisRoutes = require('./documentAnalysisRoutes');
const documentSelectionRoutes = require('./documentSelectionRoutes');
const flashcardRoutes = require('./flashcardRoutes');
const gradeImprovementRoutes = require('./gradeImprovementRoutes');
const learnRoutes = require('./learnRoutes');
const lectureNotesRoutes = require('./lectureNotesRoutes');
const loggingRoutes = require('./loggingRoutes');
const notesChatRoutes = require('./notesChatRoutes');
const notesRoutes = require('./notesRoutes');
const ocrRoutes = require('./ocrRoutes');
const outlineRoutes = require('./outlineRoutes');
const practiceQuizRoutes = require('./practiceQuizRoutes');
const resourceFinderRoutes = require('./resourceFinderRoutes');
const studyGuideRoutes = require('./studyGuideRoutes');
const timelineRoutes = require('./timelineRoutes');
const videoRecommenderRoutes = require('./videoRecommenderRoutes');
const weeklyPlanRoutes = require('./weeklyPlanRoutes');
// const learningAssistantRoutes = require('./learningAssistantRoutes');
const latexAIRoutes = require('./latexAIRoutes');
const latexChatRoutes = require('./latexChatRoutes');
const proofReaderRoutes = require('./proofReaderRoutes');

// Register route modules
router.use('/analytics', analyticsRoutes);
router.use('/citation', citationRoutes);
router.use('/document-analysis', documentAnalysisRoutes);
router.use('/document-selection', documentSelectionRoutes);
router.use('/flashcards', flashcardRoutes);
router.use('/grade-improvement', gradeImprovementRoutes);
router.use('/learning', learnRoutes);
router.use('/lecture-notes', lectureNotesRoutes);
router.use('/logging', loggingRoutes);
router.use('/notes-chat', notesChatRoutes);
router.use('/notes', notesRoutes);
router.use('/ocr', ocrRoutes);
router.use('/outline', outlineRoutes);
router.use('/practice-quiz', practiceQuizRoutes);
router.use('/resource-finder', resourceFinderRoutes);
router.use('/study-guide', studyGuideRoutes);
router.use('/timeline', timelineRoutes);
router.use('/video-recommender', videoRecommenderRoutes);
router.use('/weekly-plan', weeklyPlanRoutes);
// router.use('/learning-assistant', learningAssistantRoutes);
router.use('/latex-ai', latexAIRoutes);
router.use('/latex-chat', latexChatRoutes);
router.use('/proof-reader', proofReaderRoutes);

// Rate limiting debug endpoint
router.get('/rate-limit-status', getRateLimitStatus);

// Environment debug endpoint
router.get('/env-debug', (req, res) => {
  res.json({
    status: 'ok',
    environment: {
      NODE_ENV: process.env.NODE_ENV,
      BACKEND_API_URL: process.env.BACKEND_API_URL,
      EXPRESSJS_BACKEND_URL: process.env.EXPRESSJS_BACKEND_URL,
      GEMINI_API_KEY_AVAILABLE: !!process.env.GEMINI_API_KEY,
      timestamp: new Date().toISOString()
    }
  });
});

// Default route
router.get('/', (req, res) => {
  res.json({
    message: 'AI Tools API',
    version: '1.0.0',
    endpoints: [
      '/analytics',
      '/citation',
      '/document-analysis',
      '/document-selection',
      '/flashcards',
      '/grade-improvement',
      '/learning',
      '/lecture-notes',
      '/logging',
      '/notes-chat',
      '/notes',
      '/ocr',
      '/outline',
      '/practice-quiz',
      '/resource-finder',
      '/study-guide',
      '/video-recommender',
      '/weekly-plan',
      // '/learning-assistant',
      '/latex-ai',
      '/latex-chat',
      '/proof-reader'
    ]
  });
});

module.exports = router;
