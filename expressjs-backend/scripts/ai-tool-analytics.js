#!/usr/bin/env node

/**
 * AI Tool Analytics Script
 *
 * Detailed analytics for AI tool usage including:
 * - Usage counts by tool
 * - Success/failure rates
 * - Average duration
 * - User breakdown
 * - Trend analysis
 *
 * Usage:
 *   node expressjs-backend/scripts/ai-tool-analytics.js [tool-name] [days]
 *
 * Examples:
 *   node expressjs-backend/scripts/ai-tool-analytics.js                    # All tools, last 7 days
 *   node expressjs-backend/scripts/ai-tool-analytics.js flashcards         # Flashcards, last 7 days
 *   node expressjs-backend/scripts/ai-tool-analytics.js flashcards 30      # Flashcards, last 30 days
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
 * Get AI tool analytics
 */
async function getAIToolAnalytics(toolName = null, days = 7) {
  try {
    const startDate = getDateDaysAgo(days);
    
    console.log('═══════════════════════════════════════════════════════════════');
    if (toolName) {
      console.log(`  AI TOOL ANALYTICS - ${toolName.toUpperCase()} (Last ${days} Days)`);
    } else {
      console.log(`  AI TOOL ANALYTICS - ALL TOOLS (Last ${days} Days)`);
    }
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📊 Fetching analytics from ${startDate}...\n`);

    const featureUsageRef = db.collection('analytics').doc('featureUsage');
    const snapshot = await featureUsageRef.listCollections();
    
    const toolStats = {};
    const userToolUsage = {};
    const dailyUsage = {};

    for (const collection of snapshot) {
      const docs = await collection.where('date', '>=', startDate).get();
      
      docs.forEach(doc => {
        const data = doc.data();
        const tool = data.toolName;
        const userId = data.userId;
        const date = data.date;

        // Filter by tool name if specified
        if (toolName && tool !== toolName) return;

        // Aggregate tool stats
        if (!toolStats[tool]) {
          toolStats[tool] = {
            totalUses: 0,
            successCount: 0,
            failureCount: 0,
            totalDuration: 0,
            durationCount: 0,
            uniqueUsers: new Set()
          };
        }

        toolStats[tool].totalUses += data.count || 0;
        toolStats[tool].successCount += data.successCount || 0;
        toolStats[tool].failureCount += data.failureCount || 0;
        
        if (data.avgDuration) {
          toolStats[tool].totalDuration += data.avgDuration * (data.count || 1);
          toolStats[tool].durationCount += (data.count || 1);
        }
        
        toolStats[tool].uniqueUsers.add(userId);

        // Track user usage
        if (!userToolUsage[userId]) {
          userToolUsage[userId] = {};
        }
        if (!userToolUsage[userId][tool]) {
          userToolUsage[userId][tool] = 0;
        }
        userToolUsage[userId][tool] += data.count || 0;

        // Track daily usage
        if (!dailyUsage[date]) {
          dailyUsage[date] = {};
        }
        if (!dailyUsage[date][tool]) {
          dailyUsage[date][tool] = 0;
        }
        dailyUsage[date][tool] += data.count || 0;
      });
    }

    if (Object.keys(toolStats).length === 0) {
      console.log('ℹ️  No AI tool usage data found for the specified criteria.');
      return;
    }

    // Display results
    const sortedTools = Object.entries(toolStats)
      .sort((a, b) => b[1].totalUses - a[1].totalUses);

    console.log('📈 TOOL USAGE SUMMARY\n');
    console.log('─────────────────────────────────────────────────────────────────');

    sortedTools.forEach(([tool, stats]) => {
      const successRate = stats.totalUses > 0 
        ? ((stats.successCount / stats.totalUses) * 100).toFixed(1) 
        : 0;
      const avgDuration = stats.durationCount > 0
        ? Math.round(stats.totalDuration / stats.durationCount / 1000)
        : 0;

      console.log(`\n${tool.toUpperCase()}`);
      console.log(`   Total Uses: ${stats.totalUses}`);
      console.log(`   Unique Users: ${stats.uniqueUsers.size}`);
      console.log(`   Success Rate: ${successRate}%`);
      console.log(`   Failures: ${stats.failureCount}`);
      if (avgDuration > 0) {
        console.log(`   Avg Duration: ${avgDuration}s`);
      }
    });

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Top users
    console.log('👥 TOP USERS\n');
    
    const userUsageTotals = Object.entries(userToolUsage).map(([userId, tools]) => {
      const total = Object.values(tools).reduce((sum, count) => sum + count, 0);
      return { userId, total, tools };
    }).sort((a, b) => b.total - a.total).slice(0, 10);

    for (const user of userUsageTotals) {
      const userName = await getUserDisplayName(user.userId);

      console.log(`   ${userName}: ${user.total} uses`);
      Object.entries(user.tools).forEach(([tool, count]) => {
        console.log(`     - ${tool}: ${count}`);
      });
    }

    console.log('\n─────────────────────────────────────────────────────────────────\n');

    // Daily trend
    console.log('📅 DAILY TREND\n');
    
    const sortedDates = Object.keys(dailyUsage).sort();
    sortedDates.forEach(date => {
      const tools = dailyUsage[date];
      const total = Object.values(tools).reduce((sum, count) => sum + count, 0);
      console.log(`   ${date}: ${total} uses`);
      Object.entries(tools).forEach(([tool, count]) => {
        console.log(`     - ${tool}: ${count}`);
      });
    });

    console.log('\n═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const csvData = [];
      
      for (const [tool, stats] of sortedTools) {
        csvData.push({
          tool,
          totalUses: stats.totalUses,
          uniqueUsers: stats.uniqueUsers.size,
          successCount: stats.successCount,
          failureCount: stats.failureCount,
          successRate: ((stats.successCount / stats.totalUses) * 100).toFixed(1),
          avgDuration: stats.durationCount > 0 
            ? Math.round(stats.totalDuration / stats.durationCount / 1000) 
            : 0
        });
      }

      const filename = toolName 
        ? `ai_tool_${toolName}_${startDate}_to_${getDateDaysAgo(0)}.csv`
        : `ai_tools_all_${startDate}_to_${getDateDaysAgo(0)}.csv`;
      
      const headers = ['tool', 'totalUses', 'uniqueUsers', 'successCount', 'failureCount', 'successRate', 'avgDuration'];
      exportToCSV(csvData, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching AI tool analytics:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    const args = process.argv.slice(2);
    
    let toolName = null;
    let days = 7;

    if (args.length >= 1 && !args[0].match(/^\d+$/)) {
      toolName = args[0];
    }

    if (args.length >= 2) {
      days = parseInt(args[1]);
    } else if (args.length === 1 && args[0].match(/^\d+$/)) {
      days = parseInt(args[0]);
    }

    if (isNaN(days) || days < 1) {
      console.error('✗ Invalid number of days. Please provide a positive number.');
      process.exit(1);
    }

    await getAIToolAnalytics(toolName, days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

