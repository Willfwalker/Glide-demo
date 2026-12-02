#!/usr/bin/env node

/**
 * Error Analytics Script
 *
 * Analyzes error data including:
 * - Error counts by type
 * - Most common errors
 * - Error trends
 * - Affected users
 * - Error details
 *
 * Usage:
 *   node expressjs-backend/scripts/error-analytics.js [days]
 *
 * Examples:
 *   node expressjs-backend/scripts/error-analytics.js        # Last 7 days
 *   node expressjs-backend/scripts/error-analytics.js 30     # Last 30 days
 */

const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');
const readline = require('readline');
const fs = require('fs');

// Load environment variables
const envPath = path.join(__dirname, '..', '.env');
dotenv.config({ path: envPath });

// Initialize Firebase Admin SDK
let db;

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

  db = admin.firestore();
} catch (error) {
  console.error('✗ Error initializing Firebase Admin SDK:', error.message);
  process.exit(1);
}

/**
 * Get user's display name from Firebase settings
 */
async function getUserDisplayName(userId) {
  try {
    const settingsRef = db.collection('users').doc(userId).collection('settings').doc('config');
    const settingsDoc = await settingsRef.get();

    if (settingsDoc.exists) {
      const settings = settingsDoc.data();
      return settings.profile?.displayName || 'Unknown';
    }

    return 'Unknown';
  } catch (error) {
    console.error(`Error getting display name for user ${userId}:`, error);
    return 'Unknown';
  }
}

/**
 * Get date N days ago in YYYY-MM-DD format
 */
function getDateDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Prompt user for input
 */
function promptUser(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

/**
 * Export data to CSV
 */
function exportToCSV(data, filename, headers) {
  try {
    // Ensure analytics/csv-analytics directory exists
    const csvDir = 'analytics/csv-analytics';
    if (!fs.existsSync(csvDir)) {
      fs.mkdirSync(csvDir, { recursive: true });
    }

    const csvHeaders = headers.join(',');
    const csvRows = data.map(row =>
      headers.map(header => {
        const value = row[header] || '';
        const escaped = String(value).replace(/"/g, '""');
        return escaped.includes(',') || escaped.includes('\n') ? `"${escaped}"` : escaped;
      }).join(',')
    );

    const csvContent = [csvHeaders, ...csvRows].join('\n');
    const filepath = `${csvDir}/${filename}`;
    fs.writeFileSync(filepath, csvContent);
    console.log(`\n✓ Data exported to ${filepath}\n`);
    return true;
  } catch (error) {
    console.error(`\n✗ Error exporting to CSV: ${error.message}\n`);
    return false;
  }
}

/**
 * Get error analytics
 */
async function getErrorAnalytics(days = 7) {
  try {
    const startDate = getDateDaysAgo(days);
    const startTimestamp = admin.firestore.Timestamp.fromDate(new Date(startDate));

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  ERROR ANALYTICS - Last ${days} Days`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📊 Fetching errors from ${startDate}...\n`);

    const errorsRef = db.collection('analytics').doc('errors').collection('entries');
    const snapshot = await errorsRef.where('timestamp', '>=', startTimestamp).get();

    if (snapshot.empty) {
      console.log('✓ No errors found! 🎉\n');
      return;
    }

    const errors = [];
    const errorsByType = {};
    const errorsByEndpoint = {};
    const errorsByDate = {};
    const affectedUsers = new Set();
    const errorDetails = [];

    snapshot.forEach(doc => {
      const data = doc.data();
      const errorType = data.errorType || 'unknown';
      const endpoint = data.endpoint || 'unknown';
      const date = data.date || 'unknown';
      const userId = data.userId;

      errors.push(data);

      // Count by type
      errorsByType[errorType] = (errorsByType[errorType] || 0) + 1;

      // Count by endpoint
      errorsByEndpoint[endpoint] = (errorsByEndpoint[endpoint] || 0) + 1;

      // Count by date
      errorsByDate[date] = (errorsByDate[date] || 0) + 1;

      // Track affected users
      if (userId && userId !== 'anonymous') {
        affectedUsers.add(userId);
      }

      // Collect error details
      errorDetails.push({
        type: errorType,
        endpoint,
        message: data.errorMessage || 'No message',
        date,
        timestamp: data.timestamp?.toDate?.()?.toISOString() || 'Unknown',
        userId: userId || 'anonymous',
        deviceType: data.deviceType || 'unknown',
        context: JSON.stringify(data.context || {})
      });
    });

    // Display results
    console.log('⚠️  ERROR SUMMARY\n');
    console.log(`   Total Errors: ${errors.length}`);
    console.log(`   Affected Users: ${affectedUsers.size}\n`);

    // Errors by type
    console.log('📊 ERRORS BY TYPE\n');
    console.log('─────────────────────────────────────────────────────────────────');
    
    const sortedByType = Object.entries(errorsByType)
      .sort((a, b) => b[1] - a[1]);

    sortedByType.forEach(([type, count]) => {
      const percentage = ((count / errors.length) * 100).toFixed(1);
      console.log(`   ${type}: ${count} (${percentage}%)`);
    });

    console.log('─────────────────────────────────────────────────────────────────\n');

    // Errors by endpoint
    console.log('🔗 ERRORS BY ENDPOINT\n');
    console.log('─────────────────────────────────────────────────────────────────');
    
    const sortedByEndpoint = Object.entries(errorsByEndpoint)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    sortedByEndpoint.forEach(([endpoint, count]) => {
      const percentage = ((count / errors.length) * 100).toFixed(1);
      console.log(`   ${endpoint}: ${count} (${percentage}%)`);
    });

    console.log('─────────────────────────────────────────────────────────────────\n');

    // Daily trend
    console.log('📅 DAILY ERROR TREND\n');
    console.log('─────────────────────────────────────────────────────────────────');
    
    const sortedDates = Object.keys(errorsByDate).sort();
    sortedDates.forEach(date => {
      console.log(`   ${date}: ${errorsByDate[date]} errors`);
    });

    console.log('─────────────────────────────────────────────────────────────────\n');

    // Most common error messages
    console.log('💬 MOST COMMON ERROR MESSAGES\n');
    console.log('─────────────────────────────────────────────────────────────────');
    
    const errorMessages = {};
    errors.forEach(error => {
      const key = `${error.errorType}:${error.errorMessage}`;
      if (!errorMessages[key]) {
        errorMessages[key] = {
          type: error.errorType,
          message: error.errorMessage || 'No message',
          count: 0,
          endpoints: new Set()
        };
      }
      errorMessages[key].count++;
      errorMessages[key].endpoints.add(error.endpoint || 'unknown');
    });

    const sortedMessages = Object.values(errorMessages)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    sortedMessages.forEach((error, index) => {
      console.log(`\n${index + 1}. ${error.type}`);
      console.log(`   Message: ${error.message}`);
      console.log(`   Count: ${error.count}`);
      console.log(`   Endpoints: ${Array.from(error.endpoints).join(', ')}`);
    });

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Affected users
    if (affectedUsers.size > 0) {
      console.log(`👥 AFFECTED USERS (${affectedUsers.size})\n`);
      console.log('─────────────────────────────────────────────────────────────────');
      
      const userErrorCounts = {};
      errors.forEach(error => {
        const userId = error.userId;
        if (userId && userId !== 'anonymous') {
          userErrorCounts[userId] = (userErrorCounts[userId] || 0) + 1;
        }
      });

      const sortedUsers = Object.entries(userErrorCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      for (const [userId, count] of sortedUsers) {
        const userName = await getUserDisplayName(userId);
        console.log(`   ${userName}: ${count} errors`);
      }

      console.log('─────────────────────────────────────────────────────────────────\n');
    }

    console.log('═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export detailed error data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `errors_${startDate}_to_${getDateDaysAgo(0)}.csv`;
      const headers = ['type', 'endpoint', 'message', 'date', 'timestamp', 'userId', 'deviceType', 'context'];
      exportToCSV(errorDetails, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching error analytics:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    const args = process.argv.slice(2);
    const days = args[0] ? parseInt(args[0]) : 7;

    if (isNaN(days) || days < 1) {
      console.error('✗ Invalid number of days. Please provide a positive number.');
      console.error('  Example: node expressjs-backend/scripts/error-analytics.js 30');
      process.exit(1);
    }

    await getErrorAnalytics(days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

