const express = require('express');
const corsMiddleware = require('./middleware/cors');
const routes = require('./routes');
const authRoutes = require('./routes/authRoutes');
const stripeWebhookRoutes = require('./routes/stripeWebhookRoutes');
const env = require('./config/env');
const { db } = require('./config/firebase');
const logger = require('./config/logger');
const { httpLogger, errorLogger, requestContext } = require('./middleware/logging');
const { logDevModeStatus } = require('./middleware/devMode');

const app = express();
const PORT = env.PORT || 3001;

// Initialize logger first to capture all logs
logger.info('Starting Express server initialization');

// Middleware
app.use(requestContext); // Add request ID for tracing
app.use(httpLogger); // Log all HTTP requests
app.use(corsMiddleware);

// IMPORTANT: Stripe webhook route MUST be before express.json()
// Webhooks need raw body for signature verification
app.use('/api/webhooks', express.raw({ type: 'application/json' }), (req, res, next) => {
  // Store raw body for webhook signature verification
  req.rawBody = req.body;
  next();
}, stripeWebhookRoutes);

// Now apply JSON parser for all other routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static('public'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date(),
    environment: process.env.NODE_ENV || 'development',
    service: 'expressjs-backend'
  });
});

// API Routes
app.use('/api', routes);
app.use('/api/auth', authRoutes);

// Google OAuth callback endpoint (handles the redirect from Google)
app.get('/auth/google/callback', (req, res) => {
  const { code, error, state } = req.query;

  if (error) {
    console.error('OAuth error:', error);
    return res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({
              type: 'GOOGLE_AUTH_ERROR',
              error: '${error}'
            }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  }

  if (code) {
    console.log('OAuth success, received code:', code.substring(0, 10) + '...');
    return res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({
              type: 'GOOGLE_AUTH_SUCCESS',
              code: '${code}'
            }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  }

  res.status(400).send('Invalid OAuth callback');
});

// Error handling middleware (must be last)
app.use(errorLogger);

// Vercel serverless function handler
if (process.env.VERCEL) {
  console.log('Running on Vercel');
  // Export the Express app as a serverless function
  module.exports = app;
} else {
  // Start server for local development
  app.listen(PORT, () => {
    console.warn(`Server running on port ${PORT}`);
    console.warn(`Firebase connected: ${!!db}`);
    logDevModeStatus(); // Show dev mode status if enabled
  });
}
