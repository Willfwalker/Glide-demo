#!/usr/bin/env node

/**
 * Grant Tokens by Email
 * Looks up a user by email and adds tokens to their addon balance
 *
 * Usage:
 *   node scripts/grantTokensByEmail.js <email> <tokens> [dryRun]
 *
 * Examples:
 *   node scripts/grantTokensByEmail.js user@example.com 3000          # Dry run
 *   node scripts/grantTokensByEmail.js user@example.com 3000 false    # Actually grant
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

async function grantTokensByEmail(email, tokensToAdd, dryRun = true) {
  try {
    const db = admin.firestore();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  GRANT TOKENS BY EMAIL`);
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log(`   Email: ${email}`);
    console.log(`   Tokens to grant: ${tokensToAdd}`);
    console.log(`   Mode: ${dryRun ? '🔍 DRY RUN' : '💰 LIVE'}\n`);

    // Look up user by email using Firebase Auth
    let userRecord;
    try {
      userRecord = await admin.auth().getUserByEmail(email);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        console.log(`❌ No Firebase Auth user found with email: ${email}\n`);
        return;
      }
      throw error;
    }

    const userId = userRecord.uid;
    console.log(`   Found user: ${userRecord.displayName || 'N/A'}`);
    console.log(`   UID: ${userId}\n`);

    // Get current token balance from Firestore
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      console.log('❌ User exists in Firebase Auth but not in Firestore\n');
      return;
    }

    const userData = userDoc.data();
    const currentAddon = userData.tokens?.addonBalance || 0;
    const currentMonthly = userData.tokens?.monthlyBalance || 0;

    console.log('📊 CURRENT TOKEN BALANCE\n');
    console.log(`   Monthly Balance: ${currentMonthly} tokens`);
    console.log(`   Addon Balance:   ${currentAddon} tokens`);
    console.log(`   Total Available: ${currentMonthly + currentAddon} tokens\n`);

    console.log('═══════════════════════════════════════════════════════════════');

    if (dryRun) {
      console.log('  🔍 DRY RUN - No changes will be made\n');
      console.log(`   Would add: ${tokensToAdd} tokens to addon balance`);
      console.log(`   New addon balance would be: ${currentAddon + tokensToAdd} tokens`);
      console.log(`   New total would be: ${currentMonthly + currentAddon + tokensToAdd} tokens\n`);
      console.log(`   To actually grant the tokens, run:\n`);
      console.log(`   node scripts/grantTokensByEmail.js ${email} ${tokensToAdd} false\n`);
    } else {
      console.log('  💰 GRANTING TOKENS\n');

      const newAddon = currentAddon + tokensToAdd;

      // Update addon balance
      await userRef.update({
        'tokens.addonBalance': newAddon
      });

      // Log the transaction
      await userRef.collection('token_transactions').add({
        type: 'purchase',
        amount: tokensToAdd,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
          source: 'manual_grant',
          reason: 'admin_token_grant',
          grantedBy: 'admin_script',
          email: email
        }
      });

      console.log(`   ✅ Successfully added ${tokensToAdd} tokens`);
      console.log(`   Old addon balance: ${currentAddon} tokens`);
      console.log(`   New addon balance: ${newAddon} tokens`);
      console.log(`   New total: ${currentMonthly + newAddon} tokens\n`);

      // Verify the update
      const updatedDoc = await userRef.get();
      const verifiedBalance = updatedDoc.data().tokens?.addonBalance || 0;
      console.log(`   ✓ Verified in Firestore: ${verifiedBalance} addon tokens\n`);
    }

    console.log('═══════════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Parse command line arguments
const email = process.argv[2];
const tokensToAdd = parseInt(process.argv[3]) || 0;
const dryRun = process.argv[4] !== 'false';

if (!email || !tokensToAdd) {
  console.error('Usage: node scripts/grantTokensByEmail.js <email> <tokens> [dryRun]');
  console.error('');
  console.error('Arguments:');
  console.error('  email      - User email address (required)');
  console.error('  tokens     - Number of tokens to grant (required)');
  console.error('  dryRun     - Set to "false" to actually grant tokens (default: true)');
  console.error('');
  console.error('Examples:');
  console.error('  node scripts/grantTokensByEmail.js user@example.com 3000          # Dry run');
  console.error('  node scripts/grantTokensByEmail.js user@example.com 3000 false    # Grant tokens');
  console.error('');
  process.exit(1);
}

// Run the script
grantTokensByEmail(email, tokensToAdd, dryRun)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
