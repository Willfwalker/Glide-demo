require('dotenv').config();

const admin = require('firebase-admin');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Initialize Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();

async function setupManualTrial(userId, plan) {
  try {
    console.log(`\n🚀 Setting up manual trial for user: ${userId}`);
    console.log(`📦 Plan: ${plan}`);

    // Token allocation per plan
    const tokenAllocation = {
      glide: 20,
      pro: 100,
      ultimate: 300
    };

    // Get user's email from Firestore
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();

    if (!userData) {
      console.error('❌ User not found in Firestore');
      return;
    }

    console.log(`📧 User email: ${userData.email || 'No email found'}`);

    // Check if user has a Stripe customer ID and fetch subscription
    let stripeSubscriptionId = null;
    let stripeCustomerId = userData.stripeCustomerId;

    if (stripeCustomerId) {
      console.log(`\n🔍 Checking Stripe for existing subscriptions...`);
      console.log(`Customer ID: ${stripeCustomerId}`);

      // List subscriptions for this customer
      const subscriptions = await stripe.subscriptions.list({
        customer: stripeCustomerId,
        limit: 1,
        status: 'all'
      });

      if (subscriptions.data.length > 0) {
        const subscription = subscriptions.data[0];
        stripeSubscriptionId = subscription.id;
        console.log(`✅ Found Stripe subscription: ${stripeSubscriptionId}`);
        console.log(`   Status: ${subscription.status}`);
        console.log(`   Plan: ${subscription.items.data[0]?.price?.id || 'Unknown'}`);
      } else {
        console.log(`⚠️ No subscriptions found in Stripe for this customer`);
      }
    } else {
      console.log(`⚠️ No Stripe customer ID found in Firestore`);
    }

    // Calculate trial end date (14 days from now)
    const now = new Date();
    const trialEnd = new Date(now.getTime() + (14 * 24 * 60 * 60 * 1000)); // 14 days
    const trialEndTimestamp = admin.firestore.Timestamp.fromDate(trialEnd);
    const nowTimestamp = admin.firestore.Timestamp.fromDate(now);

    // Prepare subscription data
    const subscriptionData = {
      subscription: {
        status: 'trialing',
        plan: plan,
        stripeSubscriptionId: stripeSubscriptionId,
        currentPeriodEnd: trialEndTimestamp,
        trialEnd: trialEndTimestamp,
        cancelAtPeriodEnd: false
      },
      tokens: {
        monthlyBalance: tokenAllocation[plan],
        addonBalance: 0,
        totalUsed: 0,
        currentPeriodUsed: 0,
        lastRefill: nowTimestamp
      }
    };

    // Update Firestore
    console.log(`\n📝 Writing to Firestore...`);
    await db.collection('users').doc(userId).update(subscriptionData);
    console.log(`✅ Updated user document`);

    // Create initial token transaction log
    const txRef = db.collection('users').doc(userId).collection('token_transactions').doc();
    await txRef.set({
      type: 'refill',
      amount: tokenAllocation[plan],
      balance: tokenAllocation[plan],
      timestamp: nowTimestamp,
      metadata: {
        reason: 'trial_start',
        plan: plan,
        note: 'Manual trial setup - 14 days'
      }
    });
    console.log(`✅ Created transaction log entry`);

    // Print summary
    console.log(`\n✨ Trial Setup Complete!`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`👤 User ID: ${userId}`);
    console.log(`📧 Email: ${userData.email || 'N/A'}`);
    console.log(`📦 Plan: ${plan.toUpperCase()}`);
    console.log(`🎫 Tokens: ${tokenAllocation[plan]} monthly tokens`);
    console.log(`📅 Trial ends: ${trialEnd.toLocaleString()}`);
    console.log(`🔑 Stripe Subscription ID: ${stripeSubscriptionId || 'Not found'}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`\n✅ User can now access all AI tools with ${tokenAllocation[plan]} tokens!`);

  } catch (error) {
    console.error('\n❌ Error setting up trial:', error);
    console.error(error.stack);
  } finally {
    process.exit();
  }
}

// Get arguments from command line
const userId = process.argv[2];
const plan = process.argv[3] || 'ultimate';

if (!userId) {
  console.error('❌ Please provide a user ID');
  console.log('Usage: node setupManualTrial.js <userId> [plan]');
  console.log('Example: node setupManualTrial.js WcbTUmKk9lRLhSueEk9LxzKvoMf2 ultimate');
  process.exit(1);
}

// Validate plan
if (!['glide', 'pro', 'ultimate'].includes(plan)) {
  console.error('❌ Invalid plan. Must be: glide, pro, or ultimate');
  process.exit(1);
}

// Run the setup
setupManualTrial(userId, plan);
