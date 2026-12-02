require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { db } = require('../config/firebase');
const admin = require('firebase-admin');

/**
 * Manually sync a Stripe subscription to Firestore
 * Use this when webhook fails or is delayed
 */

async function syncStripeSubscription() {
  try {
    const email = process.argv[2];

    if (!email) {
      console.log('Usage: node syncStripeSubscription.js <email>');
      process.exit(1);
    }

    console.log(`🔄 Syncing Stripe subscription for: ${email}\n`);

    // Find user in Firestore
    const usersSnapshot = await db.collection('users')
      .where('email', '==', email)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      console.log('❌ User not found in Firestore with that email');
      process.exit(1);
    }

    const userDoc = usersSnapshot.docs[0];
    const userId = userDoc.id;
    const userData = userDoc.data();

    console.log(`✅ Found user: ${userId}`);
    console.log(`   Current stripeCustomerId: ${userData.stripeCustomerId || 'None'}`);
    console.log(`   Current plan: ${userData.subscription?.plan || 'None'}\n`);

    // Search for customer in Stripe
    const customers = await stripe.customers.list({
      email: email,
      limit: 1
    });

    if (customers.data.length === 0) {
      console.log('❌ No Stripe customer found with that email');
      console.log('   The checkout may not have been completed yet.');
      process.exit(1);
    }

    const customer = customers.data[0];
    console.log(`✅ Found Stripe customer: ${customer.id}\n`);

    // Update Firestore with customer ID if missing
    if (!userData.stripeCustomerId) {
      console.log('📝 Linking Stripe customer to Firestore user...');
      await db.collection('users').doc(userId).update({
        stripeCustomerId: customer.id
      });
      console.log('✅ Customer linked\n');
    }

    // Get active subscriptions
    const subscriptions = await stripe.subscriptions.list({
      customer: customer.id,
      status: 'active',
      limit: 10
    });

    if (subscriptions.data.length === 0) {
      console.log('⚠️  No active subscriptions found in Stripe');

      // Check for trialing subscriptions
      const trialingSubs = await stripe.subscriptions.list({
        customer: customer.id,
        status: 'trialing',
        limit: 10
      });

      if (trialingSubs.data.length === 0) {
        console.log('   No trialing subscriptions either');
        process.exit(1);
      }

      console.log(`✅ Found ${trialingSubs.data.length} trialing subscription(s)\n`);
      await syncSubscription(userId, trialingSubs.data[0]);
    } else {
      console.log(`✅ Found ${subscriptions.data.length} active subscription(s)\n`);
      await syncSubscription(userId, subscriptions.data[0]);
    }

  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

async function syncSubscription(userId, subscription) {
  const plan = subscription.metadata.plan || 'glide';

  console.log('📦 Subscription Details:');
  console.log(`   ID: ${subscription.id}`);
  console.log(`   Status: ${subscription.status}`);
  console.log(`   Plan: ${plan}`);
  console.log(`   Price ID: ${subscription.items.data[0].price.id}`);
  console.log(`   Period: ${new Date(subscription.current_period_start * 1000).toLocaleDateString()} - ${new Date(subscription.current_period_end * 1000).toLocaleDateString()}`);

  // Get token allocation
  const TOKEN_ALLOCATION = {
    glide: 20,
    pro: 100,
    ultimate: 300
  };

  const monthlyTokens = TOKEN_ALLOCATION[plan] || 20;

  console.log(`\n🔄 Syncing to Firestore...`);

  // Get current user data to preserve addon tokens
  const userDoc = await db.collection('users').doc(userId).get();
  const currentTokens = userDoc.data()?.tokens;
  const addonBalance = currentTokens?.addonBalance || 0;

  // Update subscription in Firestore
  const subscriptionData = {
    status: subscription.status,
    plan: plan,
    stripeSubscriptionId: subscription.id,
    stripePriceId: subscription.items.data[0].price.id,
    currentPeriodStart: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_start * 1000)),
    currentPeriodEnd: admin.firestore.Timestamp.fromDate(new Date(subscription.current_period_end * 1000)),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    trialEnd: subscription.trial_end ? admin.firestore.Timestamp.fromDate(new Date(subscription.trial_end * 1000)) : null,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.collection('users').doc(userId).update({
    subscription: subscriptionData,
    'tokens.monthlyBalance': monthlyTokens,
    'tokens.addonBalance': addonBalance,
    'tokens.currentPeriodUsed': 0,
    'tokens.lastRefill': admin.firestore.FieldValue.serverTimestamp()
  });

  // Log to history
  await db.collection('users').doc(userId).collection('subscription_history').add({
    eventType: 'manual_sync',
    eventId: subscription.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    plan: plan,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    note: 'Manually synced from Stripe'
  });

  console.log('✅ Subscription synced successfully!');
  console.log(`\n📊 Updated Details:`);
  console.log(`   Plan: ${plan}`);
  console.log(`   Monthly Tokens: ${monthlyTokens}`);
  console.log(`   Addon Tokens: ${addonBalance} (preserved)`);
  console.log(`   Total Tokens: ${monthlyTokens + addonBalance}`);
}

syncStripeSubscription()
  .then(() => {
    console.log('\n🎉 Sync complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Sync failed:', error);
    process.exit(1);
  });
