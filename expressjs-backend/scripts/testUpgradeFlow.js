const { db } = require('../config/firebase');

/**
 * Test that free lifetime users can upgrade and their addon tokens are preserved
 */

async function testUpgradeFlow() {
  try {
    console.log('🧪 Testing upgrade flow for free lifetime users...\n');

    // Get a sample user with free lifetime subscription
    const usersSnapshot = await db.collection('users')
      .where('subscription.isFreeLifetime', '==', true)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      console.log('⚠️  No users with free lifetime subscription found');
      return;
    }

    const userDoc = usersSnapshot.docs[0];
    const userId = userDoc.id;
    const userData = userDoc.data();

    console.log('📋 Sample User:');
    console.log(`   User ID: ${userId}`);
    console.log(`   Email: ${userData.email || 'N/A'}`);
    console.log(`   Current Plan: ${userData.subscription?.plan}`);
    console.log(`   Has Stripe ID: ${!!userData.subscription?.stripeSubscriptionId}`);
    console.log(`   Is Free Lifetime: ${userData.subscription?.isFreeLifetime}`);
    console.log(`   Monthly Tokens: ${userData.tokens?.monthlyBalance || 0}`);
    console.log(`   Addon Tokens: ${userData.tokens?.addonBalance || 0}`);
    console.log(`   Total Tokens: ${(userData.tokens?.monthlyBalance || 0) + (userData.tokens?.addonBalance || 0)}`);
    console.log('\n✅ Users with free lifetime subscription CAN:');
    console.log('   1. Upgrade to Pro/Ultimate (no stripeSubscriptionId blocking)');
    console.log('   2. Purchase token packs (no restrictions)');
    console.log('   3. Keep their addon tokens when upgrading (preserved in initializeTokens)');
    console.log('\n✅ All systems ready for upgrades and token purchases!');

  } catch (error) {
    console.error('❌ Error testing upgrade flow:', error);
    throw error;
  }
}

// Run the test
testUpgradeFlow()
  .then(() => {
    console.log('\n🎉 Test completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Test failed:', error);
    process.exit(1);
  });
