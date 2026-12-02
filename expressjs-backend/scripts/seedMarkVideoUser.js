require('dotenv').config();

const admin = require('firebase-admin');

// Initialize Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();
const auth = admin.auth();

/**
 * Seed database with MarkVideo test user
 * - Email: MarkVideo@test.com
 * - Password: Quant100!
 * - Canvas API Key for Belhaven University
 * - Lifetime free trial (Ultimate plan)
 */
async function seedMarkVideoUser() {
  const userEmail = 'MarkVideo@test.com';
  const userPassword = 'Quant100!';
  const canvasApiKey = '3019~RWF3QPcTTKCJhXVPBVuRwXxe8LCaC8rGkZ86ABMF3RQ7rKUXFCNaX8weQLAaDGca';
  const canvasUrl = 'https://belhaven.instructure.com';
  const institutionName = 'Belhaven University';

  try {
    console.log('\n🚀 Starting seed script for MarkVideo test user...\n');

    // Step 1: Create Firebase Auth user
    console.log('📝 Creating Firebase Auth user...');
    let userRecord;
    try {
      // Check if user already exists
      userRecord = await auth.getUserByEmail(userEmail);
      console.log(`⚠️  User already exists with UID: ${userRecord.uid}`);
      console.log('   Updating existing user...');

      // Update password
      await auth.updateUser(userRecord.uid, {
        password: userPassword,
        emailVerified: true
      });
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        // Create new user
        userRecord = await auth.createUser({
          email: userEmail,
          password: userPassword,
          emailVerified: true,
          displayName: 'Mark Video Test User'
        });
        console.log(`✅ Created Firebase Auth user with UID: ${userRecord.uid}`);
      } else {
        throw error;
      }
    }

    const userId = userRecord.uid;

    // Step 2: Store Canvas credentials
    console.log('\n📝 Storing Canvas credentials...');
    const credentialsData = {
      canvas_url: canvasUrl,
      api_key: canvasApiKey,
      institution_name: institutionName,
      created_at: new Date()
    };

    await db.collection('users').doc(userId).set({
      email: userEmail,
      canvas_credentials: credentialsData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    console.log(`✅ Stored Canvas credentials for ${institutionName}`);

    // Step 3: Grant lifetime free trial (Ultimate plan)
    console.log('\n📝 Granting lifetime free trial...');

    // Set subscription end date to 100 years from now (effectively "for life")
    const currentDate = new Date();
    const lifetimeEndDate = new Date();
    lifetimeEndDate.setFullYear(lifetimeEndDate.getFullYear() + 100);

    const subscriptionData = {
      status: 'active',
      plan: 'ultimate',
      stripePriceId: null, // No Stripe subscription
      stripeSubscriptionId: null, // No Stripe subscription
      currentPeriodStart: admin.firestore.Timestamp.fromDate(currentDate),
      currentPeriodEnd: admin.firestore.Timestamp.fromDate(lifetimeEndDate),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      isFreeLifetime: true, // Custom flag to identify free lifetime subscriptions
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    // Update user with lifetime subscription
    await db.collection('users').doc(userId).update({
      subscription: subscriptionData
    });

    console.log(`✅ Granted lifetime Ultimate plan subscription`);

    // Step 4: Initialize tokens for Ultimate plan (300 tokens)
    console.log('\n📝 Initializing tokens...');

    const tokenAllocation = 300; // Ultimate plan
    const bonusTokens = 250; // Bonus tokens

    const tokenData = {
      monthlyBalance: tokenAllocation,
      addonBalance: bonusTokens,
      totalUsed: 0,
      currentPeriodUsed: 0,
      lastRefill: admin.firestore.Timestamp.fromDate(currentDate)
    };

    await db.collection('users').doc(userId).update({
      tokens: tokenData
    });

    console.log(`✅ Initialized ${tokenAllocation} monthly tokens + ${bonusTokens} bonus tokens`);

    // Step 5: Create token transaction logs
    console.log('\n📝 Creating transaction logs...');

    // Monthly tokens refill log
    await db.collection('users').doc(userId).collection('token_transactions').add({
      type: 'refill',
      amount: tokenAllocation,
      balance: tokenAllocation,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        reason: 'lifetime_subscription_start',
        plan: 'ultimate',
        note: 'Lifetime free Ultimate plan for MarkVideo test user'
      }
    });

    // Bonus tokens log
    await db.collection('users').doc(userId).collection('token_transactions').add({
      type: 'addon_purchase',
      amount: bonusTokens,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metadata: {
        source: 'lifetime_bonus',
        description: 'Bonus tokens for lifetime subscription'
      }
    });

    console.log(`✅ Created transaction logs`);

    // Step 6: Log to subscription history
    console.log('\n📝 Logging to subscription history...');

    await db.collection('users').doc(userId).collection('subscription_history').add({
      eventType: 'lifetime_subscription_granted',
      plan: 'ultimate',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      note: 'Lifetime free Ultimate plan granted to MarkVideo test user'
    });

    console.log(`✅ Logged to subscription history`);

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('✨ SEED COMPLETE!');
    console.log('='.repeat(60));
    console.log(`👤 User ID: ${userId}`);
    console.log(`📧 Email: ${userEmail}`);
    console.log(`🔑 Password: ${userPassword}`);
    console.log(`🏫 Institution: ${institutionName}`);
    console.log(`🌐 Canvas URL: ${canvasUrl}`);
    console.log(`📦 Plan: Ultimate (Lifetime Free)`);
    console.log(`🎫 Tokens: ${tokenAllocation} monthly + ${bonusTokens} bonus = ${tokenAllocation + bonusTokens} total`);
    console.log(`📅 Subscription ends: ${lifetimeEndDate.toLocaleDateString()} (100 years)`);
    console.log('='.repeat(60));
    console.log('\n🎉 MarkVideo can now log in and use all AI tools!\n');

  } catch (error) {
    console.error('\n❌ Error seeding database:', error);
    console.error(error.stack);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the seed script
seedMarkVideoUser();
