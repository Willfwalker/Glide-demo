const cors = require('cors');

// CORS middleware with production-ready configuration
const corsMiddleware = cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const allowedOrigins = [
      // Local development
      'http://localhost:3000',
      'http://localhost:3002',

      // Production domains
      'https://glide.study',
      'https://www.glide.study',

      // Vercel deployments
      'https://glide-5246.vercel.app',
      'https://glide-j335.vercel.app',
      'https://glide-one.vercel.app',

      // Legacy Vercel deployments (can be removed after migration)
      'https://glide-v3.vercel.app',
      'https://glide-v3-git-main.vercel.app',
      'https://glide-53ye.vercel.app',
      'https://glide-jet.vercel.app',
      'https://glide-b8by.vercel.app'
    ];

    // Allow any Vercel preview deployments for development
    const isVercelPreview = origin.match(/^https:\/\/glide-.*\.vercel\.app$/);

    if (allowedOrigins.includes(origin) || isVercelPreview) {
      callback(null, true);
    } else {
      console.warn('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'X-Internal-Service',
    // Test mode headers
    'x-test-mode',
    'x-test-canvas-url',
    'x-test-api-key'
  ],
  credentials: true,
  optionsSuccessStatus: 200 // Some legacy browsers (IE11, various SmartTVs) choke on 204
});

module.exports = corsMiddleware;
