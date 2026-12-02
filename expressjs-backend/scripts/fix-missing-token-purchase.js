#!/usr/bin/env node

/**
 * Fix Missing Token Purchase
 * Checks a user's token balance and transaction history, then grants missing tokens from a purchase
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

async function checkAndFixTokens(userId, tokensToAdd = 25, dryRun = true) {
  try {
    const db = admin.firestore();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  TOKEN PURCHASE INVESTIGATION: ${userId}`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Check if user exists
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      console.log('❌ User does not exist in Firestore\n');
      return;
    }

    const userData = userDoc.data();
    const currentAddon = userData.tokens?.addonBalance || 0;
    const currentBase = userData.tokens?.baseBalance || 0;
    const currentSubscription = userData.tokens?.subscriptionBalance || 0;

    console.log('📊 CURRENT TOKEN BALANCE\n');
    console.log(`   Addon Balance: ${currentAddon} tokens`);
    console.log(`   Base Balance: ${currentBase} tokens`);
    console.log(`   Subscription Balance: ${currentSubscription} tokens`);
    console.log(`   Total Available: ${currentAddon + currentBase + currentSubscription} tokens\n`);

    // Check transaction history
    console.log('📝 TRANSACTION HISTORY\n');
    const transactionsRef = userRef.collection('token_transactions');
    const transactionsSnapshot = await transactionsRef
      .orderBy('timestamp', 'desc')
      .limit(10)
      .get();

    if (transactionsSnapshot.empty) {
      console.log('   ⚠️  No transactions found\n');
    } else {
      console.log(`   Found ${transactionsSnapshot.size} recent transaction(s):\n`);
      transactionsSnapshot.forEach((doc, index) => {
        const data = doc.data();
        console.log(`   ${index + 1}. ${data.type.toUpperCase()}`);
        console.log(`      Amount: ${data.amount} tokens`);
        console.log(`      Date: ${data.timestamp?.toDate?.() || 'N/A'}`);
        if (data.metadata) {
          console.log(`      Metadata:`, JSON.stringify(data.metadata, null, 2).split('\n').join('\n      '));
        }
        console.log('');
      });
    }

    // Check for recent purchase transactions
    const recentPurchases = [];
    transactionsSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.type === 'purchase') {
        recentPurchases.push(data);
      }
    });

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ANALYSIS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    if (recentPurchases.length > 0) {
      console.log(`   ✅ Found ${recentPurchases.length} purchase transaction(s) in history`);
      console.log(`   Most recent purchase: ${recentPurchases[0].amount} tokens\n`);
    } else {
      console.log('   ❌ No purchase transactions found in recent history\n');
      console.log('   This indicates the webhook likely failed to process the payment.\n');
    }

    // Determine action
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  RECOMMENDED ACTION');
    console.log('═══════════════════════════════════════════════════════════════\n');

    if (dryRun) {
      console.log(`   🔍 DRY RUN MODE - No changes will be made\n`);
      console.log(`   Would add: ${tokensToAdd} tokens to addon balance`);
      console.log(`   New addon balance would be: ${currentAddon + tokensToAdd} tokens\n`);
      console.log(`   To actually grant the tokens, run:\n`);
      console.log(`   node scripts/fix-missing-token-purchase.js ${userId} ${tokensToAdd} false\n`);
    } else {
      console.log(`   💰 GRANTING TOKENS\n`);

      const newAddon = currentAddon + tokensToAdd;

      // Update addon balance
      await userRef.update({
        'tokens.addonBalance': newAddon
      });

      // Log the transaction
      await transactionsRef.add({
        type: 'purchase',
        amount: tokensToAdd,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
          source: 'manual_grant',
          reason: 'webhook_failure',
          packName: 'Starter Pack',
          grantedBy: 'admin_script',
          originalIssue: 'Payment processed but tokens not granted'
        }
      });

      console.log(`   ✅ Successfully added ${tokensToAdd} tokens`);
      console.log(`   Old addon balance: ${currentAddon} tokens`);
      console.log(`   New addon balance: ${newAddon} tokens\n`);

      // Verify the update
      const updatedDoc = await userRef.get();
      const updatedData = updatedDoc.data();
      const verifiedBalance = updatedData.tokens?.addonBalance || 0;

      console.log('   ✓ Verified update in Firestore');
      console.log(`   Confirmed addon balance: ${verifiedBalance} tokens\n`);
    }

    console.log('═══════════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('✗ Error:', error);
    throw error;
  }
}

// Get arguments from command line
const userId = process.argv[2];
const tokensToAdd = parseInt(process.argv[3]) || 25;
const dryRun = process.argv[4] !== 'false'; // Default to dry run unless explicitly set to false

if (!userId) {
  console.error('Usage: node scripts/fix-missing-token-purchase.js <userId> [tokens] [dryRun]');
  console.error('');
  console.error('Arguments:');
  console.error('  userId     - Firebase user ID (required)');
  console.error('  tokens     - Number of tokens to grant (default: 25 for starter pack)');
  console.error('  dryRun     - Set to "false" to actually grant tokens (default: true)');
  console.error('');
  console.error('Examples:');
  console.error('  node scripts/fix-missing-token-purchase.js USER_ID              # Dry run, check status');
  console.error('  node scripts/fix-missing-token-purchase.js USER_ID 25 false     # Grant 25 tokens');
  console.error('');
  process.exit(1);
}

// Run the script
checkAndFixTokens(userId, tokensToAdd, dryRun)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  });
