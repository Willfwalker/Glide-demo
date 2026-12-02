const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');

// Detect if running on localhost
const isLocalhost = () => {
  const hostname = process.env.HOSTNAME || '';
  const isLocal = hostname === 'localhost' ||
                  hostname === '127.0.0.1' ||
                  hostname === '' ||
                  !process.env.VERCEL;
  return isLocal;
};

// Load appropriate environment file
const envFile = '.env'; // Use .env for both local and production
const envPath = path.resolve(__dirname, '..', envFile);

console.log(`Loading environment from: ${envFile}`);
dotenv.config({ path: envPath, override: true }); // Force override existing env vars

// Get storage bucket (support both naming conventions)
const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

// Debug: Log the Firebase project ID being used
console.log(`[FIREBASE CONFIG] Project ID: ${process.env.FIREBASE_PROJECT_ID}`);
console.log(`[FIREBASE CONFIG] Database URL: ${process.env.FIREBASE_DATABASE_URL}`);
console.log(`[FIREBASE CONFIG] Storage Bucket: ${storageBucket}`);
console.log(`[FIREBASE CONFIG] Service Account Key present: ${!!process.env.FIREBASE_SERVICE_ACCOUNT_KEY}`);

// Initialize Firebase Admin SDK
let firebaseApp;

try {
  // Check if Firebase Admin SDK is already initialized
  if (!admin.apps.length) {
    // Initialize with service account if provided
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);

      // Fix private key newlines (they may be escaped as literal \n in env vars)
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
      }

      console.log(`[FIREBASE INIT] Initializing with service account for project: ${serviceAccount.project_id}`);

      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: process.env.FIREBASE_DATABASE_URL,
        storageBucket: storageBucket
      }, 'ai-tools'); // Use a unique app name for AI tools backend
    } else {
      // Initialize with application default credentials
      console.log(`[FIREBASE INIT] Initializing with default credentials for project: ${process.env.FIREBASE_PROJECT_ID}`);

      firebaseApp = admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
        databaseURL: process.env.FIREBASE_DATABASE_URL,
        storageBucket: storageBucket
      }, 'ai-tools'); // Use a unique app name for AI tools backend
    }

    console.log('Firebase Admin SDK initialized successfully for AI Tools');
  } else {
    // Try to get the existing app or create a new one with unique name
    try {
      firebaseApp = admin.app('ai-tools');
    } catch (e) {
      // If ai-tools app doesn't exist, create it
      if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);

        // Fix private key newlines (they may be escaped as literal \n in env vars)
        if (serviceAccount.private_key) {
          serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
        }

        firebaseApp = admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          databaseURL: process.env.FIREBASE_DATABASE_URL,
          storageBucket: storageBucket
        }, 'ai-tools');
      } else {
        firebaseApp = admin.initializeApp({
          projectId: process.env.FIREBASE_PROJECT_ID,
          databaseURL: process.env.FIREBASE_DATABASE_URL,
          storageBucket: storageBucket
        }, 'ai-tools');
      }
      console.log('Firebase Admin SDK initialized successfully for AI Tools (secondary app)');
    }
  }
} catch (error) {
  console.error('Error initializing Firebase Admin SDK:', error);
  process.exit(1);
}

// Get Firestore instance
const db = firebaseApp.firestore();
const auth = firebaseApp.auth();

module.exports = { admin, db, auth };
