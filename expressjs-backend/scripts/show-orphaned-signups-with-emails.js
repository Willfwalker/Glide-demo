#!/usr/bin/env node

/**
 * Show Orphaned Signup Records with Emails
 *
 * Identifies signup records where user no longer exists in Firebase Auth
 * and shows email information from Firestore if available
 */

const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');
const readline = require('readline');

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

/**
 * Prompt user for input
 */
function promptUser(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function showOrphanedSignupsWithEmails() {
  try {
    const db = admin.firestore();
    const auth = admin.auth();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ORPHANED SIGNUP RECORDS WITH EMAIL INFORMATION');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Fetch all signup records
    console.log('📊 Fetching all signup records...\n');
    const signupsRef = db.collection('analytics').doc('dailySignups').collection('users');
    const signupsSnapshot = await signupsRef.get();

    // Group records by user ID
    const recordsByUser = new Map();
    signupsSnapshot.forEach((doc) => {
      const data = doc.data();
      const userId = data.userId;

      if (userId) {
        if (!recordsByUser.has(userId)) {
          recordsByUser.set(userId, []);
        }
        recordsByUser.get(userId).push({
          docId: doc.id,
          date: data.date,
          signupMethod: data.signupMethod,
          timestamp: data.timestamp?.toDate?.(),
          email: data.email // Check if email is stored in signup record
        });
      }
    });

    console.log(`   Total signup records: ${signupsSnapshot.size}`);
    console.log(`   Unique users: ${recordsByUser.size}\n`);

    // Check which users exist in Firebase Auth
    console.log('🔍 Checking Firebase Authentication and Firestore...\n');

    const deletedUsers = [];
    let processed = 0;

    for (const [userId, records] of recordsByUser.entries()) {
      let userInfo = {
        userId,
        records,
        inAuth: false,
        email: null,
        firestoreData: null
      };

      // Check Firebase Auth
      try {
        const authUser = await auth.getUser(userId);
        userInfo.inAuth = true;
        userInfo.email = authUser.email;
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          // User deleted from Auth, check Firestore
          const userDoc = await db.collection('users').doc(userId).get();

          if (userDoc.exists) {
            const userData = userDoc.data();
            userInfo.firestoreData = userData;
            // Try to get email from Firestore document
            userInfo.email = userData.email || userData.Email || null;
          }

          // Also check if email is in the signup record
          if (!userInfo.email && records[0].email) {
            userInfo.email = records[0].email;
          }

          deletedUsers.push(userInfo);
        }
      }

      processed++;
      if (processed % 20 === 0) {
        console.log(`   Processed ${processed}/${recordsByUser.size} users...`);
      }
    }

    console.log(`   Processed ${processed}/${recordsByUser.size} users.\n`);

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  RESULTS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`❌ Users deleted from Auth: ${deletedUsers.length}\n`);

    if (deletedUsers.length > 0) {
      console.log('═══════════════════════════════════════════════════════════════');
      console.log('  ORPHANED SIGNUP RECORDS');
      console.log('═══════════════════════════════════════════════════════════════\n');

      deletedUsers.forEach((userInfo, index) => {
        console.log(`${index + 1}. User ID: ${userInfo.userId}`);
        console.log(`   Email: ${userInfo.email || 'NOT AVAILABLE'}`);
        console.log(`   Records: ${userInfo.records.length}`);
        console.log(`   Still in Firestore: ${userInfo.firestoreData ? 'Yes' : 'No'}`);

        userInfo.records.forEach((record, idx) => {
          console.log(`   ${idx + 1}. Date: ${record.date}, Method: ${record.signupMethod}, Doc ID: ${record.docId}`);
        });
        console.log('');
      });

      // Summary
      const usersWithEmails = deletedUsers.filter(u => u.email).length;
      const usersWithoutEmails = deletedUsers.length - usersWithEmails;
      const totalRecords = deletedUsers.reduce((sum, u) => sum + u.records.length, 0);

      console.log('═══════════════════════════════════════════════════════════════');
      console.log('  SUMMARY');
      console.log('═══════════════════════════════════════════════════════════════\n');
      console.log(`   Total orphaned users: ${deletedUsers.length}`);
      console.log(`   Users with email info: ${usersWithEmails}`);
      console.log(`   Users without email info: ${usersWithoutEmails}`);
      console.log(`   Total orphaned records: ${totalRecords}\n`);

      // Collect all document IDs for deletion
      const orphanedRecordsList = [];
      deletedUsers.forEach(userInfo => {
        userInfo.records.forEach(record => {
          orphanedRecordsList.push({
            userId: userInfo.userId,
            email: userInfo.email,
            docId: record.docId,
            date: record.date,
            signupMethod: record.signupMethod
          });
        });
      });

      // Ask if user wants to delete
      const deleteAnswer = await promptUser('Would you like to DELETE these orphaned records? (y/n): ');

      if (deleteAnswer === 'y' || deleteAnswer === 'yes') {
        console.log('\n🗑️  Deleting orphaned records...\n');

        const batch = db.batch();
        let batchCount = 0;
        let deletedCount = 0;

        for (const record of orphanedRecordsList) {
          const docRef = signupsRef.doc(record.docId);
          batch.delete(docRef);
          batchCount++;
          deletedCount++;

          // Firestore batch has a limit of 500 operations
          if (batchCount >= 500) {
            await batch.commit();
            console.log(`   Deleted ${deletedCount}/${totalRecords} records...`);
            batchCount = 0;
          }
        }

        // Commit any remaining deletions
        if (batchCount > 0) {
          await batch.commit();
        }

        console.log(`\n✅ Successfully deleted ${deletedCount} orphaned signup records!\n`);
        console.log('═══════════════════════════════════════════════════════════════\n');
      } else {
        console.log('\n⏭️  Skipping deletion. No changes made.\n');
        console.log('═══════════════════════════════════════════════════════════════\n');
      }
    } else {
      console.log('✅ No orphaned records found!\n');
      console.log('═══════════════════════════════════════════════════════════════\n');
    }

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Run the script
showOrphanedSignupsWithEmails()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
