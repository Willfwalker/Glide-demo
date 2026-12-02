#!/usr/bin/env node

/**
 * Check Signups with API Keys
 *
 * This script checks how many users in analytics have Canvas API keys
 */

const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
const envPath = path.join(__dirname, '..', '.env');
dotenv.config({ path: envPath });

// Initialize Firebase Admin SDK
try {
  if (!admin.apps.length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: process.env.FIREBASE_DATABASE_URL
      });
    } else {
      admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
        databaseURL: process.env.FIREBASE_DATABASE_URL
      });
    }
    console.log('✓ Firebase Admin SDK initialized successfully\n');
  }
} catch (error) {
  console.error('✗ Error initializing Firebase Admin SDK:', error.message);
  process.exit(1);
}

async function checkSignupsWithApiKeys() {
  try {
    const db = admin.firestore();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  SIGNUPS WITH API KEYS ANALYSIS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Fetch all signups
    const signupsRef = db.collection('analytics').doc('dailySignups').collection('users');
    const signupsSnapshot = await signupsRef.get();

    console.log(`📊 Total signups tracked: ${signupsSnapshot.size}\n`);

    // Get unique user IDs from signups
    const userIds = new Set();
    signupsSnapshot.forEach((doc) => {
      const userId = doc.data().userId;
      if (userId) {
        userIds.add(userId);
      }
    });

    console.log(`📊 Unique users in signups: ${userIds.size}\n`);

    // Check which users have API keys
    const usersWithApiKeys = new Set();
    const usersWithoutApiKeys = new Set();
    const usersRef = db.collection('users');

    console.log('🔍 Checking for Canvas API keys...\n');

    const userIdArray = Array.from(userIds);
    for (let i = 0; i < userIdArray.length; i += 500) {
      const batch = userIdArray.slice(i, i + 500);
      const userDocs = await Promise.all(
        batch.map(uid => usersRef.doc(uid).get())
      );

      userDocs.forEach((userDoc) => {
        if (userDoc.exists) {
          const userData = userDoc.data();
          const hasApiKey =
            userData?.canvas_credentials?.api_key ||
            userData?.canvasCredentials?.apiKey;

          if (hasApiKey) {
            usersWithApiKeys.add(userDoc.id);
          } else {
            usersWithoutApiKeys.add(userDoc.id);
          }
        } else {
          usersWithoutApiKeys.add(userDoc.id);
        }
      });

      if (batch.length > 0) {
        console.log(`   Processed ${Math.min(i + 500, userIdArray.length)}/${userIdArray.length} users...`);
      }
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('  RESULTS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`✅ Users WITH Canvas API key: ${usersWithApiKeys.size}`);
    console.log(`❌ Users WITHOUT Canvas API key: ${usersWithoutApiKeys.size}\n`);

    const percentage = ((usersWithApiKeys.size / userIds.size) * 100).toFixed(1);
    console.log(`📈 Completion rate: ${percentage}%\n`);

    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log('💡 Analytics Dashboard Impact:\n');
    console.log(`   Before filter: ${userIds.size} signups`);
    console.log(`   After filter:  ${usersWithApiKeys.size} signups`);
    console.log(`   Difference:    ${usersWithoutApiKeys.size} signups excluded\n`);

    console.log('═══════════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Run the script
checkSignupsWithApiKeys()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
