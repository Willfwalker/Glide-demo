const { db } = require('../config/firebase');

/**
 * Check a specific user's subscription status
 */

async function checkUserSubscription() {
  try {
    const userEmail = process.argv[2];

    if (!userEmail) {
      console.log('Usage: node checkUserSubscription.js <email>');
      process.exit(1);
    }

    console.log(`🔍 Checking subscription for: ${userEmail}\n`);

    // Find user by email
    const usersSnapshot = await db.collection('users')
      .where('email', '==', userEmail)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      console.log('❌ User not found with that email');
      process.exit(1);
    }

    const userDoc = usersSnapshot.docs[0];
    const userId = userDoc.id;
    const userData = userDoc.data();

    console.log('📋 USER DATA:');
    console.log('─'.repeat(60));
    console.log(`User ID: ${userId}`);
    console.log(`Email: ${userData.email}`);
    console.log(`Stripe Customer ID: ${userData.stripeCustomerId || 'None'}`);

    console.log('\n📦 SUBSCRIPTION:');
    console.log('─'.repeat(60));
    if (userData.subscription) {
      console.log(JSON.stringify(userData.subscription, null, 2));
    } else {
      console.log('No subscription data');
    }

    console.log('\n💰 TOKENS:');
    console.log('─'.repeat(60));
    if (userData.tokens) {
      console.log(JSON.stringify(userData.tokens, null, 2));
    } else {
      console.log('No token data');
    }

    console.log('\n📜 RECENT SUBSCRIPTION HISTORY:');
    console.log('─'.repeat(60));
    const historySnapshot = await db.collection('users')
      .doc(userId)
      .collection('subscription_history')
      .orderBy('timestamp', 'desc')
      .limit(5)
      .get();

    if (historySnapshot.empty) {
      console.log('No subscription history');
    } else {
      historySnapshot.docs.forEach((doc, index) => {
        const data = doc.data();
        console.log(`\n${index + 1}. ${data.eventType}`);
        console.log(`   Timestamp: ${data.timestamp?.toDate?.() || 'N/A'}`);
        console.log(`   Plan: ${data.plan || 'N/A'}`);
        console.log(`   Status: ${data.status || 'N/A'}`);
      });
    }

  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

checkUserSubscription()
  .then(() => {
    console.log('\n✅ Check complete');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Failed:', error);
    process.exit(1);
  });
