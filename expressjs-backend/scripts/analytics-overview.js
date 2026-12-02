#!/usr/bin/env node

/**
 * Analytics Overview Script
 *
 * Provides a general overview of all analytics data including:
 * - Total users
 * - Daily active users
 * - Most used AI tools
 * - Error rates
 * - Device distribution
 *
 * Usage:
 *   node expressjs-backend/scripts/analytics-overview.js [days]
 *
 * Examples:
 *   node expressjs-backend/scripts/analytics-overview.js        # Last 7 days
 *   node expressjs-backend/scripts/analytics-overview.js 30     # Last 30 days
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
    // Create analytics directory if it doesn't exist
    const analyticsDir = path.join(__dirname, '..', '..', 'analytics');
    if (!fs.existsSync(analyticsDir)) {
      fs.mkdirSync(analyticsDir, { recursive: true });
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
    const fullPath = path.join(analyticsDir, filename);
    fs.writeFileSync(fullPath, csvContent);
    console.log(`\n✓ Data exported to analytics/${filename}\n`);
    return true;
  } catch (error) {
    console.error(`\n✗ Error exporting to CSV: ${error.message}\n`);
    return false;
  }
}

/**
 * Main analytics overview function
 */
async function getAnalyticsOverview(days = 7) {
  try {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  ANALYTICS OVERVIEW - Last ${days} Days`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    const startDate = getDateDaysAgo(days);
    const startTimestamp = admin.firestore.Timestamp.fromDate(new Date(startDate));

    // 1. Daily Active Users
    console.log('📊 USER ENGAGEMENT\n');
    const loginsRef = db.collection('analytics').doc('dailyLogins').collection('users');
    const loginsSnapshot = await loginsRef.where('timestamp', '>=', startTimestamp).get();
    
    const uniqueUsers = new Set();
    loginsSnapshot.forEach(doc => {
      uniqueUsers.add(doc.data().userId);
    });

    console.log(`   Active Users: ${uniqueUsers.size}`);
    console.log(`   Total Logins: ${loginsSnapshot.size}`);
    console.log(`   Avg Logins/User: ${(loginsSnapshot.size / uniqueUsers.size).toFixed(1)}\n`);

    // User Engagement Frequency Analysis
    console.log('📈 USER ENGAGEMENT FREQUENCY\n');

    // Calculate login days per user
    const userLoginDays = {};
    loginsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      const date = data.timestamp?.toDate?.().toISOString().split('T')[0];

      if (!userLoginDays[userId]) {
        userLoginDays[userId] = new Set();
      }
      userLoginDays[userId].add(date);
    });

    // Calculate days in the analysis period
    const analysisWeeks = days / 7;

    // Categorize users by engagement frequency
    const engagementCategories = {
      daily: { users: [], count: 0, description: 'Every day' },
      fivePerWeek: { users: [], count: 0, description: '5 times/week' },
      fourPerWeek: { users: [], count: 0, description: '4 times/week' },
      threePerWeek: { users: [], count: 0, description: '3 times/week' },
      twoPerWeek: { users: [], count: 0, description: '2 times/week' },
      onePerWeek: { users: [], count: 0, description: '1 time/week' },
      biWeekly: { users: [], count: 0, description: 'Bi-weekly (less than weekly)' }
    };

    Object.entries(userLoginDays).forEach(([userId, loginDates]) => {
      const loginDaysCount = loginDates.size;
      const avgDaysPerWeek = loginDaysCount / analysisWeeks;

      // Categorize based on average days per week
      if (avgDaysPerWeek >= 6.5) {
        engagementCategories.daily.users.push(userId);
        engagementCategories.daily.count++;
      } else if (avgDaysPerWeek >= 4.5) {
        engagementCategories.fivePerWeek.users.push(userId);
        engagementCategories.fivePerWeek.count++;
      } else if (avgDaysPerWeek >= 3.5) {
        engagementCategories.fourPerWeek.users.push(userId);
        engagementCategories.fourPerWeek.count++;
      } else if (avgDaysPerWeek >= 2.5) {
        engagementCategories.threePerWeek.users.push(userId);
        engagementCategories.threePerWeek.count++;
      } else if (avgDaysPerWeek >= 1.5) {
        engagementCategories.twoPerWeek.users.push(userId);
        engagementCategories.twoPerWeek.count++;
      } else if (avgDaysPerWeek >= 0.75) {
        engagementCategories.onePerWeek.users.push(userId);
        engagementCategories.onePerWeek.count++;
      } else {
        engagementCategories.biWeekly.users.push(userId);
        engagementCategories.biWeekly.count++;
      }
    });

    const totalCategorizedUsers = Object.values(engagementCategories).reduce((sum, cat) => sum + cat.count, 0);

    Object.entries(engagementCategories).forEach(([, category]) => {
      const percentage = totalCategorizedUsers > 0 ? ((category.count / totalCategorizedUsers) * 100).toFixed(1) : 0;
      console.log(`   ${category.description}: ${category.count} users (${percentage}%)`);
    });
    console.log('');

    // Monthly Active Users
    console.log('📅 MONTHLY ACTIVE USERS\n');

    // Get logins from last 30 days
    const thirtyDaysAgo = getDateDaysAgo(30);
    const thirtyDaysTimestamp = admin.firestore.Timestamp.fromDate(new Date(thirtyDaysAgo));
    const monthlyLoginsSnapshot = await loginsRef.where('timestamp', '>=', thirtyDaysTimestamp).get();

    const monthlyUniqueUsers = new Set();
    const monthlyUserDetails = {};

    monthlyLoginsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      monthlyUniqueUsers.add(userId);

      if (!monthlyUserDetails[userId]) {
        monthlyUserDetails[userId] = {
          userId,
          loginCount: 0,
          firstLogin: data.timestamp?.toDate?.(),
          lastLogin: data.timestamp?.toDate?.()
        };
      }

      monthlyUserDetails[userId].loginCount++;
      const loginDate = data.timestamp?.toDate?.();
      if (loginDate < monthlyUserDetails[userId].firstLogin) {
        monthlyUserDetails[userId].firstLogin = loginDate;
      }
      if (loginDate > monthlyUserDetails[userId].lastLogin) {
        monthlyUserDetails[userId].lastLogin = loginDate;
      }
    });

    console.log(`   Monthly Active Users (Last 30 Days): ${monthlyUniqueUsers.size}`);
    console.log(`   Total Monthly Logins: ${monthlyLoginsSnapshot.size}`);
    console.log(`   Avg Logins/User (Monthly): ${monthlyUniqueUsers.size > 0 ? (monthlyLoginsSnapshot.size / monthlyUniqueUsers.size).toFixed(1) : 0}\n`);

    // 2. AI Tool Usage
    console.log('🤖 AI TOOL USAGE\n');
    const featureUsageRef = db.collection('analytics').doc('featureUsage');
    const featureSnapshot = await featureUsageRef.listCollections();
    
    const toolStats = {};
    
    for (const collection of featureSnapshot) {
      const docs = await collection.where('date', '>=', startDate).get();
      docs.forEach(doc => {
        const data = doc.data();
        const tool = data.toolName;
        
        if (!toolStats[tool]) {
          toolStats[tool] = { count: 0, success: 0, failure: 0 };
        }
        
        toolStats[tool].count += data.count || 0;
        toolStats[tool].success += data.successCount || 0;
        toolStats[tool].failure += data.failureCount || 0;
      });
    }

    const sortedTools = Object.entries(toolStats)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5);

    if (sortedTools.length > 0) {
      sortedTools.forEach(([tool, stats]) => {
        const successRate = stats.count > 0 ? ((stats.success / stats.count) * 100).toFixed(1) : 0;
        console.log(`   ${tool}: ${stats.count} uses (${successRate}% success)`);
      });
    } else {
      console.log('   No AI tool usage data available');
    }
    console.log('');

    // 3. Study Tool Performance
    console.log('📚 STUDY TOOL PERFORMANCE\n');
    
    // Flashcard sessions
    const flashcardsRef = db.collection('analytics').doc('studyToolPerformance').collection('flashcardSessions');
    const flashcardsSnapshot = await flashcardsRef.where('timestamp', '>=', startTimestamp).get();
    
    let totalCards = 0;
    let totalDuration = 0;
    flashcardsSnapshot.forEach(doc => {
      totalCards += doc.data().cardCount || 0;
      totalDuration += doc.data().duration || 0;
    });

    console.log(`   Flashcard Sessions: ${flashcardsSnapshot.size}`);
    if (flashcardsSnapshot.size > 0) {
      console.log(`   Total Cards Studied: ${totalCards}`);
      console.log(`   Avg Duration: ${Math.round(totalDuration / flashcardsSnapshot.size / 60000)} min`);
    }

    // Practice quizzes
    const quizzesRef = db.collection('analytics').doc('studyToolPerformance').collection('practiceQuizzes');
    const quizzesSnapshot = await quizzesRef.where('timestamp', '>=', startTimestamp).get();
    
    let completedQuizzes = 0;
    let totalScore = 0;
    let scoreCount = 0;
    
    quizzesSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.completed) completedQuizzes++;
      if (data.score !== null && data.score !== undefined) {
        totalScore += data.score;
        scoreCount++;
      }
    });

    console.log(`   Practice Quizzes: ${quizzesSnapshot.size}`);
    if (quizzesSnapshot.size > 0) {
      console.log(`   Completed: ${completedQuizzes} (${((completedQuizzes / quizzesSnapshot.size) * 100).toFixed(1)}%)`);
      if (scoreCount > 0) {
        console.log(`   Avg Score: ${(totalScore / scoreCount).toFixed(1)}%`);
      }
    }
    console.log('');

    // 4. Error Analytics
    console.log('⚠️  ERROR ANALYTICS\n');
    const errorsRef = db.collection('analytics').doc('errors').collection('entries');
    const errorsSnapshot = await errorsRef.where('timestamp', '>=', startTimestamp).get();

    const errorTypes = {};
    errorsSnapshot.forEach(doc => {
      const type = doc.data().errorType;
      errorTypes[type] = (errorTypes[type] || 0) + 1;
    });

    console.log(`   Total Errors: ${errorsSnapshot.size}`);
    if (Object.keys(errorTypes).length > 0) {
      console.log('   By Type:');
      Object.entries(errorTypes)
        .sort((a, b) => b[1] - a[1])
        .forEach(([type, count]) => {
          console.log(`     - ${type}: ${count}`);
        });
    }
    console.log('');

    // 5. Device Distribution
    console.log('📱 DEVICE DISTRIBUTION\n');
    const sessionsRef = db.collection('analytics').doc('sessions').collection('entries');
    const sessionsSnapshot = await sessionsRef.where('timestamp', '>=', startTimestamp).get();

    const devices = { mobile: 0, tablet: 0, desktop: 0, unknown: 0 };
    sessionsSnapshot.forEach(doc => {
      const device = doc.data().deviceType || 'unknown';
      devices[device]++;
    });

    const totalSessions = sessionsSnapshot.size;
    if (totalSessions > 0) {
      Object.entries(devices).forEach(([device, count]) => {
        const percentage = ((count / totalSessions) * 100).toFixed(1);
        console.log(`   ${device}: ${count} (${percentage}%)`);
      });
    } else {
      console.log('   No session data available');
    }
    console.log('');

    // 6. Daily Signups (filtered by users with API keys)
    console.log('📝 NEW SIGNUPS\n');
    const signupsRef = db.collection('analytics').doc('dailySignups').collection('users');
    const signupsSnapshot = await signupsRef.where('timestamp', '>=', startTimestamp).get();

    // Get unique user IDs from signups
    const signupUserIds = new Set();
    const signupMethodsByUser = {};
    signupsSnapshot.forEach(doc => {
      const data = doc.data();
      const userId = data.userId;
      if (userId) {
        signupUserIds.add(userId);
        signupMethodsByUser[userId] = data.signupMethod;
      }
    });

    // Check which users have API keys (completed setup wizard)
    const usersWithApiKeys = new Set();
    const usersRef = db.collection('users');
    const signupUserIdArray = Array.from(signupUserIds);

    for (let i = 0; i < signupUserIdArray.length; i += 500) {
      const batch = signupUserIdArray.slice(i, i + 500);
      const userDocs = await Promise.all(
        batch.map(uid => usersRef.doc(uid).get())
      );

      userDocs.forEach((userDoc) => {
        if (userDoc.exists) {
          const userData = userDoc.data();
          // Check for API key in both new and legacy formats
          const hasApiKey =
            userData?.canvas_credentials?.api_key ||
            userData?.canvasCredentials?.apiKey;

          if (hasApiKey) {
            usersWithApiKeys.add(userDoc.id);
          }
        }
      });
    }

    // Count signup methods only for users with API keys
    const signupMethods = { email: 0, google: 0 };
    usersWithApiKeys.forEach(userId => {
      const method = signupMethodsByUser[userId];
      signupMethods[method] = (signupMethods[method] || 0) + 1;
    });

    const totalValidSignups = usersWithApiKeys.size;
    const excludedSignups = signupUserIds.size - totalValidSignups;

    console.log(`   Total Signups: ${totalValidSignups} (completed setup)`);
    if (totalValidSignups > 0) {
      console.log(`   Email: ${signupMethods.email || 0}`);
      console.log(`   Google: ${signupMethods.google || 0}`);
    }
    if (excludedSignups > 0) {
      console.log(`   Excluded: ${excludedSignups} (incomplete setup)`);
    }
    console.log('');

    console.log('═══════════════════════════════════════════════════════════════\n');

    // Interactive expansion options
    let continueExpanding = true;

    while (continueExpanding) {
      console.log('📋 EXPAND DETAILS\n');
      console.log('   1. Expand Daily Users - Show all users who log in every day');
      console.log('   2. Expand 5x/Week Users - Show all users who log in 5 times per week');
      console.log('   3. Expand 4x/Week Users - Show all users who log in 4 times per week');
      console.log('   4. Expand 3x/Week Users - Show all users who log in 3 times per week');
      console.log('   5. Expand 2x/Week Users - Show all users who log in 2 times per week');
      console.log('   6. Expand 1x/Week Users - Show all users who log in 1 time per week');
      console.log('   7. Expand Bi-Weekly Users - Show all users who log in less than weekly');
      console.log('   8. Expand Monthly Users - Show all monthly active users');
      console.log('   9. Skip to CSV export\n');

      const choice = await promptUser('Select an option (1-9): ');

      if (choice === '9') {
        continueExpanding = false;
        break;
      }

      console.log('\n═══════════════════════════════════════════════════════════════\n');

      const auth = admin.auth();

      switch (choice) {
        case '1':
          await expandUserCategory('DAILY USERS', engagementCategories.daily.users, auth, userLoginDays);
          break;
        case '2':
          await expandUserCategory('5x/WEEK USERS', engagementCategories.fivePerWeek.users, auth, userLoginDays);
          break;
        case '3':
          await expandUserCategory('4x/WEEK USERS', engagementCategories.fourPerWeek.users, auth, userLoginDays);
          break;
        case '4':
          await expandUserCategory('3x/WEEK USERS', engagementCategories.threePerWeek.users, auth, userLoginDays);
          break;
        case '5':
          await expandUserCategory('2x/WEEK USERS', engagementCategories.twoPerWeek.users, auth, userLoginDays);
          break;
        case '6':
          await expandUserCategory('1x/WEEK USERS', engagementCategories.onePerWeek.users, auth, userLoginDays);
          break;
        case '7':
          await expandUserCategory('BI-WEEKLY USERS', engagementCategories.biWeekly.users, auth, userLoginDays);
          break;
        case '8':
          await expandMonthlyUsers(monthlyUserDetails, auth);
          break;
        default:
          console.log('Invalid option. Please select 1-9.\n');
      }

      console.log('═══════════════════════════════════════════════════════════════\n');
    }

    // CSV Export
    const exportAnswer = await promptUser('Would you like to export analytics data as a CSV? (y/n): ');

    if (exportAnswer === 'y' || exportAnswer === 'yes') {
      console.log('\n📊 EXPORT OPTIONS\n');
      console.log('   1. Export User Engagement Frequency');
      console.log('   2. Export Monthly Active Users');
      console.log('   3. Export Both\n');

      const exportChoice = await promptUser('Select export option (1-3): ');

      const today = new Date().toISOString().split('T')[0];

      if (exportChoice === '1' || exportChoice === '3') {
        // Export engagement frequency data
        const engagementData = [];

        Object.entries(engagementCategories).forEach(([, category]) => {
          category.users.forEach(userId => {
            engagementData.push({
              userId,
              category: category.description,
              loginDays: userLoginDays[userId]?.size || 0,
              avgDaysPerWeek: ((userLoginDays[userId]?.size || 0) / analysisWeeks).toFixed(2)
            });
          });
        });

        const engagementFilename = `user_engagement_frequency_${startDate}_to_${today}.csv`;
        const engagementHeaders = ['userId', 'category', 'loginDays', 'avgDaysPerWeek'];
        exportToCSV(engagementData, engagementFilename, engagementHeaders);
      }

      if (exportChoice === '2' || exportChoice === '3') {
        // Export monthly users data
        const monthlyData = Object.values(monthlyUserDetails).map(user => ({
          userId: user.userId,
          loginCount: user.loginCount,
          firstLogin: user.firstLogin?.toISOString() || '',
          lastLogin: user.lastLogin?.toISOString() || ''
        }));

        const monthlyFilename = `monthly_active_users_${today}.csv`;
        const monthlyHeaders = ['userId', 'loginCount', 'firstLogin', 'lastLogin'];
        exportToCSV(monthlyData, monthlyFilename, monthlyHeaders);
      }
    }

  } catch (error) {
    console.error('✗ Error fetching analytics:', error);
    throw error;
  }
}

/**
 * Expand and show details for a user category
 */
async function expandUserCategory(title, userIds, auth, userLoginDays) {
  console.log(`📋 ${title}\n`);
  console.log(`   Total Users: ${userIds.length}\n`);

  if (userIds.length === 0) {
    console.log('   No users in this category.\n');
    return;
  }

  console.log('   User Details:\n');

  for (let i = 0; i < userIds.length; i++) {
    const userId = userIds[i];
    let userEmail = 'Unknown';

    try {
      const userRecord = await auth.getUser(userId);
      userEmail = userRecord.email || 'Unknown';
    } catch (error) {
      // User might have been deleted
    }

    const loginDays = userLoginDays[userId]?.size || 0;

    console.log(`   ${i + 1}. ${userEmail}`);
    console.log(`      User ID: ${userId}`);
    console.log(`      Login Days: ${loginDays}`);
  }

  console.log('');
}

/**
 * Expand and show monthly active users
 */
async function expandMonthlyUsers(monthlyUserDetails, auth) {
  console.log('📅 MONTHLY ACTIVE USERS (Last 30 Days)\n');
  console.log(`   Total Users: ${Object.keys(monthlyUserDetails).length}\n`);

  if (Object.keys(monthlyUserDetails).length === 0) {
    console.log('   No monthly active users.\n');
    return;
  }

  console.log('   User Details:\n');

  const sortedUsers = Object.values(monthlyUserDetails)
    .sort((a, b) => b.loginCount - a.loginCount);

  for (let i = 0; i < sortedUsers.length; i++) {
    const user = sortedUsers[i];
    let userEmail = 'Unknown';

    try {
      const userRecord = await auth.getUser(user.userId);
      userEmail = userRecord.email || 'Unknown';
    } catch (error) {
      // User might have been deleted
    }

    console.log(`   ${i + 1}. ${userEmail}`);
    console.log(`      User ID: ${user.userId}`);
    console.log(`      Login Count: ${user.loginCount}`);
    console.log(`      First Login: ${user.firstLogin?.toISOString().split('T')[0] || 'Unknown'}`);
    console.log(`      Last Login: ${user.lastLogin?.toISOString().split('T')[0] || 'Unknown'}`);
  }

  console.log('');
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
      console.error('  Example: node expressjs-backend/scripts/analytics-overview.js 30');
      process.exit(1);
    }

    await getAnalyticsOverview(days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

