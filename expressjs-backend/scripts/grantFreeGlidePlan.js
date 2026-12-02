const { db } = require('../config/firebase');
const admin = require('firebase-admin');
const tokenService = require('../services/tokenService');

/**
 * Grant all existing users a free Glide Plan ($3/month) for life
 * This script gives users an "active" subscription without a Stripe subscription ID
 * to indicate it's a lifetime free plan
 */

async function grantFreeGlidePlan() {
  try {
    console.log('🚀 Starting to grant free Glide Plan to all users...\n');

    // Get all users from Firestore
    const usersSnapshot = await db.collection('users').get();

    if (usersSnapshot.empty) {
      console.log('⚠️  No users found in database');
      return;
    }

    console.log(`📊 Found ${usersSnapshot.size} total users\n`);

    let successCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    // Set subscription end date to 100 years from now (effectively "for life")
    const currentDate = new Date();
    const lifetimeEndDate = new Date();
    lifetimeEndDate.setFullYear(lifetimeEndDate.getFullYear() + 100);

    // Process each user
    for (const userDoc of usersSnapshot.docs) {
      const userId = userDoc.id;
      const userData = userDoc.data();

      try {
        // Check if user already has an active subscription
        if (userData.subscription?.status === 'active') {
          console.log(`⏭️  Skipping ${userData.email || userId} - already has active subscription`);
          skippedCount++;
          continue;
        }

        // Create free lifetime Glide Plan subscription
        const subscriptionData = {
          status: 'active',
          plan: 'glide',
          stripePriceId: process.env.STRIPE_PRICE_GLIDE || 'price_1SehdV2W3HMcME54k7F5mtFY',
          currentPeriodStart: admin.firestore.Timestamp.fromDate(currentDate),
          currentPeriodEnd: admin.firestore.Timestamp.fromDate(lifetimeEndDate),
          cancelAtPeriodEnd: false,
          trialEnd: null,
          // NOT setting stripeSubscriptionId to indicate this is a lifetime free plan
          isFreeLifetime: true, // Custom flag to identify free lifetime subscriptions
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        // Update user with free subscription
        await db.collection('users').doc(userId).update({
          subscription: subscriptionData
        });

        // Initialize tokens for the Glide plan
        await tokenService.initializeTokens(userId, 'glide');

        // Log to subscription history
        await db.collection('users').doc(userId).collection('subscription_history').add({
          eventType: 'free_lifetime_grant',
          plan: 'glide',
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          note: 'Free Glide Plan granted for life to all existing users'
        });

        console.log(`✅ Granted free Glide Plan to: ${userData.email || userId}`);
        successCount++;

      } catch (error) {
        console.error(`❌ Error processing user ${userId}:`, error.message);
        errorCount++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Successfully granted: ${successCount} users`);
    console.log(`⏭️  Skipped (already active): ${skippedCount} users`);
    console.log(`❌ Errors: ${errorCount} users`);
    console.log(`📝 Total processed: ${usersSnapshot.size} users`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Fatal error:', error);
    throw error;
  }
}

// Run the script
grantFreeGlidePlan()
  .then(() => {
    console.log('\n🎉 Script completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Script failed:', error);
    process.exit(1);
  });
