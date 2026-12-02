import {
  doc,
  setDoc,
  getDoc,
  increment,
  Timestamp
} from 'firebase/firestore';
import { db } from '../config/firebase';

const ANALYTICS_COLLECTION = 'learningAssistantAnalytics';

/**
 * Track a message sent by a user
 * Records daily message count, unique users, and token usage
 */
export async function trackMessageSent(
  userId: string,
  tokenUsage?: { promptTokens: number; completionTokens: number; totalTokens: number }
): Promise<void> {
  try {
    // Get today's date as YYYY-MM-DD
    const today = new Date().toISOString().split('T')[0];
    const analyticsDocRef = doc(db, ANALYTICS_COLLECTION, today);

    // Get existing document
    const docSnap = await getDoc(analyticsDocRef);

    if (docSnap.exists()) {
      // Document exists, update it
      const data = docSnap.data();
      const uniqueUsers = new Set(data.uniqueUserIds || []);
      uniqueUsers.add(userId);

      const updateData: any = {
        date: today,
        messageCount: increment(1),
        uniqueUserIds: Array.from(uniqueUsers),
        uniqueUserCount: uniqueUsers.size,
        lastUpdated: Timestamp.now()
      };

      // Add token usage if provided
      if (tokenUsage) {
        updateData.totalPromptTokens = increment(tokenUsage.promptTokens);
        updateData.totalCompletionTokens = increment(tokenUsage.completionTokens);
        updateData.totalTokens = increment(tokenUsage.totalTokens);
      }

      await setDoc(analyticsDocRef, updateData, { merge: true });
    } else {
      // Create new document for today
      const newData: any = {
        date: today,
        messageCount: 1,
        uniqueUserIds: [userId],
        uniqueUserCount: 1,
        lastUpdated: Timestamp.now()
      };

      // Add token usage if provided
      if (tokenUsage) {
        newData.totalPromptTokens = tokenUsage.promptTokens;
        newData.totalCompletionTokens = tokenUsage.completionTokens;
        newData.totalTokens = tokenUsage.totalTokens;
      } else {
        newData.totalPromptTokens = 0;
        newData.totalCompletionTokens = 0;
        newData.totalTokens = 0;
      }

      await setDoc(analyticsDocRef, newData);
    }

  } catch (error) {
    console.error('❌ Error tracking message:', error);
    // Don't throw - analytics shouldn't break the app
  }
}

/**
 * Track when a user opens the learning assistant
 */
export async function trackAssistantOpened(userId: string): Promise<void> {
  try {
    const today = new Date().toISOString().split('T')[0];
    const analyticsDocRef = doc(db, ANALYTICS_COLLECTION, today);

    const docSnap = await getDoc(analyticsDocRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      const openedBy = new Set(data.openedByUserIds || []);
      openedBy.add(userId);

      await setDoc(analyticsDocRef, {
        openedByUserIds: Array.from(openedBy),
        openCount: openedBy.size,
        lastUpdated: Timestamp.now()
      }, { merge: true });
    } else {
      await setDoc(analyticsDocRef, {
        date: today,
        openedByUserIds: [userId],
        openCount: 1,
        messageCount: 0,
        uniqueUserIds: [],
        uniqueUserCount: 0,
        lastUpdated: Timestamp.now()
      });
    }

  } catch (error) {
    console.error('❌ Error tracking assistant open:', error);
  }
}

/**
 * Get analytics data for a specific date
 */
export async function getAnalyticsForDate(date: string): Promise<any> {
  try {
    const analyticsDocRef = doc(db, ANALYTICS_COLLECTION, date);
    const docSnap = await getDoc(analyticsDocRef);

    if (docSnap.exists()) {
      return docSnap.data();
    }
    return null;
  } catch (error) {
    console.error('❌ Error fetching analytics:', error);
    return null;
  }
}
