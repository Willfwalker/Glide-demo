#!/usr/bin/env node

/**
 * Check Specific User
 * Checks if a specific UID exists and has an API key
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

async function checkUser(userId) {
  try {
    const db = admin.firestore();
    const auth = admin.auth();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  CHECKING USER: ${userId}`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Check if user exists in Firestore
    const userDoc = await db.collection('users').doc(userId).get();

    console.log('📄 FIRESTORE USER DOCUMENT\n');
    if (userDoc.exists) {
      console.log('   ✅ User document EXISTS in Firestore\n');

      const userData = userDoc.data();

      // Check for API key
      const hasApiKey =
        userData?.canvas_credentials?.api_key ||
        userData?.canvasCredentials?.apiKey;

      console.log('🔑 API KEY STATUS\n');
      if (hasApiKey) {
        console.log('   ✅ User HAS Canvas API key\n');
        console.log('   API Key Format:');
        if (userData?.canvas_credentials?.api_key) {
          console.log('     - canvas_credentials.api_key: ✓');
        }
        if (userData?.canvasCredentials?.apiKey) {
          console.log('     - canvasCredentials.apiKey: ✓');
        }
      } else {
        console.log('   ❌ User DOES NOT have Canvas API key\n');
      }

      console.log('\n📊 USER DATA SUMMARY\n');
      console.log('   Fields present:', Object.keys(userData).join(', '));

    } else {
      console.log('   ❌ User document DOES NOT EXIST in Firestore\n');
    }

    // Check if user exists in Auth
    console.log('🔐 FIREBASE AUTH\n');
    try {
      const authUser = await auth.getUser(userId);
      console.log('   ✅ User EXISTS in Firebase Auth');
      console.log(`   Email: ${authUser.email || 'N/A'}`);
      console.log(`   Provider: ${authUser.providerData[0]?.providerId || 'N/A'}`);
      console.log(`   Created: ${authUser.metadata.creationTime || 'N/A'}`);
    } catch (error) {
      console.log('   ❌ User DOES NOT EXIST in Firebase Auth');
      console.log(`   Error: ${error.message}`);
    }

    console.log('');

    // Check signup analytics
    console.log('📈 SIGNUP ANALYTICS\n');
    const signupsRef = db.collection('analytics').doc('dailySignups').collection('users');
    const signupQuery = await signupsRef.where('userId', '==', userId).get();

    if (signupQuery.size > 0) {
      console.log(`   ✅ Found ${signupQuery.size} signup event(s) in analytics\n`);
      signupQuery.forEach(doc => {
        const data = doc.data();
        console.log(`   Signup Date: ${data.date || 'N/A'}`);
        console.log(`   Signup Method: ${data.signupMethod || 'N/A'}`);
        console.log(`   Timestamp: ${data.timestamp?.toDate?.() || 'N/A'}\n`);
      });
    } else {
      console.log('   ❌ No signup events found in analytics\n');
    }

    // Final verdict
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  VERDICT');
    console.log('═══════════════════════════════════════════════════════════════\n');

    if (userDoc.exists) {
      const userData = userDoc.data();
      const hasApiKey =
        userData?.canvas_credentials?.api_key ||
        userData?.canvasCredentials?.apiKey;

      if (hasApiKey) {
        console.log('   ✅ This user SHOULD BE COUNTED in analytics (has API key)');
      } else {
        console.log('   ❌ This user SHOULD NOT be counted (no API key)');
      }
    } else {
      console.log('   ❌ This user SHOULD NOT be counted (deleted/doesn\'t exist)');
    }

    console.log('\n═══════════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Get user ID from command line argument
const userId = process.argv[2] || 'pO6Ev1whp1PkVjFtwG3QIuNedd32';

// Run the script
checkUser(userId)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
