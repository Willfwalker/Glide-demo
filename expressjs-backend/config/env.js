const dotenv = require('dotenv');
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

const envFile = isLocalhost() ? '.env.dev' : '.env';
const envPath = path.resolve(__dirname, '..', envFile);

console.log(`Loading environment from: ${envFile}`);
dotenv.config({ path: envPath, override: true }); // Force override existing env vars

// Environment variables
const env = {
  PORT: process.env.PORT || 3001,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_DATABASE_URL: process.env.FIREBASE_DATABASE_URL,
  FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT,
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_VERIFY_SERVICE_SID: process.env.TWILIO_VERIFY_SERVICE_SID
};

// Validate required Firebase environment variables
if (!env.FIREBASE_PROJECT_ID) {
  console.warn('Warning: Firebase Project ID not provided in .env file');
}

// Validate Twilio environment variables
if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
  console.warn('Warning: Twilio credentials not provided in .env file');
}
if (!env.TWILIO_VERIFY_SERVICE_SID) {
  console.warn('Warning: Twilio Verify Service SID not provided in .env file - SMS verification will not work');
}

module.exports = env;
