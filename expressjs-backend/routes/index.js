const express = require('express');
const userRoutes = require('./userRoutes');
const courseRoutes = require('./courseRoutes');
const assignmentRoutes = require('./assignmentRoutes');
const quizRoutes = require('./quizRoutes');
const announcementRoutes = require('./announcementRoutes');
const gradeRoutes = require('./gradeRoutes');
const dashboardRoutes = require('./dashboardRoutes');
// springCoursesRoutes removed - redundant with semester filtering
const twoStageRoutes = require('./twoStageRoutes');
const detailedCourseRoutes = require('./detailedCourseRoutes');
const courseDetailsRoutes = require('./courseDetailsRoutes');
const currentCoursesRoutes = require('./currentCoursesRoutes');
const syncRoutes = require('./syncRoutes');
const favoriteCoursesRoutes = require('./favoriteCoursesRoutes');
const sidebarPreferencesRoutes = require('./sidebarPreferencesRoutes');
const studyCenterFavoritesRoutes = require('./studyCenterFavoritesRoutes');
const userSettingsRoutes = require('./userSettingsRoutes');
const materialsRoutes = require('./materialsRoutes');
const discussionRoutes = require('./discussionRoutes');
const googleRoutes = require('./googleRoutes');
const googleCalendarRoutes = require('./googleCalendarRoutes');
const scheduleStatusRoutes = require('./scheduleStatusRoutes');
const feedbackRoutes = require('./feedbackRoutes');
const accountRoutes = require('./accountRoutes');
const demoRequestRoutes = require('./demoRequestRoutes');
const waitlistRoutes = require('./waitlistRoutes');
const schoolCheckRoutes = require('./schoolCheckRoutes');
const subscriptionRoutes = require('./subscriptionRoutes');
const tokenRoutes = require('./tokenRoutes');
const freeTrialRoutes = require('./freeTrialRoutes');
const referralRoutes = require('./referralRoutes');
const latexRoutes = require('./latexRoutes');
const invitationRoutes = require('./invitationRoutes');
const conversationRoutes = require('./conversationRoutes');

const router = express.Router();

// Mount all routes directly (no additional /api prefix)
router.use('/', userRoutes);
router.use('/', courseRoutes);
router.use('/', assignmentRoutes);
router.use('/', quizRoutes);
router.use('/', announcementRoutes);
router.use('/', gradeRoutes);
router.use('/', dashboardRoutes);
// springCoursesRoutes removed - redundant with semester filtering
router.use('/', twoStageRoutes);
router.use('/', detailedCourseRoutes);
router.use('/', courseDetailsRoutes);
router.use('/', currentCoursesRoutes);
router.use('/', syncRoutes);
router.use('/', favoriteCoursesRoutes);
router.use('/', sidebarPreferencesRoutes);
router.use('/', studyCenterFavoritesRoutes);
router.use('/', userSettingsRoutes);
router.use('/', materialsRoutes);
router.use('/', discussionRoutes);
router.use('/', googleRoutes);
router.use('/calendar/google', googleCalendarRoutes);
router.use('/schedule-status', scheduleStatusRoutes);

// AI-related routes have been moved to ai-tools backend

// Import outline routes
const outlineRoutes = require('./outlineRoutes');
router.use('/outline', outlineRoutes);

// Import document analyzer routes (content retrieval endpoints only)
const documentAnalyzerRoutes = require('./documentAnalyzerRoutes');
router.use('/document-analyzer', documentAnalyzerRoutes);

// Import calendar search routes
const calendarSearchRoutes = require('./calendarSearchRoutes');
router.use('/calendar-search', calendarSearchRoutes);

// Import citation routes
const citationRoutes = require('./citationRoutes');
router.use('/citations', citationRoutes);

// Import feedback routes
router.use('/', feedbackRoutes);

// Import account routes
router.use('/', accountRoutes);

// Import demo request routes
router.use('/demo-request', demoRequestRoutes);

// Import waitlist routes
router.use('/waitlist', waitlistRoutes);

// Import school check routes
router.use('/school', schoolCheckRoutes);

// Import subscription routes (Stripe integration)
router.use('/stripe', subscriptionRoutes);

// Import token routes (Token balance and purchases)
router.use('/tokens', tokenRoutes);

// Import free trial routes (Free trial initialization and management)
router.use('/free-trial', freeTrialRoutes);

// Import referral routes (Referral code generation, tracking, and rewards)
router.use('/referral', referralRoutes);

// Import LaTeX routes (LaTeX compilation to PDF)
router.use('/', latexRoutes);

// Import invitation routes (Canvas course invitation accept/decline)
router.use('/', invitationRoutes);

// Import conversation routes (Canvas messaging)
router.use('/', conversationRoutes);

module.exports = router;
