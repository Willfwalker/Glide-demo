#!/usr/bin/env node

/**
 * User Engagement Analytics Script
 *
 * Analyzes how long users spend on the app including:
 * - Average session duration
 * - Total time spent per user
 * - Daily active time
 * - Page view patterns
 * - Engagement trends
 *
 * Usage:
 *   node expressjs-backend/scripts/user-engagement-analytics.js [days]
 *
 * Examples:
 *   node expressjs-backend/scripts/user-engagement-analytics.js        # Last 7 days
 *   node expressjs-backend/scripts/user-engagement-analytics.js 30     # Last 30 days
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
 * Get date N days ago
 */
function getDateDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

/**
 * Format duration in human-readable format
 */
function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  } else if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${seconds}s`;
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
 * Get user engagement analytics
 */
async function getUserEngagementAnalytics(days = 7) {
  try {
    const startDate = getDateDaysAgo(days);
    const startDateStr = startDate.toISOString().split('T')[0];
    const startTimestamp = admin.firestore.Timestamp.fromDate(startDate);

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  USER ENGAGEMENT ANALYTICS - Last ${days} Days`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📊 Analyzing user engagement from ${startDateStr}...\n`);

    // 1. Get session data
    const sessionsRef = db.collection('analytics').doc('sessions').collection('entries');
    const sessionsSnapshot = await sessionsRef.where('timestamp', '>=', startTimestamp).get();

    const userSessions = {};
    let totalSessionDuration = 0;
    let sessionCount = 0;
    const deviceSessions = { mobile: 0, tablet: 0, desktop: 0 };

    sessionsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      const duration = data.duration || 0;
      const device = data.deviceType || 'unknown';

      if (!userSessions[userId]) {
        userSessions[userId] = {
          totalTime: 0,
          sessionCount: 0,
          sessions: []
        };
      }

      userSessions[userId].totalTime += duration;
      userSessions[userId].sessionCount++;
      userSessions[userId].sessions.push({
        duration,
        device,
        timestamp: data.timestamp?.toDate?.() || new Date()
      });

      totalSessionDuration += duration;
      sessionCount++;

      if (device !== 'unknown') {
        deviceSessions[device] = (deviceSessions[device] || 0) + 1;
      }
    });

    // 2. Get page duration data
    const pageDurationsRef = db.collection('analytics').doc('pageDurations').collection('entries');
    const pageDurationsSnapshot = await pageDurationsRef.where('timestamp', '>=', startTimestamp).get();

    const userPageTime = {};
    const pageStats = {};
    let totalPageDuration = 0;

    pageDurationsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      const page = data.page || 'unknown';
      const duration = data.duration || 0;

      userPageTime[userId] = (userPageTime[userId] || 0) + duration;
      totalPageDuration += duration;

      if (!pageStats[page]) {
        pageStats[page] = { totalTime: 0, count: 0 };
      }
      pageStats[page].totalTime += duration;
      pageStats[page].count++;
    });

    // 3. Get page view data
    const pageViewsRef = db.collection('analytics').doc('pageViews').collection('entries');
    const pageViewsSnapshot = await pageViewsRef.where('timestamp', '>=', startTimestamp).get();

    const userPageViews = {};
    let totalPageViews = 0;

    pageViewsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;

      userPageViews[userId] = (userPageViews[userId] || 0) + 1;
      totalPageViews++;
    });

    // Calculate statistics
    const uniqueUsers = new Set([
      ...Object.keys(userSessions),
      ...Object.keys(userPageTime),
      ...Object.keys(userPageViews)
    ]);

    console.log('⏱️  SESSION ANALYTICS\n');
    console.log('─────────────────────────────────────────────────────────────────');
    
    if (sessionCount > 0) {
      const avgSessionDuration = totalSessionDuration / sessionCount;
      console.log(`   Total Sessions: ${sessionCount}`);
      console.log(`   Avg Session Duration: ${formatDuration(avgSessionDuration)}`);
      console.log(`   Total Session Time: ${formatDuration(totalSessionDuration)}`);
      console.log(`   Unique Users: ${uniqueUsers.size}`);
      console.log(`   Avg Sessions/User: ${(sessionCount / uniqueUsers.size).toFixed(1)}`);
    } else {
      console.log('   No session data available');
    }

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Average time per user
    console.log('👤 TIME SPENT PER USER\n');
    console.log('─────────────────────────────────────────────────────────────────');

    if (Object.keys(userSessions).length > 0) {
      const userTimeData = Object.entries(userSessions).map(([userId, data]) => ({
        userId,
        totalTime: data.totalTime,
        sessionCount: data.sessionCount,
        avgSessionTime: data.totalTime / data.sessionCount
      })).sort((a, b) => b.totalTime - a.totalTime);

      const totalUserTime = userTimeData.reduce((sum, user) => sum + user.totalTime, 0);
      const avgTimePerUser = totalUserTime / userTimeData.length;

      console.log(`   Avg Time/User: ${formatDuration(avgTimePerUser)}`);
      console.log(`   Median Time/User: ${formatDuration(userTimeData[Math.floor(userTimeData.length / 2)].totalTime)}`);
      console.log(`   Most Active User: ${formatDuration(userTimeData[0].totalTime)}`);
      console.log(`   Least Active User: ${formatDuration(userTimeData[userTimeData.length - 1].totalTime)}`);

      console.log('\n   Top 10 Most Active Users:');
      for (let i = 0; i < Math.min(10, userTimeData.length); i++) {
        const user = userTimeData[i];
        const userName = await getUserDisplayName(user.userId);

        console.log(`     ${i + 1}. ${userName}`);
        console.log(`        Total Time: ${formatDuration(user.totalTime)}`);
        console.log(`        Sessions: ${user.sessionCount}`);
        console.log(`        Avg/Session: ${formatDuration(user.avgSessionTime)}`);
      }
    } else {
      console.log('   No user session data available');
    }

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Page engagement
    console.log('📄 PAGE ENGAGEMENT\n');
    console.log('─────────────────────────────────────────────────────────────────');

    if (Object.keys(pageStats).length > 0) {
      const sortedPages = Object.entries(pageStats)
        .map(([page, stats]) => ({
          page,
          totalTime: stats.totalTime,
          count: stats.count,
          avgTime: stats.totalTime / stats.count
        }))
        .sort((a, b) => b.totalTime - a.totalTime)
        .slice(0, 10);

      console.log('   Top 10 Pages by Time Spent:\n');
      sortedPages.forEach((page, index) => {
        console.log(`   ${index + 1}. ${page.page}`);
        console.log(`      Total Time: ${formatDuration(page.totalTime)}`);
        console.log(`      Views: ${page.count}`);
        console.log(`      Avg Time: ${formatDuration(page.avgTime)}`);
      });
    } else {
      console.log('   No page duration data available');
    }

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Device breakdown
    console.log('📱 DEVICE USAGE\n');
    console.log('─────────────────────────────────────────────────────────────────');

    if (sessionCount > 0) {
      Object.entries(deviceSessions).forEach(([device, count]) => {
        const percentage = ((count / sessionCount) * 100).toFixed(1);
        console.log(`   ${device}: ${count} sessions (${percentage}%)`);
      });
    } else {
      console.log('   No device data available');
    }

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Daily engagement trend
    console.log('📅 DAILY ENGAGEMENT TREND\n');
    console.log('─────────────────────────────────────────────────────────────────');

    const dailyEngagement = {};
    
    sessionsSnapshot.forEach(doc => {
      const data = doc.data();
      const date = data.timestamp?.toDate?.().toISOString().split('T')[0] || 'unknown';
      
      if (!dailyEngagement[date]) {
        dailyEngagement[date] = {
          sessions: 0,
          totalTime: 0,
          users: new Set()
        };
      }
      
      dailyEngagement[date].sessions++;
      dailyEngagement[date].totalTime += data.duration || 0;
      dailyEngagement[date].users.add(data.userId);
    });

    const sortedDates = Object.keys(dailyEngagement).sort();
    
    if (sortedDates.length > 0) {
      sortedDates.forEach(date => {
        const data = dailyEngagement[date];
        const avgSessionTime = data.totalTime / data.sessions;
        console.log(`   ${date}:`);
        console.log(`     Users: ${data.users.size}`);
        console.log(`     Sessions: ${data.sessions}`);
        console.log(`     Total Time: ${formatDuration(data.totalTime)}`);
        console.log(`     Avg Session: ${formatDuration(avgSessionTime)}`);
      });
    } else {
      console.log('   No daily engagement data available');
    }

    console.log('\n═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export user engagement data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const csvData = Object.entries(userSessions).map(([userId, data]) => ({
        userId,
        totalTimeMs: data.totalTime,
        totalTimeFormatted: formatDuration(data.totalTime),
        sessionCount: data.sessionCount,
        avgSessionTimeMs: data.totalTime / data.sessionCount,
        avgSessionTimeFormatted: formatDuration(data.totalTime / data.sessionCount)
      })).sort((a, b) => b.totalTimeMs - a.totalTimeMs);

      const filename = `user_engagement_${startDateStr}_to_${new Date().toISOString().split('T')[0]}.csv`;
      const headers = ['userId', 'totalTimeMs', 'totalTimeFormatted', 'sessionCount', 'avgSessionTimeMs', 'avgSessionTimeFormatted'];
      exportToCSV(csvData, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching user engagement analytics:', error);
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
      console.error('  Example: node expressjs-backend/scripts/user-engagement-analytics.js 30');
      process.exit(1);
    }

    await getUserEngagementAnalytics(days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

