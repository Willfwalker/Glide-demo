const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');

const envFile = '.env';
const envPath = path.resolve(__dirname, '..', envFile);

console.log(`Loading environment from: ${envFile}`);
dotenv.config({ path: envPath, override: true });

// DEBUG - remove once working
console.log('SERVICE ACCOUNT KEY exists:', !!process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
console.log('SERVICE ACCOUNT KEY length:', process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.length);
try {
  const test = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  console.log('JSON parse succeeded, project_id:', test.project_id);
} catch(e) {
  console.log('JSON parse FAILED:', e.message);
}

let firebaseApp;

try {
  if (!admin.apps.length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {  // FIXED
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);  // FIXED
      
      // Fix \n escaping issues in private key
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
      }

      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: process.env.FIREBASE_DATABASE_URL
      });
    } else {
      console.error('NO SERVICE ACCOUNT KEY FOUND - will use default credentials');
      firebaseApp = admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
        databaseURL: process.env.FIREBASE_DATABASE_URL
      });
    }

    console.log('Firebase Admin SDK initialized successfully');
  } else {
    firebaseApp = admin.app();
  }
} catch (error) {
  console.error('Error initializing Firebase Admin SDK:', error);
  process.exit(1);
}

const db = admin.firestore();
const auth = admin.auth();

module.exports = { admin, db, auth };