#!/usr/bin/env node

/**
 * Delete Orphaned Signup Records
 *
 * Deletes signup records where the user no longer exists in Firebase Auth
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

async function deleteOrphanedSignups() {
  try {
    const db = admin.firestore();
    const auth = admin.auth();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  DELETING ORPHANED SIGNUP RECORDS');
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
          signupMethod: data.signupMethod
        });
      }
    });

    console.log(`   Total signup records: ${signupsSnapshot.size}`);
    console.log(`   Unique users: ${recordsByUser.size}\n`);

    // Check which users exist in Firebase Auth
    console.log('🔍 Checking Firebase Authentication...\n');

    const orphanedRecordsList = [];
    let processed = 0;

    for (const [userId, records] of recordsByUser.entries()) {
      try {
        await auth.getUser(userId);
        // User exists, skip
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          // User deleted from Auth, mark records for deletion
          records.forEach(record => {
            orphanedRecordsList.push({
              userId,
              docId: record.docId,
              date: record.date,
              signupMethod: record.signupMethod
            });
          });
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

    const orphanedUsers = new Set(orphanedRecordsList.map(r => r.userId)).size;

    console.log(`   Orphaned users found: ${orphanedUsers}`);
    console.log(`   Orphaned records to delete: ${orphanedRecordsList.length}\n`);

    if (orphanedRecordsList.length > 0) {
      console.log('🗑️  DELETING ORPHANED RECORDS...\n');

      let batchCount = 0;
      let deletedCount = 0;
      let batch = db.batch();

      for (const record of orphanedRecordsList) {
        const docRef = signupsRef.doc(record.docId);
        batch.delete(docRef);
        batchCount++;
        deletedCount++;

        // Firestore batch has a limit of 500 operations
        if (batchCount >= 500) {
          await batch.commit();
          console.log(`   Deleted ${deletedCount}/${orphanedRecordsList.length} records...`);
          batchCount = 0;
          batch = db.batch();
        }
      }

      // Commit any remaining deletions
      if (batchCount > 0) {
        await batch.commit();
      }

      console.log(`\n✅ Successfully deleted ${deletedCount} orphaned signup records!\n`);
      console.log('═══════════════════════════════════════════════════════════════');
      console.log('  SUMMARY');
      console.log('═══════════════════════════════════════════════════════════════\n');
      console.log(`   Before: ${signupsSnapshot.size} signup records`);
      console.log(`   Deleted: ${deletedCount} orphaned records`);
      console.log(`   After: ${signupsSnapshot.size - deletedCount} valid signup records\n`);
      console.log('═══════════════════════════════════════════════════════════════\n');
    } else {
      console.log('✅ No orphaned records found! All signup records are valid.\n');
      console.log('═══════════════════════════════════════════════════════════════\n');
    }

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Run the script
deleteOrphanedSignups()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
