#!/usr/bin/env node

/**
 * Study Tool Performance Analytics Script
 *
 * Analyzes study tool performance including:
 * - Flashcard session stats
 * - Practice quiz completion rates
 * - Notes generation stats
 * - Weekly plan adherence
 *
 * Usage:
 *   node expressjs-backend/scripts/study-tool-analytics.js [tool] [days]
 *
 * Examples:
 *   node expressjs-backend/scripts/study-tool-analytics.js                    # All tools, last 7 days
 *   node expressjs-backend/scripts/study-tool-analytics.js flashcards         # Flashcards only
 *   node expressjs-backend/scripts/study-tool-analytics.js quizzes 30         # Quizzes, last 30 days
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
 * Get date N days ago
 */
function getDateDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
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
 * Get flashcard analytics
 */
async function getFlashcardAnalytics(startTimestamp) {
  const flashcardsRef = db.collection('analytics').doc('studyToolPerformance').collection('flashcardSessions');
  const snapshot = await flashcardsRef.where('timestamp', '>=', startTimestamp).get();

  if (snapshot.empty) {
    return null;
  }

  let totalSessions = 0;
  let totalCards = 0;
  let totalDuration = 0;
  const userSessions = {};

  snapshot.forEach(doc => {
    const data = doc.data();
    totalSessions++;
    totalCards += data.cardCount || 0;
    totalDuration += data.duration || 0;

    const userId = data.userId;
    userSessions[userId] = (userSessions[userId] || 0) + 1;
  });

  return {
    totalSessions,
    totalCards,
    avgCardsPerSession: totalSessions > 0 ? Math.round(totalCards / totalSessions) : 0,
    avgDuration: totalSessions > 0 ? Math.round(totalDuration / totalSessions / 60000) : 0,
    uniqueUsers: Object.keys(userSessions).length,
    topUsers: Object.entries(userSessions).sort((a, b) => b[1] - a[1]).slice(0, 5)
  };
}

/**
 * Get quiz analytics
 */
async function getQuizAnalytics(startTimestamp) {
  const quizzesRef = db.collection('analytics').doc('studyToolPerformance').collection('practiceQuizzes');
  const snapshot = await quizzesRef.where('timestamp', '>=', startTimestamp).get();

  if (snapshot.empty) {
    return null;
  }

  let totalQuizzes = 0;
  let completedQuizzes = 0;
  let totalScore = 0;
  let scoreCount = 0;
  let totalDuration = 0;
  let durationCount = 0;
  const userQuizzes = {};

  snapshot.forEach(doc => {
    const data = doc.data();
    totalQuizzes++;
    
    if (data.completed) completedQuizzes++;
    
    if (data.score !== null && data.score !== undefined) {
      totalScore += data.score;
      scoreCount++;
    }

    if (data.duration) {
      totalDuration += data.duration;
      durationCount++;
    }

    const userId = data.userId;
    userQuizzes[userId] = (userQuizzes[userId] || 0) + 1;
  });

  return {
    totalQuizzes,
    completedQuizzes,
    completionRate: totalQuizzes > 0 ? ((completedQuizzes / totalQuizzes) * 100).toFixed(1) : 0,
    avgScore: scoreCount > 0 ? (totalScore / scoreCount).toFixed(1) : 0,
    avgDuration: durationCount > 0 ? Math.round(totalDuration / durationCount / 60000) : 0,
    uniqueUsers: Object.keys(userQuizzes).length,
    topUsers: Object.entries(userQuizzes).sort((a, b) => b[1] - a[1]).slice(0, 5)
  };
}

/**
 * Get notes analytics
 */
async function getNotesAnalytics(startDate) {
  const notesRef = db.collection('analytics').doc('studyToolPerformance').collection('notesGenerated');
  const snapshot = await notesRef.where('date', '>=', startDate).get();

  if (snapshot.empty) {
    return null;
  }

  let totalNotes = 0;
  let successCount = 0;
  const noteTypes = {};
  const userNotes = {};

  snapshot.forEach(doc => {
    const data = doc.data();
    totalNotes += data.count || 0;
    successCount += data.successCount || 0;

    const noteType = data.noteType || 'unknown';
    noteTypes[noteType] = (noteTypes[noteType] || 0) + (data.count || 0);

    const userId = data.userId;
    userNotes[userId] = (userNotes[userId] || 0) + (data.count || 0);
  });

  return {
    totalNotes,
    successCount,
    successRate: totalNotes > 0 ? ((successCount / totalNotes) * 100).toFixed(1) : 0,
    noteTypes,
    uniqueUsers: Object.keys(userNotes).length,
    topUsers: Object.entries(userNotes).sort((a, b) => b[1] - a[1]).slice(0, 5)
  };
}

/**
 * Get weekly plan analytics
 */
async function getWeeklyPlanAnalytics(startTimestamp) {
  const plansRef = db.collection('analytics').doc('studyToolPerformance').collection('weeklyPlans');
  const snapshot = await plansRef.where('timestamp', '>=', startTimestamp).get();

  if (snapshot.empty) {
    return null;
  }

  let plansCreated = 0;
  let plansCompleted = 0;
  let totalCompletionRate = 0;
  let completionCount = 0;

  snapshot.forEach(doc => {
    const data = doc.data();
    
    if (data.action === 'created') {
      plansCreated++;
    } else if (data.action === 'completed') {
      plansCompleted++;
      if (data.completionRate !== undefined) {
        totalCompletionRate += data.completionRate;
        completionCount++;
      }
    }
  });

  return {
    plansCreated,
    plansCompleted,
    avgCompletionRate: completionCount > 0 ? (totalCompletionRate / completionCount).toFixed(1) : 0
  };
}

/**
 * Main analytics function
 */
async function getStudyToolAnalytics(tool = null, days = 7) {
  try {
    const startDate = getDateDaysAgo(days);
    const startDateStr = startDate.toISOString().split('T')[0];
    const startTimestamp = admin.firestore.Timestamp.fromDate(startDate);

    console.log('═══════════════════════════════════════════════════════════════');
    if (tool) {
      console.log(`  STUDY TOOL ANALYTICS - ${tool.toUpperCase()} (Last ${days} Days)`);
    } else {
      console.log(`  STUDY TOOL ANALYTICS - ALL TOOLS (Last ${days} Days)`);
    }
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Flashcards
    if (!tool || tool === 'flashcards') {
      const flashcardStats = await getFlashcardAnalytics(startTimestamp);
      
      if (flashcardStats) {
        console.log('🃏 FLASHCARD SESSIONS\n');
        console.log(`   Total Sessions: ${flashcardStats.totalSessions}`);
        console.log(`   Total Cards Studied: ${flashcardStats.totalCards}`);
        console.log(`   Avg Cards/Session: ${flashcardStats.avgCardsPerSession}`);
        console.log(`   Avg Duration: ${flashcardStats.avgDuration} min`);
        console.log(`   Unique Users: ${flashcardStats.uniqueUsers}\n`);
      } else {
        console.log('🃏 FLASHCARD SESSIONS\n');
        console.log('   No data available\n');
      }
    }

    // Quizzes
    if (!tool || tool === 'quizzes') {
      const quizStats = await getQuizAnalytics(startTimestamp);
      
      if (quizStats) {
        console.log('📝 PRACTICE QUIZZES\n');
        console.log(`   Total Quizzes: ${quizStats.totalQuizzes}`);
        console.log(`   Completed: ${quizStats.completedQuizzes} (${quizStats.completionRate}%)`);
        console.log(`   Avg Score: ${quizStats.avgScore}%`);
        console.log(`   Avg Duration: ${quizStats.avgDuration} min`);
        console.log(`   Unique Users: ${quizStats.uniqueUsers}\n`);
      } else {
        console.log('📝 PRACTICE QUIZZES\n');
        console.log('   No data available\n');
      }
    }

    // Notes
    if (!tool || tool === 'notes') {
      const notesStats = await getNotesAnalytics(startDateStr);
      
      if (notesStats) {
        console.log('📓 NOTES GENERATION\n');
        console.log(`   Total Notes: ${notesStats.totalNotes}`);
        console.log(`   Success Rate: ${notesStats.successRate}%`);
        console.log(`   Unique Users: ${notesStats.uniqueUsers}`);
        console.log('   By Type:');
        Object.entries(notesStats.noteTypes).forEach(([type, count]) => {
          console.log(`     - ${type}: ${count}`);
        });
        console.log('');
      } else {
        console.log('📓 NOTES GENERATION\n');
        console.log('   No data available\n');
      }
    }

    // Weekly Plans
    if (!tool || tool === 'plans') {
      const planStats = await getWeeklyPlanAnalytics(startTimestamp);
      
      if (planStats) {
        console.log('📅 WEEKLY PLANS\n');
        console.log(`   Plans Created: ${planStats.plansCreated}`);
        console.log(`   Plans Completed: ${planStats.plansCompleted}`);
        console.log(`   Avg Completion Rate: ${planStats.avgCompletionRate}%\n`);
      } else {
        console.log('📅 WEEKLY PLANS\n');
        console.log('   No data available\n');
      }
    }

    console.log('═══════════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('✗ Error fetching study tool analytics:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    const args = process.argv.slice(2);
    
    let tool = null;
    let days = 7;

    if (args.length >= 1 && !args[0].match(/^\d+$/)) {
      tool = args[0];
    }

    if (args.length >= 2) {
      days = parseInt(args[1]);
    } else if (args.length === 1 && args[0].match(/^\d+$/)) {
      days = parseInt(args[0]);
    }

    if (isNaN(days) || days < 1) {
      console.error('✗ Invalid number of days.');
      process.exit(1);
    }

    await getStudyToolAnalytics(tool, days);
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

