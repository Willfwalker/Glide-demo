require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { db } = require('../config/firebase');

/**
 * Find Stripe customer by email and check their subscriptions
 */

async function findStripeCustomer() {
  try {
    const email = process.argv[2];

    if (!email) {
      console.log('Usage: node findStripeCustomer.js <email>');
      process.exit(1);
    }

    console.log(`🔍 Searching Stripe for customer: ${email}\n`);

    // Search for customer in Stripe
    const customers = await stripe.customers.list({
      email: email,
      limit: 10
    });

    if (customers.data.length === 0) {
      console.log('❌ No Stripe customer found with that email');
      console.log('\nThis could mean:');
      console.log('1. The checkout session was never completed');
      console.log('2. The email used in Stripe is different');
      console.log('3. Customer creation failed');
      process.exit(0);
    }

    console.log(`✅ Found ${customers.data.length} customer(s):\n`);

    for (const customer of customers.data) {
      console.log('─'.repeat(60));
      console.log(`Customer ID: ${customer.id}`);
      console.log(`Email: ${customer.email}`);
      console.log(`Created: ${new Date(customer.created * 1000).toLocaleString()}`);
      console.log(`Metadata:`, customer.metadata);

      // Get subscriptions for this customer
      const subscriptions = await stripe.subscriptions.list({
        customer: customer.id,
        limit: 10
      });

      console.log(`\n📦 Subscriptions (${subscriptions.data.length}):`);

      if (subscriptions.data.length === 0) {
        console.log('   No subscriptions found');
      } else {
        for (const sub of subscriptions.data) {
          console.log(`\n   Subscription ID: ${sub.id}`);
          console.log(`   Status: ${sub.status}`);
          console.log(`   Plan: ${sub.metadata.plan || 'Not specified'}`);
          console.log(`   Price ID: ${sub.items.data[0]?.price.id}`);
          console.log(`   Created: ${new Date(sub.created * 1000).toLocaleString()}`);
          console.log(`   Current Period: ${new Date(sub.current_period_start * 1000).toLocaleDateString()} - ${new Date(sub.current_period_end * 1000).toLocaleDateString()}`);
          console.log(`   Metadata:`, sub.metadata);
        }
      }

      // Check if this customer is linked to a user in Firestore
      console.log('\n🔗 Firestore Link:');
      const usersSnapshot = await db.collection('users')
        .where('stripeCustomerId', '==', customer.id)
        .limit(1)
        .get();

      if (usersSnapshot.empty) {
        console.log('   ⚠️  Not linked to any Firestore user');

        // Try to find by email
        const emailSnapshot = await db.collection('users')
          .where('email', '==', email)
          .limit(1)
          .get();

        if (!emailSnapshot.empty) {
          const userData = emailSnapshot.docs[0].data();
          console.log(`   📧 Found user by email: ${emailSnapshot.docs[0].id}`);
          console.log(`   Current stripeCustomerId: ${userData.stripeCustomerId || 'None'}`);
        }
      } else {
        console.log(`   ✅ Linked to user: ${usersSnapshot.docs[0].id}`);
      }

      console.log('\n');
    }

  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

findStripeCustomer()
  .then(() => {
    console.log('✅ Search complete');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Failed:', error);
    process.exit(1);
  });
