#!/usr/bin/env node

/**
 * Check Orphaned Signup Records
 *
 * Identifies signup records in analytics where the user no longer exists in Firebase Auth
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

async function checkOrphanedSignups() {
  try {
    const db = admin.firestore();
    const auth = admin.auth();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ORPHANED SIGNUP RECORDS ANALYSIS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Fetch all signup records
    console.log('📊 Fetching all signup records...\n');
    const signupsRef = db.collection('analytics').doc('dailySignups').collection('users');
    const signupsSnapshot = await signupsRef.get();

    console.log(`   Total signup records: ${signupsSnapshot.size}\n`);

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
          timestamp: data.timestamp?.toDate?.()
        });
      }
    });

    console.log(`   Unique users in signups: ${recordsByUser.size}\n`);

    // Check which users exist in Firebase Auth
    console.log('🔍 Checking Firebase Authentication...\n');

    const existingUsers = new Map();
    const deletedUsers = new Map();
    let processed = 0;

    for (const [userId, records] of recordsByUser.entries()) {
      try {
        const userRecord = await auth.getUser(userId);
        existingUsers.set(userId, {
          email: userRecord.email,
          provider: userRecord.providerData[0]?.providerId || 'unknown',
          records: records
        });
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          deletedUsers.set(userId, records);
        } else {
          console.error(`   Error checking user ${userId}: ${error.message}`);
        }
      }

      processed++;
      if (processed % 10 === 0) {
        console.log(`   Processed ${processed}/${recordsByUser.size} users...`);
      }
    }

    console.log(`   Processed ${processed}/${recordsByUser.size} users.\n`);

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  RESULTS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`✅ Users still in Auth: ${existingUsers.size}`);
    console.log(`❌ Users deleted from Auth: ${deletedUsers.size}\n`);

    if (deletedUsers.size > 0) {
      console.log('═══════════════════════════════════════════════════════════════');
      console.log('  ORPHANED SIGNUP RECORDS (Users Deleted from Auth)');
      console.log('═══════════════════════════════════════════════════════════════\n');

      let totalOrphanedRecords = 0;
      const orphanedRecordsList = [];

      deletedUsers.forEach((records, userId) => {
        totalOrphanedRecords += records.length;
        records.forEach(record => {
          orphanedRecordsList.push({
            userId,
            docId: record.docId,
            date: record.date,
            signupMethod: record.signupMethod,
            timestamp: record.timestamp
          });
        });

        console.log(`❌ User ID: ${userId}`);
        console.log(`   Records: ${records.length}`);
        records.forEach((record, index) => {
          console.log(`   ${index + 1}. Date: ${record.date}, Method: ${record.signupMethod}, Doc ID: ${record.docId}`);
        });
        console.log('');
      });

      console.log('═══════════════════════════════════════════════════════════════');
      console.log('  SUMMARY');
      console.log('═══════════════════════════════════════════════════════════════\n');
      console.log(`   Total orphaned records: ${totalOrphanedRecords}`);
      console.log(`   Orphaned users: ${deletedUsers.size}\n`);

      // Ask if user wants to delete these records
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
            console.log(`   Deleted ${deletedCount}/${totalOrphanedRecords} records...`);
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
      console.log('✅ No orphaned records found! All signup records have corresponding Auth users.\n');
      console.log('═══════════════════════════════════════════════════════════════\n');
    }

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Run the script
checkOrphanedSignups()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
