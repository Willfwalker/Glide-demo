#!/usr/bin/env node

/**
 * Weekly Unique Users Analytics Script
 *
 * Analyzes unique users per week since analytics tracking began.
 * Shows:
 * - Number of unique users for each week
 * - Week-over-week growth
 * - Cumulative unique users
 * - User retention patterns
 *
 * Usage:
 *   node expressjs-backend/scripts/weekly-unique-users.js
 *
 * The script will automatically detect the earliest analytics data
 * and calculate weekly metrics from that point to now.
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
 * Get ISO week number for a date
 */
function getISOWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return { year: d.getFullYear(), week: weekNo };
}

/**
 * Get the Monday of a given week
 */
function getMondayOfWeek(year, week) {
  const jan4 = new Date(year, 0, 4);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - (jan4.getDay() || 7) + 1);
  monday.setDate(monday.getDate() + (week - 1) * 7);
  return monday;
}

/**
 * Format date as YYYY-MM-DD
 */
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
    const csvDir = 'analytics/csv-analytics';
    if (!fs.existsSync(csvDir)) {
      fs.mkdirSync(csvDir, { recursive: true });
    }

    const csvHeaders = headers.join(',');
    const csvRows = data.map(row =>
      headers.map(header => {
        const value = row[header] || '';
        const escaped = String(value).replace(/"/g, '""');
        return escaped.includes(',') ? `"${escaped}"` : escaped;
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
 * Get weekly unique users analytics
 */
async function getWeeklyUniqueUsers() {
  try {
    console.log('📊 Fetching all login data...\n');

    // Get all daily login data
    const dailyLoginsRef = db.collection('analytics').doc('dailyLogins').collection('users');
    const snapshot = await dailyLoginsRef.get();

    if (snapshot.empty) {
      console.log('ℹ️  No login data found in the database.');
      return;
    }

    console.log(`✓ Found ${snapshot.size} login records\n`);

    // Parse login data and organize by week
    const weeklyUsers = new Map(); // key: "YYYY-W##" -> value: Set of userIds
    const userFirstSeen = new Map(); // userId -> earliest date
    const userLastSeen = new Map(); // userId -> latest date
    let earliestDate = null;
    let latestDate = null;

    snapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      const date = data.date || doc.id.split('_').slice(-3).join('-'); // Extract date from doc ID

      if (!date) return;

      const dateObj = new Date(date);

      // Track earliest and latest dates
      if (!earliestDate || dateObj < earliestDate) {
        earliestDate = dateObj;
      }
      if (!latestDate || dateObj > latestDate) {
        latestDate = dateObj;
      }

      // Track user first and last seen
      if (!userFirstSeen.has(userId) || dateObj < userFirstSeen.get(userId)) {
        userFirstSeen.set(userId, dateObj);
      }
      if (!userLastSeen.has(userId) || dateObj > userLastSeen.get(userId)) {
        userLastSeen.set(userId, dateObj);
      }

      // Get ISO week
      const { year, week } = getISOWeek(dateObj);
      const weekKey = `${year}-W${String(week).padStart(2, '0')}`;

      if (!weeklyUsers.has(weekKey)) {
        weeklyUsers.set(weekKey, new Set());
      }
      weeklyUsers.get(weekKey).add(userId);
    });

    if (!earliestDate || !latestDate) {
      console.log('ℹ️  Could not determine date range from data.');
      return;
    }

    // Sort weeks chronologically
    const sortedWeeks = Array.from(weeklyUsers.keys()).sort();

    // Calculate metrics
    const allTimeUsers = new Set();
    const weeklyMetrics = [];
    let previousWeekUsers = 0;

    for (const weekKey of sortedWeeks) {
      const users = weeklyUsers.get(weekKey);
      const userCount = users.size;

      // Add to all-time users
      users.forEach(userId => allTimeUsers.add(userId));

      // Calculate growth
      const growth = previousWeekUsers === 0 ? 0 : ((userCount - previousWeekUsers) / previousWeekUsers) * 100;

      // Get week start date
      const [yearStr, weekStr] = weekKey.split('-W');
      const year = parseInt(yearStr);
      const week = parseInt(weekStr);
      const monday = getMondayOfWeek(year, week);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);

      weeklyMetrics.push({
        weekKey,
        weekStart: formatDate(monday),
        weekEnd: formatDate(sunday),
        uniqueUsers: userCount,
        cumulativeUsers: allTimeUsers.size,
        weekOverWeekGrowth: growth,
        weekOverWeekChange: userCount - previousWeekUsers
      });

      previousWeekUsers = userCount;
    }

    // Display results
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  WEEKLY UNIQUE USERS ANALYTICS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📅 Analysis Period:`);
    console.log(`   From: ${formatDate(earliestDate)}`);
    console.log(`   To:   ${formatDate(latestDate)}`);
    console.log(`   Total Weeks: ${sortedWeeks.length}\n`);

    console.log(`👥 User Statistics:`);
    console.log(`   Total Unique Users (All Time): ${allTimeUsers.size}`);
    console.log(`   Avg Users/Week: ${(allTimeUsers.size / sortedWeeks.length).toFixed(1)}\n`);

    console.log('📊 WEEKLY BREAKDOWN:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    weeklyMetrics.forEach((metric, index) => {
      const growthSymbol = metric.weekOverWeekChange > 0 ? '↑' : metric.weekOverWeekChange < 0 ? '↓' : '→';
      const growthColor = metric.weekOverWeekChange > 0 ? '+' : '';

      console.log(`Week ${index + 1}: ${metric.weekKey} (${metric.weekStart} to ${metric.weekEnd})`);
      console.log(`   Unique Users: ${metric.uniqueUsers}`);
      console.log(`   Cumulative Users: ${metric.cumulativeUsers}`);

      if (index > 0) {
        console.log(`   Week-over-Week: ${growthSymbol} ${growthColor}${metric.weekOverWeekChange} users (${metric.weekOverWeekGrowth.toFixed(1)}%)`);
      }

      console.log('─────────────────────────────────────────────────────────────────');
    });

    console.log('');

    // Calculate retention metrics
    console.log('📈 RETENTION INSIGHTS:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    const returningUsers = new Set();
    const oneTimeUsers = new Set();

    userFirstSeen.forEach((firstDate, userId) => {
      const lastDate = userLastSeen.get(userId);
      const daysDiff = (lastDate - firstDate) / (1000 * 60 * 60 * 24);

      if (daysDiff > 7) {
        returningUsers.add(userId);
      } else {
        oneTimeUsers.add(userId);
      }
    });

    const retentionRate = (returningUsers.size / allTimeUsers.size) * 100;

    console.log(`   Returning Users (active >7 days): ${returningUsers.size} (${retentionRate.toFixed(1)}%)`);
    console.log(`   One-time Users (active ≤7 days): ${oneTimeUsers.size} (${(100 - retentionRate).toFixed(1)}%)`);
    console.log('─────────────────────────────────────────────────────────────────\n');

    // Show peak week
    const peakWeek = weeklyMetrics.reduce((max, curr) =>
      curr.uniqueUsers > max.uniqueUsers ? curr : max
    );

    console.log(`🏆 Peak Week: ${peakWeek.weekKey}`);
    console.log(`   Date Range: ${peakWeek.weekStart} to ${peakWeek.weekEnd}`);
    console.log(`   Unique Users: ${peakWeek.uniqueUsers}\n`);

    // Show growth trends
    const recentWeeks = weeklyMetrics.slice(-4);
    const avgRecentGrowth = recentWeeks.reduce((sum, w) => sum + w.weekOverWeekChange, 0) / recentWeeks.length;

    console.log(`📊 Recent Trend (Last 4 Weeks):`);
    console.log(`   Avg Week-over-Week Change: ${avgRecentGrowth > 0 ? '+' : ''}${avgRecentGrowth.toFixed(1)} users\n`);

    console.log('═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `weekly_unique_users_${formatDate(earliestDate)}_to_${formatDate(latestDate)}.csv`;
      const headers = [
        'weekKey',
        'weekStart',
        'weekEnd',
        'uniqueUsers',
        'cumulativeUsers',
        'weekOverWeekChange',
        'weekOverWeekGrowth'
      ];

      exportToCSV(weeklyMetrics, filename, headers);
    }

    // Prompt for detailed user list export
    const detailAnswer = await promptUser('Would you like to export detailed user data? (y/n): ');

    if (detailAnswer === 'y' || detailAnswer === 'yes') {
      console.log('\n📝 Fetching user details...');

      const userDetails = [];
      for (const userId of allTimeUsers) {
        const displayName = await getUserDisplayName(userId);
        const firstSeen = userFirstSeen.get(userId);
        const lastSeen = userLastSeen.get(userId);
        const firstWeek = getISOWeek(firstSeen);
        const daysSinceFirst = Math.floor((latestDate - firstSeen) / (1000 * 60 * 60 * 24));
        const daysSinceLast = Math.floor((latestDate - lastSeen) / (1000 * 60 * 60 * 24));

        userDetails.push({
          userId,
          displayName,
          firstSeen: formatDate(firstSeen),
          lastSeen: formatDate(lastSeen),
          firstWeek: `${firstWeek.year}-W${String(firstWeek.week).padStart(2, '0')}`,
          daysSinceFirstSeen: daysSinceFirst,
          daysSinceLastSeen: daysSinceLast,
          status: daysSinceLast <= 7 ? 'Active' : daysSinceLast <= 30 ? 'Recently Active' : 'Inactive'
        });
      }

      userDetails.sort((a, b) => new Date(a.firstSeen) - new Date(b.firstSeen));

      const userFilename = `user_details_${formatDate(earliestDate)}_to_${formatDate(latestDate)}.csv`;
      const userHeaders = [
        'userId',
        'displayName',
        'firstSeen',
        'lastSeen',
        'firstWeek',
        'daysSinceFirstSeen',
        'daysSinceLastSeen',
        'status'
      ];

      exportToCSV(userDetails, userFilename, userHeaders);
    }

  } catch (error) {
    console.error('✗ Error fetching weekly unique users:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    await getWeeklyUniqueUsers();
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();
