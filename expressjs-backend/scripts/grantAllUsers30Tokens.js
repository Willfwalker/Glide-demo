const { db } = require('../config/firebase');
const admin = require('firebase-admin');
const tokenService = require('../services/tokenService');

/**
 * Grant 30 addon tokens to all existing users
 * One-time script to ensure everyone has tokens after the monthly refill bug
 */

async function grantAllUsers30Tokens() {
  try {
    console.log('🚀 Starting to grant 30 tokens to all users...\n');

    const usersSnapshot = await db.collection('users').get();

    if (usersSnapshot.empty) {
      console.log('⚠️  No users found in database');
      return;
    }

    console.log(`📊 Found ${usersSnapshot.size} total users\n`);

    let successCount = 0;
    let errorCount = 0;

    for (const userDoc of usersSnapshot.docs) {
      const userId = userDoc.id;
      const userData = userDoc.data();

      try {
        await tokenService.purchaseAddonTokens(userId, 30, {
          source: 'manual_grant',
          reason: 'One-time grant to all users - monthly refill bug fix',
          grantedAt: new Date().toISOString()
        });

        const balance = await tokenService.checkBalance(userId);
        console.log(`✅ Granted 30 tokens to ${userData.email || userId} (new total: ${balance.total})`);
        successCount++;

      } catch (error) {
        console.error(`❌ Error granting tokens to ${userData.email || userId}:`, error.message);
        errorCount++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Successfully granted: ${successCount} users`);
    console.log(`❌ Errors: ${errorCount} users`);
    console.log(`📝 Total processed: ${usersSnapshot.size} users`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Fatal error:', error);
    throw error;
  }
}

grantAllUsers30Tokens()
  .then(() => {
    console.log('\n🎉 Script completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Script failed:', error);
    process.exit(1);
  });
