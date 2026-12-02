#!/usr/bin/env node

/**
 * Daily Analytics Script
 *
 * This script reads daily login analytics from Firestore and displays:
 * - Total number of users who logged in on a specific date or date range
 * - List of email addresses of users who logged in
 * - Daily breakdown for date ranges
 *
 * Usage:
 *   node expressjs-backend/scripts/daily-analytics.js [YYYY-MM-DD] [YYYY-MM-DD]
 *
 * If no date is provided, it defaults to today's date.
 * If one date is provided, it shows analytics for that specific date.
 * If two dates are provided, it shows analytics for the date range (inclusive).
 *
 * Examples:
 *   node expressjs-backend/scripts/daily-analytics.js                         # Today's analytics
 *   node expressjs-backend/scripts/daily-analytics.js 2025-10-16              # Specific date
 *   node expressjs-backend/scripts/daily-analytics.js 2025-10-01 2025-10-17   # Date range
 */

const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');
const readline = require('readline');
const fs = require('fs');

// Load environment variables from expressjs-backend directory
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

    // Create CSV content
    const csvHeaders = headers.join(',');
    const csvRows = data.map(row =>
      headers.map(header => {
        const value = row[header] || '';
        // Escape quotes and wrap in quotes if contains comma
        const escaped = String(value).replace(/"/g, '""');
        return escaped.includes(',') ? `"${escaped}"` : escaped;
      }).join(',')
    );

    const csvContent = [csvHeaders, ...csvRows].join('\n');

    // Write to file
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
 * Get the current date in YYYY-MM-DD format (local timezone)
 */
function getCurrentDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validate date format (YYYY-MM-DD)
 */
function isValidDate(dateString) {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateString)) return false;

  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date);
}

/**
 * Get all dates between start and end date (inclusive)
 */
function getDateRange(startDate, endDate) {
  const dates = [];
  // Parse dates in UTC to avoid timezone issues
  const current = new Date(startDate + 'T00:00:00Z');
  const end = new Date(endDate + 'T00:00:00Z');

  while (current <= end) {
    const year = current.getUTCFullYear();
    const month = String(current.getUTCMonth() + 1).padStart(2, '0');
    const day = String(current.getUTCDate()).padStart(2, '0');
    dates.push(`${year}-${month}-${day}`);
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

/**
 * Get user details for login documents
 */
async function getUserDetailsFromLoginDocs(loginDocs) {
  const userDetails = [];

  for (const loginDoc of loginDocs) {
    const userId = loginDoc.data.userId;
    const loginTime = loginDoc.data.loginTime || loginDoc.data.timestamp?.toDate?.()?.toISOString() || 'Unknown';
    const date = loginDoc.data.date;

    // Get user display name from Firebase settings
    const userName = await getUserDisplayName(userId);

    userDetails.push({
      userId,
      displayName: userName,
      loginTime,
      date
    });
  }

  return userDetails;
}

/**
 * Get daily login analytics for a specific date
 */
async function getDailyAnalytics(targetDate) {
  try {
    console.log(`📊 Fetching analytics for ${targetDate}...\n`);

    // Query the dailyLogins collection for documents matching the date
    // Document IDs are in format: userId_YYYY-MM-DD
    const dailyLoginsRef = db.collection('analytics').doc('dailyLogins').collection('users');

    // Get all documents and filter by date suffix
    const snapshot = await dailyLoginsRef.get();

    if (snapshot.empty) {
      console.log('ℹ️  No login data found in the database.');
      return;
    }

    // Filter documents that match the target date
    const loginDocs = [];
    snapshot.forEach(doc => {
      const docId = doc.id;
      // Document ID format: userId_YYYY-MM-DD
      if (docId.endsWith(`_${targetDate}`)) {
        loginDocs.push({
          id: docId,
          data: doc.data()
        });
      }
    });

    if (loginDocs.length === 0) {
      console.log(`ℹ️  No users logged in on ${targetDate}`);
      return;
    }

    // Get user details
    const userDetails = await getUserDetailsFromLoginDocs(loginDocs);

    // Sort by login time
    userDetails.sort((a, b) => {
      const timeA = new Date(a.loginTime);
      const timeB = new Date(b.loginTime);
      return timeA - timeB;
    });

    // Display results
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  DAILY LOGIN ANALYTICS - ${targetDate}`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📈 Total Users Logged In: ${userDetails.length}\n`);

    console.log('👥 User Details:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    userDetails.forEach((user, index) => {
      console.log(`${index + 1}. ${user.displayName}`);
      console.log(`   Login Time: ${new Date(user.loginTime).toLocaleString()}`);
      console.log(`   User ID: ${user.userId}`);
      console.log('─────────────────────────────────────────────────────────────────');
    });

    console.log('');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `analytics_${targetDate}.csv`;
      const headers = ['displayName', 'loginTime', 'userId'];
      const csvData = userDetails.map(user => ({
        displayName: user.displayName,
        loginTime: user.loginTime,
        userId: user.userId
      }));

      exportToCSV(csvData, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching analytics:', error);
    throw error;
  }
}

/**
 * Get analytics for a date range
 */
async function getDateRangeAnalytics(startDate, endDate) {
  try {
    console.log(`📊 Fetching analytics from ${startDate} to ${endDate}...\n`);

    const dates = getDateRange(startDate, endDate);
    const dailyLoginsRef = db.collection('analytics').doc('dailyLogins').collection('users');

    // Get all documents
    const snapshot = await dailyLoginsRef.get();

    if (snapshot.empty) {
      console.log('ℹ️  No login data found in the database.');
      return;
    }

    // Filter documents that match any date in the range
    const loginDocsByDate = {};
    const allUserIds = new Set();

    snapshot.forEach(doc => {
      const docId = doc.id;
      // Document ID format: userId_YYYY-MM-DD
      for (const date of dates) {
        if (docId.endsWith(`_${date}`)) {
          if (!loginDocsByDate[date]) {
            loginDocsByDate[date] = [];
          }
          loginDocsByDate[date].push({
            id: docId,
            data: doc.data()
          });
          allUserIds.add(doc.data().userId);
          break;
        }
      }
    });

    if (Object.keys(loginDocsByDate).length === 0) {
      console.log(`ℹ️  No users logged in between ${startDate} and ${endDate}`);
      return;
    }

    // Display summary
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  DATE RANGE ANALYTICS - ${startDate} to ${endDate}`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📈 Total Unique Users: ${allUserIds.size}`);
    console.log(`📅 Date Range: ${dates.length} days\n`);

    // Daily breakdown
    console.log('📊 Daily Breakdown:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    let totalLogins = 0;
    const allUserDetails = new Map(); // userId -> user details

    for (const date of dates) {
      const loginDocs = loginDocsByDate[date] || [];
      const count = loginDocs.length;
      totalLogins += count;

      if (count > 0) {
        console.log(`${date}: ${count} user${count !== 1 ? 's' : ''}`);

        // Collect user details
        const userDetails = await getUserDetailsFromLoginDocs(loginDocs);
        userDetails.forEach(user => {
          if (!allUserDetails.has(user.userId)) {
            allUserDetails.set(user.userId, user);
          }
        });
      } else {
        console.log(`${date}: 0 users`);
      }
    }

    console.log('─────────────────────────────────────────────────────────────────');
    console.log(`\n📊 Total Logins: ${totalLogins} (including repeat logins)\n`);

    // List all unique users
    console.log('👥 All Unique Users:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    const sortedUsers = Array.from(allUserDetails.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName)
    );

    sortedUsers.forEach((user, index) => {
      console.log(`${index + 1}. ${user.displayName}`);
      console.log(`   User ID: ${user.userId}`);
      console.log('─────────────────────────────────────────────────────────────────');
    });

    console.log('');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `analytics_${startDate}_to_${endDate}.csv`;
      const headers = ['displayName', 'userId'];
      const csvData = sortedUsers.map(user => ({
        displayName: user.displayName,
        userId: user.userId
      }));

      exportToCSV(csvData, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching analytics:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    // Get date from command line argument or use today
    const args = process.argv.slice(2);

    if (args.length === 0) {
      // No arguments - use today
      const targetDate = getCurrentDate();
      await getDailyAnalytics(targetDate);
    } else if (args.length === 1) {
      // One argument - specific date
      const targetDate = args[0];

      if (!isValidDate(targetDate)) {
        console.error('✗ Invalid date format. Please use YYYY-MM-DD format.');
        console.error('  Example: node expressjs-backend/scripts/daily-analytics.js 2025-10-16');
        process.exit(1);
      }

      await getDailyAnalytics(targetDate);
    } else if (args.length === 2) {
      // Two arguments - date range
      const startDate = args[0];
      const endDate = args[1];

      if (!isValidDate(startDate) || !isValidDate(endDate)) {
        console.error('✗ Invalid date format. Please use YYYY-MM-DD format.');
        console.error('  Example: node expressjs-backend/scripts/daily-analytics.js 2025-10-01 2025-10-17');
        process.exit(1);
      }

      if (new Date(startDate) > new Date(endDate)) {
        console.error('✗ Start date must be before or equal to end date.');
        process.exit(1);
      }

      await getDateRangeAnalytics(startDate, endDate);
    } else {
      console.error('✗ Too many arguments.');
      console.error('  Usage: node expressjs-backend/scripts/daily-analytics.js [start-date] [end-date]');
      console.error('  Examples:');
      console.error('    node expressjs-backend/scripts/daily-analytics.js                         # Today');
      console.error('    node expressjs-backend/scripts/daily-analytics.js 2025-10-16              # Specific date');
      console.error('    node expressjs-backend/scripts/daily-analytics.js 2025-10-01 2025-10-17   # Date range');
      process.exit(1);
    }

    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

