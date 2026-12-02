#!/usr/bin/env node

/**
 * Survey Results Script
 *
 * Analyzes patch notes survey responses including:
 * - Total responses
 * - Average rating
 * - Tool usage breakdown
 * - Lecture notetaker interest
 * - Feedback summary
 *
 * Usage:
 *   node expressjs-backend/scripts/survey-results.js [--export]
 *
 * Examples:
 *   node expressjs-backend/scripts/survey-results.js           # Display results
 *   node expressjs-backend/scripts/survey-results.js --export  # Export to CSV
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
 * Get survey results
 */
async function getSurveyResults() {
  try {
    console.log('📊 Fetching survey results...\n');

    const surveysRef = db.collection('patchNotesSurveys');
    const snapshot = await surveysRef.get();

    if (snapshot.empty) {
      console.log('ℹ️  No survey responses found.');
      return;
    }

    const responses = [];
    const toolUsageCount = {};
    let totalRating = 0;
    let ratingCount = 0;
    const lectureNotetakerInterest = { yes: 0, no: 0, maybe: 0, other: 0 };
    const feedbackList = [];

    // Process each survey response
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const userId = doc.id;

      // Get user display name
      const userName = await getUserDisplayName(userId);

      // Collect rating
      if (data.rating && data.rating > 0) {
        totalRating += data.rating;
        ratingCount++;
      }

      // Collect tool usage
      if (data.usedTools && Array.isArray(data.usedTools)) {
        data.usedTools.forEach(tool => {
          toolUsageCount[tool] = (toolUsageCount[tool] || 0) + 1;
        });
      }

      // Collect lecture notetaker interest
      const interest = (data.wouldUseLectureNotetaker || '').toLowerCase();
      if (interest.includes('yes')) {
        lectureNotetakerInterest.yes++;
      } else if (interest.includes('no')) {
        lectureNotetakerInterest.no++;
      } else if (interest.includes('maybe')) {
        lectureNotetakerInterest.maybe++;
      } else if (interest) {
        lectureNotetakerInterest.other++;
      }

      // Collect feedback
      if (data.feedback && data.feedback.trim()) {
        feedbackList.push({
          name: userName,
          feedback: data.feedback.trim()
        });
      }

      responses.push({
        name: userName,
        rating: data.rating || 0,
        usedTools: (data.usedTools || []).join('; '),
        wouldUseLectureNotetaker: data.wouldUseLectureNotetaker || '',
        feedback: data.feedback || '',
        completedAt: data.completedAt?.toDate?.()?.toISOString() || 'Unknown',
        version: data.version || 'Unknown'
      });
    }

    // Display results
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  PATCH NOTES SURVEY RESULTS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log(`📊 OVERVIEW\n`);
    console.log(`   Total Responses: ${responses.length}\n`);

    // Ratings
    if (ratingCount > 0) {
      const avgRating = (totalRating / ratingCount).toFixed(1);
      console.log(`⭐ RATINGS\n`);
      console.log(`   Average Rating: ${avgRating}/5`);
      console.log(`   Total Ratings: ${ratingCount}\n`);
    }

    // Tool usage
    if (Object.keys(toolUsageCount).length > 0) {
      console.log(`🛠️  TOOLS USED\n`);
      const sortedTools = Object.entries(toolUsageCount)
        .sort((a, b) => b[1] - a[1]);
      
      sortedTools.forEach(([tool, count]) => {
        const percentage = ((count / responses.length) * 100).toFixed(1);
        console.log(`   ${tool}: ${count} (${percentage}%)`);
      });
      console.log('');
    }

    // Lecture notetaker interest
    const totalInterest = lectureNotetakerInterest.yes + lectureNotetakerInterest.no + 
                          lectureNotetakerInterest.maybe + lectureNotetakerInterest.other;
    
    if (totalInterest > 0) {
      console.log(`📝 LECTURE NOTETAKER INTEREST\n`);
      console.log(`   Yes: ${lectureNotetakerInterest.yes} (${((lectureNotetakerInterest.yes / totalInterest) * 100).toFixed(1)}%)`);
      console.log(`   Maybe: ${lectureNotetakerInterest.maybe} (${((lectureNotetakerInterest.maybe / totalInterest) * 100).toFixed(1)}%)`);
      console.log(`   No: ${lectureNotetakerInterest.no} (${((lectureNotetakerInterest.no / totalInterest) * 100).toFixed(1)}%)`);
      if (lectureNotetakerInterest.other > 0) {
        console.log(`   Other: ${lectureNotetakerInterest.other}`);
      }
      console.log('');
    }

    // Feedback
    if (feedbackList.length > 0) {
      console.log(`💬 FEEDBACK (${feedbackList.length} responses)\n`);
      console.log('─────────────────────────────────────────────────────────────────');
      
      feedbackList.forEach((item, index) => {
        console.log(`${index + 1}. ${item.name}`);
        console.log(`   "${item.feedback}"`);
        console.log('─────────────────────────────────────────────────────────────────');
      });
      console.log('');
    }

    console.log('═══════════════════════════════════════════════════════════════\n');

    // Prompt for CSV export
    const answer = await promptUser('Would you like to export this data as a CSV? (y/n): ');

    if (answer === 'y' || answer === 'yes') {
      const filename = `survey_results_${new Date().toISOString().split('T')[0]}.csv`;
      const headers = ['name', 'rating', 'usedTools', 'wouldUseLectureNotetaker', 'feedback', 'completedAt', 'version'];
      exportToCSV(responses, filename, headers);
    }

  } catch (error) {
    console.error('✗ Error fetching survey results:', error);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  try {
    await getSurveyResults();
    process.exit(0);
  } catch (error) {
    console.error('✗ Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main();

