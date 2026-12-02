#!/usr/bin/env node

/**
 * Learning Assistant Analytics Script
 *
 * Displays comprehensive analytics for the AI Learning Assistant including:
 * - User engagement metrics (unique users, total messages)
 * - Token usage statistics (prompt, completion, total tokens)
 * - Daily trends and breakdowns
 * - Top users by activity
 *
 * Usage:
 *   node learning-assistant-analytics.js [days]
 *
 * Arguments:
 *   days - Number of days to analyze (default: 7)
 *
 * Examples:
 *   node learning-assistant-analytics.js        # Last 7 days
 *   node learning-assistant-analytics.js 30     # Last 30 days
 */

const admin = require('firebase-admin');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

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
      console.error('✗ FIREBASE_SERVICE_ACCOUNT environment variable not set');
      console.error('  Please ensure your .env file is properly configured');
      process.exit(1);
    }
  }
  db = admin.firestore();
  console.log('✓ Firebase Admin SDK initialized\n');
} catch (error) {
  console.error('✗ Error initializing Firebase Admin SDK:', error.message);
  process.exit(1);
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get date string for N days ago (YYYY-MM-DD format)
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
 * Format number with commas (e.g., 1,234,567)
 */
function formatNumber(num) {
  return num.toLocaleString('en-US');
}

/**
 * Format large numbers with K/M suffixes
 */
function formatCompactNumber(num) {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
}

/**
 * Calculate percentage
 */
function percentage(part, total) {
  if (total === 0) return '0.0';
  return ((part / total) * 100).toFixed(1);
}

/**
 * Estimate cost based on Gemini 2.0 Flash pricing
 * Pricing (as of 2024):
 * - Input: $0.075 per 1M tokens
 * - Output: $0.30 per 1M tokens
 */
function estimateCost(promptTokens, completionTokens) {
  const inputCost = (promptTokens / 1000000) * 0.075;
  const outputCost = (completionTokens / 1000000) * 0.30;
  const totalCost = inputCost + outputCost;
  return {
    input: inputCost.toFixed(4),
    output: outputCost.toFixed(4),
    total: totalCost.toFixed(4)
  };
}

/**
 * Export data to CSV file
 */
function exportToCSV(data, filename, headers) {
  try {
    const csvDir = path.join(__dirname, '..', 'analytics', 'csv-analytics');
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
    const filepath = path.join(csvDir, filename);
    fs.writeFileSync(filepath, csvContent);
    console.log(`\n✓ Data exported to ${filepath}\n`);
    return true;
  } catch (error) {
    console.error(`\n✗ Error exporting to CSV: ${error.message}\n`);
    return false;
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
 * Get user display name from Firestore
 */
async function getUserDisplayName(userId) {
  try {
    const settingsRef = db.collection('users').doc(userId).collection('settings').doc('config');
    const settingsDoc = await settingsRef.get();
    if (settingsDoc.exists) {
      const settings = settingsDoc.data();
      return settings.profile?.displayName || userId.substring(0, 8);
    }
    return userId.substring(0, 8);
  } catch (error) {
    return userId.substring(0, 8);
  }
}

// ============================================================================
// MAIN ANALYTICS FUNCTION
// ============================================================================

async function getLearningAssistantAnalytics(days = 7) {
  try {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  🤖 LEARNING ASSISTANT ANALYTICS - Last ${days} Days`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    const today = new Date().toISOString().split('T')[0];
    const startDate = getDateDaysAgo(days - 1); // Include today

    // Generate array of dates to query
    const dates = [];
    for (let i = 0; i < days; i++) {
      dates.push(getDateDaysAgo(i));
    }

    // Fetch analytics data for all dates
    console.log('📥 Fetching data from Firestore...\n');

    const analyticsRef = db.collection('learningAssistantAnalytics');
    const promises = dates.map(date => analyticsRef.doc(date).get());
    const snapshots = await Promise.all(promises);

    // Aggregate data
    let totalMessages = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalTokens = 0;
    const allUniqueUsers = new Set();
    const dailyData = [];
    const userMessageCounts = {};

    snapshots.forEach(doc => {
      if (doc.exists) {
        const data = doc.data();
        const date = data.date;

        totalMessages += data.messageCount || 0;
        totalPromptTokens += data.totalPromptTokens || 0;
        totalCompletionTokens += data.totalCompletionTokens || 0;
        totalTokens += data.totalTokens || 0;

        // Track unique users across all days
        if (data.uniqueUserIds && Array.isArray(data.uniqueUserIds)) {
          data.uniqueUserIds.forEach(userId => {
            allUniqueUsers.add(userId);
            userMessageCounts[userId] = (userMessageCounts[userId] || 0) + 1;
          });
        }

        // Store daily data for trend analysis
        dailyData.push({
          date,
          messageCount: data.messageCount || 0,
          uniqueUserCount: data.uniqueUserCount || 0,
          openCount: data.openCount || 0,
          totalTokens: data.totalTokens || 0,
          promptTokens: data.totalPromptTokens || 0,
          completionTokens: data.totalCompletionTokens || 0
        });
      }
    });

    // Sort daily data by date (oldest first)
    dailyData.sort((a, b) => a.date.localeCompare(b.date));

    // ========================================================================
    // DISPLAY RESULTS
    // ========================================================================

    // 1. OVERVIEW METRICS
    console.log('📊 OVERVIEW\n');
    console.log(`   Total Messages:        ${formatNumber(totalMessages)}`);
    console.log(`   Unique Users:          ${formatNumber(allUniqueUsers.size)}`);
    console.log(`   Avg Messages/User:     ${allUniqueUsers.size > 0 ? (totalMessages / allUniqueUsers.size).toFixed(1) : '0'}`);
    console.log(`   Avg Messages/Day:      ${(totalMessages / days).toFixed(1)}`);
    console.log();

    // 2. TOKEN USAGE METRICS
    console.log('🪙 TOKEN USAGE\n');
    console.log(`   Total Tokens:          ${formatNumber(totalTokens)} (${formatCompactNumber(totalTokens)})`);
    console.log(`   ├─ Prompt Tokens:      ${formatNumber(totalPromptTokens)} (${percentage(totalPromptTokens, totalTokens)}%)`);
    console.log(`   └─ Completion Tokens:  ${formatNumber(totalCompletionTokens)} (${percentage(totalCompletionTokens, totalTokens)}%)`);
    console.log();
    console.log(`   Avg Tokens/Message:    ${totalMessages > 0 ? formatNumber(Math.round(totalTokens / totalMessages)) : '0'}`);
    console.log(`   Avg Tokens/Day:        ${formatNumber(Math.round(totalTokens / days))}`);
    console.log();

    // 3. COST ESTIMATION
    const cost = estimateCost(totalPromptTokens, totalCompletionTokens);
    console.log('💰 ESTIMATED COST (Gemini 2.0 Flash)\n');
    console.log(`   Input Cost:            $${cost.input}`);
    console.log(`   Output Cost:           $${cost.output}`);
    console.log(`   Total Cost:            $${cost.total}`);
    console.log(`   Cost per Message:      $${totalMessages > 0 ? (parseFloat(cost.total) / totalMessages).toFixed(6) : '0'}`);
    console.log(`   Cost per Day:          $${(parseFloat(cost.total) / days).toFixed(4)}`);
    console.log();

    // 4. DAILY TRENDS
    console.log('📈 DAILY BREAKDOWN\n');
    console.log('   Date         Messages  Users  Opens  Tokens       Cost');
    console.log('   ──────────────────────────────────────────────────────────');

    dailyData.forEach(day => {
      const dayCost = estimateCost(day.promptTokens, day.completionTokens);
      console.log(
        `   ${day.date}  ` +
        `${String(day.messageCount).padStart(7)}  ` +
        `${String(day.uniqueUserCount).padStart(5)}  ` +
        `${String(day.openCount).padStart(5)}  ` +
        `${formatCompactNumber(day.totalTokens).padStart(10)}  ` +
        `$${dayCost.total.padStart(6)}`
      );
    });
    console.log();

    // 5. TOP USERS BY ACTIVITY
    if (Object.keys(userMessageCounts).length > 0) {
      console.log('👥 TOP USERS BY MESSAGE COUNT\n');

      const topUsers = Object.entries(userMessageCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      for (let i = 0; i < topUsers.length; i++) {
        const [userId, messageCount] = topUsers[i];
        const displayName = await getUserDisplayName(userId);
        const userPercentage = percentage(messageCount, totalMessages);
        console.log(`   ${String(i + 1).padStart(2)}. ${displayName.padEnd(30)} ${String(messageCount).padStart(5)} messages (${userPercentage}%)`);
      }
      console.log();
    }

    // 6. ENGAGEMENT INSIGHTS
    console.log('💡 INSIGHTS\n');

    // Calculate peak day
    const peakDay = dailyData.reduce((max, day) =>
      day.messageCount > max.messageCount ? day : max
    , dailyData[0] || { date: 'N/A', messageCount: 0 });

    // Calculate average tokens per message
    const avgTokensPerMessage = totalMessages > 0 ? Math.round(totalTokens / totalMessages) : 0;

    console.log(`   📅 Peak Day:           ${peakDay.date} (${peakDay.messageCount} messages)`);
    console.log(`   💬 Avg Message Length: ~${Math.round(avgTokensPerMessage * 0.75)} words (${avgTokensPerMessage} tokens)`);

    if (dailyData.length >= 2) {
      const recentMessages = dailyData.slice(-3).reduce((sum, day) => sum + day.messageCount, 0) / Math.min(3, dailyData.length);
      const olderMessages = dailyData.slice(0, -3).reduce((sum, day) => sum + day.messageCount, 0) / Math.max(1, dailyData.length - 3);
      const trend = recentMessages > olderMessages ? '📈 Increasing' : recentMessages < olderMessages ? '📉 Decreasing' : '➡️  Stable';
      console.log(`   📊 Trend:              ${trend}`);
    }
    console.log();

    console.log('═══════════════════════════════════════════════════════════════\n');

    // ========================================================================
    // CSV EXPORT PROMPT
    // ========================================================================

    const exportAnswer = await promptUser('Would you like to export daily data to CSV? (y/n): ');

    if (exportAnswer === 'y' || exportAnswer === 'yes') {
      const csvData = dailyData.map(day => {
        const dayCost = estimateCost(day.promptTokens, day.completionTokens);
        return {
          date: day.date,
          messages: day.messageCount,
          uniqueUsers: day.uniqueUserCount,
          opens: day.openCount,
          totalTokens: day.totalTokens,
          promptTokens: day.promptTokens,
          completionTokens: day.completionTokens,
          estimatedCost: dayCost.total
        };
      });

      const headers = [
        'date',
        'messages',
        'uniqueUsers',
        'opens',
        'totalTokens',
        'promptTokens',
        'completionTokens',
        'estimatedCost'
      ];

      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `learning-assistant-analytics-${timestamp}.csv`;

      exportToCSV(csvData, filename, headers);
    }

    // User detail export
    const userExportAnswer = await promptUser('Would you like to export user activity data to CSV? (y/n): ');

    if (userExportAnswer === 'y' || userExportAnswer === 'yes') {
      console.log('\n📥 Fetching user display names...\n');

      const userCsvData = [];
      for (const [userId, messageCount] of Object.entries(userMessageCounts)) {
        const displayName = await getUserDisplayName(userId);
        userCsvData.push({
          userId,
          displayName,
          messageCount,
          percentageOfTotal: percentage(messageCount, totalMessages)
        });
      }

      userCsvData.sort((a, b) => b.messageCount - a.messageCount);

      const userHeaders = ['userId', 'displayName', 'messageCount', 'percentageOfTotal'];
      const timestamp = new Date().toISOString().split('T')[0];
      const userFilename = `learning-assistant-users-${timestamp}.csv`;

      exportToCSV(userCsvData, userFilename, userHeaders);
    }

  } catch (error) {
    console.error('✗ Error fetching analytics:', error);
    throw error;
  }
}

// ============================================================================
// MAIN ENTRY POINT
// ============================================================================

async function main() {
  try {
    const args = process.argv.slice(2);
    const days = args[0] ? parseInt(args[0]) : 7;

    if (isNaN(days) || days < 1) {
      console.error('✗ Invalid number of days. Please provide a positive number.');
      console.error('\nUsage: node learning-assistant-analytics.js [days]');
      console.error('Example: node learning-assistant-analytics.js 30');
      process.exit(1);
    }

    await getLearningAssistantAnalytics(days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();
