const express = require('express');
const router = express.Router();
const weeklyPlanController = require('../controllers/weeklyPlanController');
const auth = require('../middleware/auth');
const { requireTokens } = require('../middleware/tokenAuth');
const { aiRateLimits } = require('../middleware/aiRateLimit');
const { validateJsonBody, validateRequiredFields, logRequestDetails } = require('../utils/requestValidator');

const disableAIRateLimit = (process.env.DISABLE_WEEKLY_PLAN_RATE_LIMIT || 'true').toLowerCase() === 'true';

const maybeRateLimit = disableAIRateLimit
  ? (req, res, next) => next()
  : aiRateLimits.geminiHeavy;

const maybeRateLimitLight = disableAIRateLimit
  ? (req, res, next) => next()
  : aiRateLimits.gemini;

const maybeRecordUsage = disableAIRateLimit
  ? (req, res, next) => next()
  : aiRateLimits.recordUsage;

// Health check endpoint (no authentication required for debugging)
router.get('/health', weeklyPlanController.healthCheck);

// All weekly plan routes require authentication
router.use(auth);

// Apply usage recording to all routes
router.use(maybeRecordUsage);

// Apply request logging to POST/PUT routes
router.use(logRequestDetails);

// Generate weekly study plan (heavy AI usage)
router.post('/generate',
  validateJsonBody,
  // customPrompts is optional, so no required fields validation needed
  maybeRateLimit, // Rate limit check BEFORE token deduction
  requireTokens('WEEKLY_PLANNER'), // 2 tokens (deduct AFTER rate limit check)
  weeklyPlanController.generateWeeklyPlan
);

// Save weekly plan (no AI usage)
router.post('/save',
  validateJsonBody,
  validateRequiredFields(['plan']),
  weeklyPlanController.saveWeeklyPlan
);

// Get user's weekly plans (no AI usage)
router.get('/', weeklyPlanController.getUserWeeklyPlans);

// Get current weekly plan (no AI usage)
router.get('/current', weeklyPlanController.getCurrentWeeklyPlan);

// Request plan modifications (AI usage for modifications)
router.post('/modify',
  validateJsonBody,
  validateRequiredFields(['feedback', 'planId']),
  maybeRateLimitLight,
  weeklyPlanController.requestPlanModifications
);

// Delete weekly plan and associated tasks (no AI usage)
router.delete('/current', weeklyPlanController.deleteCurrentWeeklyPlan);

module.exports = router;
