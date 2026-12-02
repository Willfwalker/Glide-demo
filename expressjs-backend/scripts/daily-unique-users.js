#!/usr/bin/env node

/**
 * Daily Unique Users Analytics Script
 *
 * Analyzes unique users per day since analytics tracking began.
 * Shows:
 * - Number of unique users for each day
 * - Day-over-day growth
 * - Cumulative unique users
 * - Daily engagement patterns
 *
 * Usage:
 *   node expressjs-backend/scripts/daily-unique-users.js [start-date] [end-date]
 *
 * Examples:
 *   node expressjs-backend/scripts/daily-unique-users.js                           # All available data
 *   node expressjs-backend/scripts/daily-unique-users.js 2025-10-13 2025-11-24     # Specific date range
 *
 * The script will automatically detect the earliest analytics data
 * and calculate daily metrics from that point to now, or use the provided date range.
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
 * Format date as YYYY-MM-DD
 */
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get day of week name
 */
function getDayOfWeek(date) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[date.getDay()];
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
 * Get all dates between start and end (inclusive)
 */
function getDateRange(startDate, endDate) {
  const dates = [];
  const current = new Date(startDate);
  const end = new Date(endDate);

  while (current <= end) {
    dates.push(formatDate(current));
    current.setDate(current.getDate() + 1);
  }

  return dates;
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
 * Get daily unique users analytics
 */
async function getDailyUniqueUsers(customStartDate = null, customEndDate = null) {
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

    // Parse login data and organize by day
    const dailyUsers = new Map(); // key: "YYYY-MM-DD" -> value: Set of userIds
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

      // Add to daily users
      if (!dailyUsers.has(date)) {
        dailyUsers.set(date, new Set());
      }
      dailyUsers.get(date).add(userId);
    });

    if (!earliestDate || !latestDate) {
      console.log('ℹ️  Could not determine date range from data.');
      return;
    }

    // Use custom date range if provided, otherwise use data range
    const startDate = customStartDate ? new Date(customStartDate) : earliestDate;
    const endDate = customEndDate ? new Date(customEndDate) : latestDate;

    // Validate custom dates are within available data range
    if (customStartDate || customEndDate) {
      if (startDate < earliestDate || endDate > latestDate) {
        console.log(`⚠️  Warning: Requested range (${formatDate(startDate)} to ${formatDate(endDate)}) extends beyond available data (${formatDate(earliestDate)} to ${formatDate(latestDate)})`);
        console.log(`   Using intersection of requested range and available data.\n`);
      }
    }

    // Get all dates in range (including days with 0 users)
    const allDates = getDateRange(startDate, endDate);

    // Calculate metrics
    const allTimeUsers = new Set();
    const dailyMetrics = [];
    let previousDayUsers = 0;

    for (const date of allDates) {
      const users = dailyUsers.get(date) || new Set();
      const userCount = users.size;

      // Add to all-time users
      users.forEach(userId => allTimeUsers.add(userId));

      // Calculate new users for this day
      const newUsers = new Set();
      users.forEach(userId => {
        const firstDate = formatDate(userFirstSeen.get(userId));
        if (firstDate === date) {
          newUsers.add(userId);
        }
      });

      // Calculate growth
      const growth = previousDayUsers === 0 ? 0 : ((userCount - previousDayUsers) / previousDayUsers) * 100;

      const dateObj = new Date(date);
      const dayOfWeek = getDayOfWeek(dateObj);

      dailyMetrics.push({
        date,
        dayOfWeek,
        uniqueUsers: userCount,
        newUsers: newUsers.size,
        cumulativeUsers: allTimeUsers.size,
        dayOverDayGrowth: growth,
        dayOverDayChange: userCount - previousDayUsers
      });

      previousDayUsers = userCount;
    }

    // Display results
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  DAILY UNIQUE USERS ANALYTICS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📅 Analysis Period:`);
    console.log(`   From: ${formatDate(startDate)}`);
    console.log(`   To:   ${formatDate(endDate)}`);
    console.log(`   Total Days: ${allDates.length}\n`);

    console.log(`👥 User Statistics:`);
    console.log(`   Total Unique Users (All Time): ${allTimeUsers.size}`);
    console.log(`   Avg Users/Day: ${(allTimeUsers.size / allDates.length).toFixed(1)}\n`);

    console.log('📊 DAILY BREAKDOWN:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    dailyMetrics.forEach((metric, index) => {
      const growthSymbol = metric.dayOverDayChange > 0 ? '↑' : metric.dayOverDayChange < 0 ? '↓' : '→';
      const growthColor = metric.dayOverDayChange > 0 ? '+' : '';

      console.log(`Day ${index + 1}: ${metric.date} (${metric.dayOfWeek})`);
      console.log(`   Unique Users: ${metric.uniqueUsers}`);
      console.log(`   New Users: ${metric.newUsers}`);
      console.log(`   Cumulative Users: ${metric.cumulativeUsers}`);

      if (index > 0) {
        console.log(`   Day-over-Day: ${growthSymbol} ${growthColor}${metric.dayOverDayChange} users (${metric.dayOverDayGrowth.toFixed(1)}%)`);
      }

      console.log('─────────────────────────────────────────────────────────────────');
    });

    console.log('');

    // Calculate weekly patterns
    console.log('📈 WEEKLY PATTERN INSIGHTS:\n');
    console.log('─────────────────────────────────────────────────────────────────');

    const dayOfWeekStats = {};
    dailyMetrics.forEach(metric => {
      if (!dayOfWeekStats[metric.dayOfWeek]) {
        dayOfWeekStats[metric.dayOfWeek] = { total: 0, count: 0, days: [] };
      }
      dayOfWeekStats[metric.dayOfWeek].total += metric.uniqueUsers;
      dayOfWeekStats[metric.dayOfWeek].count++;
      dayOfWeekStats[metric.dayOfWeek].days.push(metric.uniqueUsers);
    });

    const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    daysOrder.forEach(day => {
      if (dayOfWeekStats[day]) {
        const avg = dayOfWeekStats[day].total / dayOfWeekStats[day].count;
        console.log(`   ${day}: Avg ${avg.toFixed(1)} users (${dayOfWeekStats[day].count} occurrences)`);
      }
    });

    console.log('─────────────────────────────────────────────────────────────────\n');

    // Show peak day
    const peakDay = dailyMetrics.reduce((max, curr) =>
      curr.uniqueUsers > max.uniqueUsers ? curr : max
    );

    console.log(`🏆 Peak Day: ${peakDay.date} (${peakDay.dayOfWeek})`);
    console.log(`   Unique Users: ${peakDay.uniqueUsers}`);
    console.log(`   New Users: ${peakDay.newUsers}\n`);

    // Show days with no users
    const zeroDays = dailyMetrics.filter(m => m.uniqueUsers === 0);
    if (zeroDays.length > 0) {
      console.log(`📉 Days with No Users: ${zeroDays.length}`);
      console.log(`   Dates: ${zeroDays.map(d => d.date).join(', ')}\n`);
    }

    // Recent trend (only show if we have at least 7 days)
    if (dailyMetrics.length >= 7) {
      const recentDays = dailyMetrics.slice(-7);
      const avgRecentUsers = recentDays.reduce((sum, d) => sum + d.uniqueUsers, 0) / recentDays.length;
      const avgRecentChange = recentDays.reduce((sum, d) => sum + d.dayOverDayChange, 0) / recentDays.length;

      console.log(`📊 Recent Trend (Last 7 Days):`);
      console.log(`   Avg Daily Users: ${avgRecentUsers.toFixed(1)}`);
      console.log(`   Avg Day-over-Day Change: ${avgRecentChange > 0 ? '+' : ''}${avgRecentChange.toFixed(1)} users\n`);
    }

    // User acquisition summary
    const totalNewUsers = dailyMetrics.reduce((sum, d) => sum + d.newUsers, 0);
    console.log(`👤 User Acquisition:`);
    console.log(`   Total New Users: ${totalNewUsers}`);
    console.log(`   Avg New Users/Day: ${(totalNewUsers / allDates.length).toFixed(2)}\n`);

    console.log('═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `daily_unique_users_${formatDate(startDate)}_to_${formatDate(endDate)}.csv`;
      const headers = [
        'date',
        'dayOfWeek',
        'uniqueUsers',
        'newUsers',
        'cumulativeUsers',
        'dayOverDayChange',
        'dayOverDayGrowth'
      ];

      exportToCSV(dailyMetrics, filename, headers);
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
        const daysSinceFirst = Math.floor((endDate - firstSeen) / (1000 * 60 * 60 * 24));
        const daysSinceLast = Math.floor((endDate - lastSeen) / (1000 * 60 * 60 * 24));

        userDetails.push({
          userId,
          displayName,
          firstSeen: formatDate(firstSeen),
          lastSeen: formatDate(lastSeen),
          daysSinceFirstSeen: daysSinceFirst,
          daysSinceLastSeen: daysSinceLast,
          status: daysSinceLast <= 1 ? 'Active Today' : daysSinceLast <= 7 ? 'Active This Week' : daysSinceLast <= 30 ? 'Recently Active' : 'Inactive'
        });
      }

      userDetails.sort((a, b) => new Date(a.firstSeen) - new Date(b.firstSeen));

      const userFilename = `user_details_daily_${formatDate(startDate)}_to_${formatDate(endDate)}.csv`;
      const userHeaders = [
        'userId',
        'displayName',
        'firstSeen',
        'lastSeen',
        'daysSinceFirstSeen',
        'daysSinceLastSeen',
        'status'
      ];

      exportToCSV(userDetails, userFilename, userHeaders);
    }

  } catch (error) {
    console.error('✗ Error fetching daily unique users:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    const args = process.argv.slice(2);

    let startDate = null;
    let endDate = null;

    if (args.length === 2) {
      startDate = args[0];
      endDate = args[1];

      if (!isValidDate(startDate) || !isValidDate(endDate)) {
        console.error('✗ Invalid date format. Please use YYYY-MM-DD format.');
        console.error('  Example: node expressjs-backend/scripts/daily-unique-users.js 2025-10-13 2025-11-24');
        process.exit(1);
      }

      if (new Date(startDate) > new Date(endDate)) {
        console.error('✗ Start date must be before or equal to end date.');
        process.exit(1);
      }
    } else if (args.length === 1) {
      console.error('✗ Please provide both start and end dates, or no dates for all available data.');
      console.error('  Usage: node expressjs-backend/scripts/daily-unique-users.js [start-date] [end-date]');
      console.error('  Example: node expressjs-backend/scripts/daily-unique-users.js 2025-10-13 2025-11-24');
      process.exit(1);
    } else if (args.length > 2) {
      console.error('✗ Too many arguments.');
      console.error('  Usage: node expressjs-backend/scripts/daily-unique-users.js [start-date] [end-date]');
      process.exit(1);
    }

    await getDailyUniqueUsers(startDate, endDate);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();
