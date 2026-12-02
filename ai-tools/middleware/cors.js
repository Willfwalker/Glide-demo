const cors = require('cors');

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      console.log('[CORS] Allowing request with no origin');
      return callback(null, true);
    }
    
    console.log('[CORS] Checking origin:', origin);
    
    // Allow localhost for development
    if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
      console.log('[CORS] Allowing localhost origin');
      return callback(null, true);
    }
    
    // Allow Vercel deployments
    if (origin.includes('vercel.app')) {
      console.log('[CORS] Allowing Vercel deployment origin');
      return callback(null, true);
    }
    
    // Allow your production domains here
    const allowedOrigins = [
      'https://glide.study',
      'https://www.glide.study',
      'https://glide-5246.vercel.app',
      'https://glide-one.vercel.app'
    ];
    
    if (allowedOrigins.includes(origin)) {
      console.log('[CORS] Allowing origin from allowed list:', origin);
      return callback(null, true);
    }
    
    // Log blocked origins for debugging
    console.warn('[CORS] Blocked origin:', origin);
    console.warn('[CORS] Allowed origins:', allowedOrigins);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'X-Internal-Service'
  ],
  exposedHeaders: ['Content-Length', 'Content-Type'],
  maxAge: 86400, // 24 hours
  preflightContinue: false,
  optionsSuccessStatus: 200 // Some legacy browsers (IE11, various SmartTVs) choke on 204
};

const corsMiddleware = cors(corsOptions);

// Wrap the CORS middleware to ensure it always sets headers and short-circuits preflight
module.exports = (req, res, next) => {
  const origin = req.headers.origin;

  // Log CORS request details
  if (req.method === 'OPTIONS') {
    console.log('[CORS] Handling OPTIONS preflight request from:', origin);
  }
  
  corsMiddleware(req, res, (err) => {
    if (err) {
      console.error('[CORS] Error in CORS middleware:', err.message);
      return next(err);
    }

    // Explicitly respond to OPTIONS before hitting auth/other middleware
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    return next();
  });
};
