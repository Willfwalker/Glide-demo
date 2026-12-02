const express = require('express');
const corsMiddleware = require('./middleware/cors');
const routes = require('./routes');
const env = require('./config/env');
const redisConfig = require('./config/redis');
const audioSplitterService = require('./services/audioSplitterService');
const requestLogger = require('./middleware/requestLogger');
const geminiLogger = require('./services/geminiLogger');

const app = express();
const PORT = env.PORT || 3002;

// Initialize Redis connection not working yet
redisConfig.connect().catch(error => {
  console.error('Failed to connect to Redis:', error);
  console.log('AI Tools server will continue without Redis (rate limiting will use memory fallback)');
});

// Check FFmpeg availability for audio splitting
audioSplitterService.checkFFmpegAvailability().then(available => {
  if (available) {
    console.log('✅ FFmpeg is available - large audio files can be automatically split');
  } else {
    console.warn('⚠️  FFmpeg not found - large audio files (>100MB) will fail to process');
    console.warn('   Install FFmpeg to enable automatic audio file splitting:');
    console.warn('   - macOS: brew install ffmpeg');
    console.warn('   - Ubuntu: sudo apt install ffmpeg');
    console.warn('   - Windows: Download from https://ffmpeg.org/download.html');
  }
});

// Middleware
// Lightweight early CORS header setter to ensure responses always include CORS, even on errors
const allowOrigin = (origin) => {
  if (!origin) return null;
  if (origin.includes('localhost') || origin.includes('127.0.0.1')) return origin;
  if (origin.includes('vercel.app')) return origin;
  const allowed = [
    'https://glide.study',
    'https://www.glide.study',
    'https://glide-5246.vercel.app',
    'https://glide-one.vercel.app'
  ];
  return allowed.includes(origin) ? origin : null;
};

app.use((req, res, next) => {
  const origin = allowOrigin(req.headers.origin || '');
  if (origin) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-Internal-Service');
    res.header('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  return next();
});

// Apply CORS middleware - must be before other middleware
app.use(corsMiddleware);

// Enhanced request logging middleware
app.use(requestLogger.createMiddleware({
  logBody: true,
  logHeaders: false,
  logQuery: true,
  logParams: true,
  maxBodySize: 1000,
  excludePaths: ['/health', '/favicon.ico', '/api/health']
}));

// JSON parsing with size limits and enhanced error handling
app.use(express.json({
  limit: '50mb',
  verify: (req, res, buf, encoding) => {
    // Store raw body for debugging purposes
    req.rawBody = buf.toString(encoding || 'utf8');
  }
}));

// URL encoded parsing with size limits
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/api', routes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date(),
    environment: process.env.NODE_ENV,
    service: 'ai-tools'
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);

  // Ensure CORS headers are set on error responses
  const origin = req.headers.origin;
  if (origin) {
    const isAllowed = origin.includes('localhost') ||
                      origin.includes('127.0.0.1') ||
                      origin.includes('vercel.app') ||
                      ['https://glide.study', 'https://www.glide.study'].includes(origin);
    if (isAllowed) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Credentials', 'true');
    }
  }

  // Handle JSON parsing errors with enhanced debugging
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('JSON parsing error:', {
      message: err.message,
      body: err.body,
      method: req.method,
      url: req.originalUrl,
      contentType: req.get('Content-Type'),
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress
    });

    // Provide more specific error messages based on the malformed JSON
    let errorDetails = 'Please ensure your request body contains valid JSON';
    if (err.body && typeof err.body === 'string') {
      if (err.body.startsWith('"') && err.body.endsWith('"')) {
        errorDetails = 'Request body appears to be a raw string. Please wrap your data in a JSON object (e.g., {"query": "your text"})';
      } else if (err.body.length < 50) {
        errorDetails = `Invalid JSON: ${err.body}. Please send a properly formatted JSON object`;
      }
    }

    return res.status(400).json({
      success: false,
      error: 'Invalid JSON format in request body',
      details: errorDetails,
      ...(process.env.NODE_ENV === 'development' && {
        receivedBody: err.body,
        expectedFormat: 'JSON object (e.g., {"key": "value"})'
      })
    });
  }

  // Handle other errors
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler for unmatched routes
app.use((req, res) => {
  // Ensure CORS headers are set on 404 responses
  const origin = req.headers.origin;
  if (origin) {
    const isAllowed = origin.includes('localhost') ||
                      origin.includes('127.0.0.1') ||
                      origin.includes('vercel.app') ||
                      ['https://glide.study', 'https://www.glide.study'].includes(origin);
    if (isAllowed) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Credentials', 'true');
    }
  }

  res.status(404).json({
    success: false,
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
});

// Vercel serverless function handler
if (process.env.VERCEL) {
  console.log('Running on Vercel');
  // Export the Express app as a serverless function
  module.exports = app;
} else {
  // Start server for local development
  app.listen(PORT, () => {
    console.log(`AI Tools server running on port ${PORT}`);
    console.log('🔍 Enhanced logging system initialized:');
    console.log('  - Request/Response logging enabled');
    console.log('  - Gemini API usage tracking enabled');
    console.log('  - Analytics integration enabled');
    console.log(`  - Request Logger Session: ${requestLogger.getSessionStats().sessionId}`);
    console.log(`  - Gemini Logger Session: ${geminiLogger.getSessionStats().sessionId}`);
  });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await redisConfig.disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await redisConfig.disconnect();
  process.exit(0);
});
