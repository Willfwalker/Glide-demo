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
  }
} catch (error) {
  console.error('Error initializing Firebase:', error.message);
  process.exit(1);
}

const db = admin.firestore();

async function getIncompleteSignups() {
  // Get all signup records
  const signupsSnapshot = await db.collection('analytics/dailySignups/users').get();
  const userIds = new Set();
  signupsSnapshot.forEach(doc => {
    const data = doc.data();
    if (data.userId) userIds.add(data.userId);
  });

  console.log('Users who signed up but did NOT complete setup (no Canvas API key):\n');

  const usersWithoutApiKey = [];

  for (const uid of userIds) {
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      const userData = userDoc.exists ? userDoc.data() : null;

      const hasApiKey = userData?.canvas_credentials?.api_key || userData?.canvasCredentials?.apiKey;

      if (!hasApiKey) {
        // Get signup info
        const signupQuery = await db.collection('analytics/dailySignups/users')
          .where('userId', '==', uid)
          .limit(1)
          .get();

        let signupDate = 'N/A';
        let method = 'N/A';

        if (!signupQuery.empty) {
          const signupData = signupQuery.docs[0].data();
          if (signupData.timestamp) {
            signupDate = signupData.timestamp.toDate().toISOString().split('T')[0];
          }
          method = signupData.method || 'N/A';
        }

        // Get email from Firebase Auth
        let email = 'N/A';
        try {
          const authUser = await admin.auth().getUser(uid);
          email = authUser.email || authUser.phoneNumber || 'N/A';
        } catch (e) {
          email = '(deleted from Auth)';
        }

        usersWithoutApiKey.push({ uid, email, signupDate, method });
      }
    } catch (e) {
      console.error('Error for uid', uid, e.message);
    }
  }

  // Sort by signup date descending
  usersWithoutApiKey.sort((a, b) => b.signupDate.localeCompare(a.signupDate));

  console.log('Date       | Method   | Email                               | UID');
  console.log('-'.repeat(100));

  usersWithoutApiKey.forEach(u => {
    console.log(`${u.signupDate} | ${u.method.padEnd(8)} | ${u.email.padEnd(35)} | ${u.uid}`);
  });

  console.log(`\nTotal: ${usersWithoutApiKey.length} users without completed setup`);
  process.exit(0);
}

getIncompleteSignups();
