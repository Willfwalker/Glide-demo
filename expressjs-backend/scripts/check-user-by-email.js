const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

if (!admin.apps.length) {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: process.env.FIREBASE_DATABASE_URL
    });
  }
}

const db = admin.firestore();
const email = process.argv[2] || 'john.keegan.laws@gmail.com';

async function searchUser() {
  console.log(`Searching for: ${email}\n`);

  // Check Firebase Auth
  console.log('=== Firebase Auth ===');
  try {
    const authUser = await admin.auth().getUserByEmail(email);
    console.log('UID:', authUser.uid);
    console.log('Email:', authUser.email);
    console.log('Created:', authUser.metadata.creationTime);
    console.log('Last Sign In:', authUser.metadata.lastSignInTime);

    // Now check Firestore with this UID
    console.log('\n=== Firestore /users/' + authUser.uid + ' ===');
    const userDoc = await db.collection('users').doc(authUser.uid).get();
    if (userDoc.exists) {
      const data = userDoc.data();
      console.log(JSON.stringify(data, null, 2));

      // Check for API key
      const hasApiKey = data?.canvas_credentials?.api_key || data?.canvasCredentials?.apiKey;
      console.log('\n=== Has Canvas API Key? ===');
      console.log(hasApiKey ? 'YES' : 'NO');
    } else {
      console.log('No document found in /users collection');
    }
  } catch (e) {
    console.log('Not found in Auth:', e.message);
  }

  // Also search all users collection for any document with this email
  console.log('\n=== Search users collection by email field ===');
  const usersSnapshot = await db.collection('users').where('email', '==', email).get();
  if (usersSnapshot.empty) {
    console.log('No users found with email field');
  } else {
    usersSnapshot.forEach(doc => {
      console.log('Found user doc:', doc.id);
      console.log(JSON.stringify(doc.data(), null, 2));
    });
  }

  process.exit(0);
}

searchUser();
