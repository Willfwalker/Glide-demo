// Load environment variables based on environment
const path = require('path');

// Determine which .env file to load based on hostname
// Use .env.dev for localhost, .env for production
const isLocalhost = () => {
  // Check if running on localhost
  const hostname = process.env.HOSTNAME || '';
  const isLocal = hostname === 'localhost' ||
                  hostname === '127.0.0.1' ||
                  hostname === '' || // Empty hostname usually means local
                  !process.env.VERCEL; // Not on Vercel means local
  return isLocal;
};

const envFile = '.env';
const envPath = path.resolve(__dirname, '..', envFile);

console.log(`Loading environment from: ${envFile}`);
require('dotenv').config({ path: envPath, override: true }); // Force override existing env vars

module.exports = {
  PORT: process.env.PORT || 3002,
  NODE_ENV: process.env.NODE_ENV || 'development',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  JWT_SECRET: process.env.JWT_SECRET,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  GOOGLE_SEARCH_API_KEY: process.env.GOOGLE_SEARCH_API_KEY,
  GOOGLE_SEARCH_ENGINE_ID: process.env.GOOGLE_SEARCH_ENGINE_ID,

  // Backend API URL for cross-service communication
  BACKEND_API_URL: process.env.BACKEND_API_URL || process.env.EXPRESSJS_BACKEND_URL,

  // Groq API configuration for Whisper transcription
  GROQ_API_KEY: process.env.GROQ_API_KEY,

  // Redis configuration for rate limiting
  REDIS_HOST: process.env.REDIS_HOST,
  REDIS_PORT: process.env.REDIS_PORT,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD,
  REDIS_DB: process.env.REDIS_DB,
  REDIS_URL: process.env.REDIS_URL
};
