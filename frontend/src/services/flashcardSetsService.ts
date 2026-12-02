import { db } from '../config/firebase';
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
  increment
} from 'firebase/firestore';

/**
 * Flashcard Sets Service
 * Handles CRUD operations for flashcard sets and their cards in Firestore
 *
 * Data Structure:
 * /users/{userId}/flashcard-sets/{setId}
 *   - title: string
 *   - courseId: string
 *   - courseName: string
 *   - cardCount: number
 *   - createdAt: timestamp
 *   - updatedAt: timestamp
 *
 * /users/{userId}/flashcard-sets/{setId}/flashcards/{cardId}
 *   - front: string
 *   - back: string
 *   - starred: boolean
 *   - createdAt: timestamp
 */

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  starred: boolean;
  documentId?: string;
  courseId?: string;
  courseName?: string;
  createdAt?: any;
  // Mastery tracking
  correctCount?: number;     // Number of times answered correctly
  incorrectCount?: number;   // Number of times answered incorrectly
  mastered?: boolean;        // True if streak >= 2 (consecutive correct answers)
  lastStudied?: any;         // Timestamp of last study
  streak?: number;           // Current correct streak (resets on wrong answer)
}

export interface FlashcardSet {
  id: string;
  title: string;
  courseId: string;
  courseName: string;
  cardCount: number;
  createdAt: any;
  updatedAt: any;
  // Sharing fields
  isShared?: boolean;
  shareCode?: string;
  visibility?: 'link' | 'public';
}

export interface FlashcardSetWithCards extends FlashcardSet {
  flashcards: Flashcard[];
}

// Shared set stored in top-level collection for public browsing
export interface SharedFlashcardSet {
  id: string;
  ownerId: string;
  ownerName: string;
  originalSetId: string;
  title: string;
  courseId: string;
  courseName: string;
  schoolName: string;
  cardCount: number;
  shareCode: string;
  sharedAt: any;
  visibility: 'link' | 'public';
  viewCount: number;
  likeCount: number;
  likedBy: string[]; // Array of user IDs who liked this set
}

/**
 * Create a new flashcard set
 */
export const createFlashcardSet = async (
  userId: string,
  title: string,
  courseId: string,
  courseName: string
): Promise<FlashcardSet> => {
  if (!userId) throw new Error('User not authenticated');

  const setsRef = collection(db, 'users', userId, 'flashcard-sets');

  const newSet = {
    title,
    courseId,
    courseName,
    cardCount: 0,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now()
  };

  const docRef = await addDoc(setsRef, newSet);


  return {
    id: docRef.id,
    ...newSet
  };
};

/**
 * Get all flashcard sets for a user (with flashcards included)
 */
export const getFlashcardSets = async (userId: string): Promise<FlashcardSetWithCards[]> => {
  if (!userId) throw new Error('User not authenticated');

  const setsRef = collection(db, 'users', userId, 'flashcard-sets');
  const q = query(setsRef, orderBy('updatedAt', 'desc'));

  const snapshot = await getDocs(q);
  const sets: FlashcardSetWithCards[] = [];

  for (const docSnap of snapshot.docs) {
    const setData = docSnap.data();

    // Get flashcards for this set
    const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', docSnap.id, 'flashcards');
    const flashcardsSnapshot = await getDocs(flashcardsRef);

    const flashcards: Flashcard[] = flashcardsSnapshot.docs.map(cardDoc => ({
      id: cardDoc.id,
      front: cardDoc.data().front || '',
      back: cardDoc.data().back || '',
      starred: cardDoc.data().starred || false,
      createdAt: cardDoc.data().createdAt,
      correctCount: cardDoc.data().correctCount || 0,
      incorrectCount: cardDoc.data().incorrectCount || 0,
      mastered: cardDoc.data().mastered || false,
      lastStudied: cardDoc.data().lastStudied,
      streak: cardDoc.data().streak || 0
    }));

    sets.push({
      id: docSnap.id,
      title: setData.title || '',
      courseId: setData.courseId || '',
      courseName: setData.courseName || '',
      cardCount: setData.cardCount || 0,
      createdAt: setData.createdAt,
      updatedAt: setData.updatedAt,
      flashcards
    });
  }

  return sets;
};

/**
 * Get a single flashcard set with its cards
 */
export const getFlashcardSet = async (userId: string, setId: string): Promise<FlashcardSetWithCards | null> => {
  if (!userId) throw new Error('User not authenticated');

  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);

  if (!setSnap.exists()) {
    return null;
  }

  const setData = setSnap.data();

  // Get flashcards
  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnapshot = await getDocs(flashcardsRef);

  const flashcards: Flashcard[] = flashcardsSnapshot.docs.map(cardDoc => ({
    id: cardDoc.id,
    front: cardDoc.data().front || '',
    back: cardDoc.data().back || '',
    starred: cardDoc.data().starred || false,
    createdAt: cardDoc.data().createdAt,
    correctCount: cardDoc.data().correctCount || 0,
    incorrectCount: cardDoc.data().incorrectCount || 0,
    mastered: cardDoc.data().mastered || false,
    lastStudied: cardDoc.data().lastStudied,
    streak: cardDoc.data().streak || 0
  }));

  return {
    id: setSnap.id,
    title: setData.title || '',
    courseId: setData.courseId || '',
    courseName: setData.courseName || '',
    cardCount: setData.cardCount || 0,
    createdAt: setData.createdAt,
    updatedAt: setData.updatedAt,
    flashcards
  };
};

// Alias for backward compatibility
export const getFlashcardSetWithCards = getFlashcardSet;

/**
 * Update a flashcard set
 */
export const updateFlashcardSet = async (
  userId: string,
  setId: string,
  updates: Partial<FlashcardSet>
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);

  await updateDoc(setRef, {
    ...updates,
    updatedAt: Timestamp.now()
  });

};

/**
 * Delete a flashcard set and all its cards
 */
export const deleteFlashcardSet = async (userId: string, setId: string): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  // First, get the set data to check if it's shared
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);
  const setData = setSnap.exists() ? setSnap.data() : {};

  // If shared, delete from sharedFlashcardSets first (separate operation)
  if (setData.isShared && setData.shareCode) {
    try {
      const sharedRef = doc(db, 'sharedFlashcardSets', setData.shareCode);
      await deleteDoc(sharedRef);
    } catch (err) {
      console.warn('[FlashcardSets] Could not delete shared set:', err);
      // Continue with deleting the user's set even if shared deletion fails
    }
  }

  const batch = writeBatch(db);

  // Delete all flashcards in the set
  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnapshot = await getDocs(flashcardsRef);

  flashcardsSnapshot.docs.forEach(cardDoc => {
    batch.delete(cardDoc.ref);
  });

  // Delete the set itself
  batch.delete(setRef);

  await batch.commit();
};

/**
 * Add flashcards to a set
 */
export const addFlashcardsToSet = async (
  userId: string,
  setId: string,
  flashcards: Array<{ front: string; back: string; starred?: boolean }>
): Promise<Flashcard[]> => {
  if (!userId) throw new Error('User not authenticated');
  if (!flashcards || flashcards.length === 0) return [];

  const batch = writeBatch(db);
  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const createdCards: Flashcard[] = [];

  for (const card of flashcards) {
    const cardRef = doc(flashcardsRef);
    const cardData = {
      front: card.front,
      back: card.back,
      starred: card.starred || false,
      createdAt: Timestamp.now()
    };
    batch.set(cardRef, cardData);
    createdCards.push({ id: cardRef.id, ...cardData });
  }

  // Update set's card count and timestamp
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);
  const setData = setSnap.exists() ? setSnap.data() : {};
  const currentCount = setData.cardCount || 0;
  const newCount = currentCount + flashcards.length;

  batch.update(setRef, {
    cardCount: newCount,
    updatedAt: Timestamp.now()
  });

  await batch.commit();

  // If set is shared, sync flashcards to the shared document
  if (setData.isShared && setData.shareCode) {
    await syncSharedFlashcards(userId, setId, setData.shareCode, newCount);
  }

  return createdCards;
};

/**
 * Update a single flashcard
 */
export const updateFlashcard = async (
  userId: string,
  setId: string,
  cardId: string,
  updates: Partial<Flashcard>
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const cardRef = doc(db, 'users', userId, 'flashcard-sets', setId, 'flashcards', cardId);
  await updateDoc(cardRef, updates);

  // Update set timestamp
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);
  const setData = setSnap.exists() ? setSnap.data() : {};
  await updateDoc(setRef, { updatedAt: Timestamp.now() });

  // If set is shared, sync flashcards to the shared document
  if (setData.isShared && setData.shareCode) {
    await syncSharedFlashcards(userId, setId, setData.shareCode, setData.cardCount || 0);
  }

};

/**
 * Delete a flashcard from a set
 */
export const deleteFlashcard = async (
  userId: string,
  setId: string,
  cardId: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const batch = writeBatch(db);

  // Delete the card
  const cardRef = doc(db, 'users', userId, 'flashcard-sets', setId, 'flashcards', cardId);
  batch.delete(cardRef);

  // Update set's card count
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);
  const setData = setSnap.exists() ? setSnap.data() : {};
  const currentCount = setData.cardCount || 0;
  const newCount = Math.max(0, currentCount - 1);

  batch.update(setRef, {
    cardCount: newCount,
    updatedAt: Timestamp.now()
  });

  await batch.commit();

  // If set is shared, sync flashcards to the shared document
  if (setData.isShared && setData.shareCode) {
    await syncSharedFlashcards(userId, setId, setData.shareCode, newCount);
  }

};

/**
 * Toggle starred status on a flashcard
 */
export const toggleFlashcardStar = async (
  userId: string,
  setId: string,
  cardId: string
): Promise<boolean> => {
  if (!userId) throw new Error('User not authenticated');

  const cardRef = doc(db, 'users', userId, 'flashcard-sets', setId, 'flashcards', cardId);
  const cardSnap = await getDoc(cardRef);

  if (!cardSnap.exists()) {
    throw new Error('Card not found');
  }

  const newStarred = !cardSnap.data().starred;
  await updateDoc(cardRef, { starred: newStarred });

  return newStarred;
};

/**
 * Record study result for a flashcard (updates mastery tracking)
 * @param correct - Whether the user got the card correct
 * @returns Updated card data with new mastery status
 */
export const recordStudyResult = async (
  userId: string,
  setId: string,
  cardId: string,
  correct: boolean
): Promise<Flashcard> => {
  if (!userId) throw new Error('User not authenticated');

  const cardRef = doc(db, 'users', userId, 'flashcard-sets', setId, 'flashcards', cardId);
  const cardSnap = await getDoc(cardRef);

  if (!cardSnap.exists()) {
    throw new Error('Card not found');
  }

  const currentData = cardSnap.data();
  const currentCorrect = currentData.correctCount || 0;
  const currentIncorrect = currentData.incorrectCount || 0;
  const currentStreak = currentData.streak || 0;

  // Calculate new values
  const newCorrectCount = correct ? currentCorrect + 1 : currentCorrect;
  const newIncorrectCount = correct ? currentIncorrect : currentIncorrect + 1;
  const newStreak = correct ? currentStreak + 1 : 0;
  // Mastery based on streak - if you forget (get wrong), you lose mastery
  const newMastered = newStreak >= 2;

  const updates = {
    correctCount: newCorrectCount,
    incorrectCount: newIncorrectCount,
    streak: newStreak,
    mastered: newMastered,
    lastStudied: Timestamp.now()
  };

  await updateDoc(cardRef, updates);


  return {
    id: cardId,
    front: currentData.front,
    back: currentData.back,
    starred: currentData.starred,
    createdAt: currentData.createdAt,
    ...updates
  };
};

/**
 * Batch record study results for multiple cards (more efficient)
 */
export const recordBatchStudyResults = async (
  userId: string,
  setId: string,
  results: Array<{ cardId: string; correct: boolean }>
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');
  if (!results || results.length === 0) return;

  const batch = writeBatch(db);

  for (const result of results) {
    const cardRef = doc(db, 'users', userId, 'flashcard-sets', setId, 'flashcards', result.cardId);
    const cardSnap = await getDoc(cardRef);

    if (cardSnap.exists()) {
      const currentData = cardSnap.data();
      const currentCorrect = currentData.correctCount || 0;
      const currentIncorrect = currentData.incorrectCount || 0;
      const currentStreak = currentData.streak || 0;

      const newCorrectCount = result.correct ? currentCorrect + 1 : currentCorrect;
      const newIncorrectCount = result.correct ? currentIncorrect : currentIncorrect + 1;
      const newStreak = result.correct ? currentStreak + 1 : 0;
      // Mastery based on streak - if you forget (get wrong), you lose mastery
      const newMastered = newStreak >= 2;

      batch.update(cardRef, {
        correctCount: newCorrectCount,
        incorrectCount: newIncorrectCount,
        streak: newStreak,
        mastered: newMastered,
        lastStudied: Timestamp.now()
      });
    }
  }

  // Update set timestamp
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  batch.update(setRef, { updatedAt: Timestamp.now() });

  await batch.commit();
};

/**
 * Reset mastery for all cards in a set (start fresh)
 */
export const resetSetMastery = async (
  userId: string,
  setId: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnapshot = await getDocs(flashcardsRef);

  const batch = writeBatch(db);

  flashcardsSnapshot.docs.forEach(cardDoc => {
    batch.update(cardDoc.ref, {
      correctCount: 0,
      incorrectCount: 0,
      streak: 0,
      mastered: false,
      lastStudied: null
    });
  });

  await batch.commit();
};

/**
 * Get study statistics for a set
 */
export const getSetStudyStats = (flashcards: Flashcard[]): {
  totalCards: number;
  masteredCards: number;
  masteryPercentage: number;
  totalCorrect: number;
  totalIncorrect: number;
  averageStreak: number;
} => {
  const totalCards = flashcards.length;
  const masteredCards = flashcards.filter(c => c.mastered).length;
  const totalCorrect = flashcards.reduce((sum, c) => sum + (c.correctCount || 0), 0);
  const totalIncorrect = flashcards.reduce((sum, c) => sum + (c.incorrectCount || 0), 0);
  const averageStreak = totalCards > 0
    ? flashcards.reduce((sum, c) => sum + (c.streak || 0), 0) / totalCards
    : 0;

  return {
    totalCards,
    masteredCards,
    masteryPercentage: totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0,
    totalCorrect,
    totalIncorrect,
    averageStreak: Math.round(averageStreak * 10) / 10
  };
};

/**
 * Sync flashcards from a user's set to the shared document
 * Call this whenever cards are added, updated, or deleted on a shared set
 */
const syncSharedFlashcards = async (
  userId: string,
  setId: string,
  shareCode: string,
  cardCount: number
): Promise<void> => {
  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnap = await getDocs(flashcardsRef);
  const flashcards = flashcardsSnap.docs.map(d => ({
    id: d.id,
    front: d.data().front || '',
    back: d.data().back || '',
    starred: d.data().starred || false,
    createdAt: d.data().createdAt
  }));
  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  await updateDoc(sharedRef, { cardCount, flashcards });
};

// ============================================
// SHARING FUNCTIONS
// ============================================

/**
 * Generate a random 8-character share code
 */
const generateShareCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

/**
 * Extract school name from Canvas URL
 * e.g., "https://canvas.university.edu" -> "University"
 */
export const extractSchoolName = (canvasUrl: string): string => {
  if (!canvasUrl) return 'Unknown School';
  try {
    const url = new URL(canvasUrl);
    const hostname = url.hostname;
    // Remove common prefixes and suffixes
    const parts = hostname.replace(/^(canvas\.|www\.)/, '').replace(/\.(edu|com|org)$/, '').split('.');
    // Capitalize the main part
    const name = parts[0] || 'Unknown';
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return 'Unknown School';
  }
};

/**
 * Share a flashcard set - creates entry in sharedFlashcardSets collection
 * @returns The share code for the URL
 */
export const shareFlashcardSet = async (
  userId: string,
  setId: string,
  ownerName: string,
  schoolName: string,
  visibility: 'link' | 'public' = 'link'
): Promise<string> => {
  if (!userId) throw new Error('User not authenticated');

  // Get the original set
  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);

  if (!setSnap.exists()) {
    throw new Error('Set not found');
  }

  const setData = setSnap.data();

  // Check if already shared
  if (setData.isShared && setData.shareCode) {
    // Update visibility if changed
    if (setData.visibility !== visibility) {
      await updateDoc(setRef, { visibility });
      const sharedRef = doc(db, 'sharedFlashcardSets', setData.shareCode);
      await updateDoc(sharedRef, { visibility });
    }
    return setData.shareCode;
  }

  // Generate unique share code
  const shareCode = generateShareCode();

  // Get the flashcards from the original set
  const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnapshot = await getDocs(flashcardsRef);
  const flashcards = flashcardsSnapshot.docs.map(doc => ({
    id: doc.id,
    front: doc.data().front || '',
    back: doc.data().back || '',
    starred: doc.data().starred || false,
    masteryLevel: doc.data().masteryLevel || 0,
    nextReviewDate: doc.data().nextReviewDate,
    reviewCount: doc.data().reviewCount || 0,
    createdAt: doc.data().createdAt,
    updatedAt: doc.data().updatedAt
  }));

  // Create shared set document
  const sharedSetData: Omit<SharedFlashcardSet, 'id'> & { flashcards?: any[] } = {
    ownerId: userId,
    ownerName: ownerName || 'Anonymous',
    originalSetId: setId,
    title: setData.title,
    courseId: setData.courseId,
    courseName: setData.courseName,
    schoolName: schoolName,
    cardCount: flashcards.length,
    shareCode: shareCode,
    sharedAt: Timestamp.now(),
    visibility: visibility,
    viewCount: 0,
    likeCount: 0,
    likedBy: [],
    flashcards: flashcards // Store flashcards directly in the document
  };

  // Save to sharedFlashcardSets collection (using shareCode as document ID)
  await setDoc(doc(db, 'sharedFlashcardSets', shareCode), sharedSetData);

  // Update original set with sharing info
  await updateDoc(setRef, {
    isShared: true,
    shareCode: shareCode,
    visibility: visibility
  });

  return shareCode;
};

/**
 * Unshare a flashcard set - removes from sharedFlashcardSets
 */
export const unshareFlashcardSet = async (
  userId: string,
  setId: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const setRef = doc(db, 'users', userId, 'flashcard-sets', setId);
  const setSnap = await getDoc(setRef);

  if (!setSnap.exists()) {
    throw new Error('Set not found');
  }

  const setData = setSnap.data();

  if (!setData.isShared || !setData.shareCode) {
    return; // Not shared
  }

  // Delete from sharedFlashcardSets
  await deleteDoc(doc(db, 'sharedFlashcardSets', setData.shareCode));

  // Update original set
  await updateDoc(setRef, {
    isShared: false,
    shareCode: null,
    visibility: null
  });

};

/**
 * Get a shared set by its share code
 */
export const getSharedSetByCode = async (
  shareCode: string
): Promise<SharedFlashcardSet | null> => {
  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  const sharedSnap = await getDoc(sharedRef);

  if (!sharedSnap.exists()) {
    return null;
  }

  // Increment view count
  await updateDoc(sharedRef, {
    viewCount: (sharedSnap.data().viewCount || 0) + 1
  });

  return {
    id: sharedSnap.id,
    ...sharedSnap.data()
  } as SharedFlashcardSet;
};

/**
 * Get flashcards from a shared set (reads from original owner's data)
 */
export const getSharedSetFlashcards = async (
  ownerId: string,
  setId: string
): Promise<Flashcard[]> => {
  const flashcardsRef = collection(db, 'users', ownerId, 'flashcard-sets', setId, 'flashcards');
  const flashcardsSnapshot = await getDocs(flashcardsRef);

  return flashcardsSnapshot.docs.map(cardDoc => ({
    id: cardDoc.id,
    front: cardDoc.data().front || '',
    back: cardDoc.data().back || '',
    starred: cardDoc.data().starred || false,
    createdAt: cardDoc.data().createdAt
  }));
};

/**
 * Get all public flashcard sets (for library browsing)
 * Orders by likeCount (descending) so popular sets appear first
 */
export const getPublicFlashcardSets = async (filters?: {
  searchTerm?: string;
  schoolName?: string;
  limitCount?: number;
}): Promise<SharedFlashcardSet[]> => {
  const sharedRef = collection(db, 'sharedFlashcardSets');

  // Query only public sets, ordered by likes (highest first)
  const q = query(
    sharedRef,
    where('visibility', '==', 'public'),
    orderBy('likeCount', 'desc'),
    orderBy('sharedAt', 'desc'),
    limit(filters?.limitCount || 50)
  );

  const snapshot = await getDocs(q);

  let sets = snapshot.docs.map(docSnap => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      // Provide defaults for older sets that don't have like fields
      likeCount: data.likeCount ?? 0,
      likedBy: data.likedBy ?? []
    } as SharedFlashcardSet;
  });

  // Client-side filtering for search and school (Firestore doesn't support complex text search)
  if (filters?.searchTerm) {
    const search = filters.searchTerm.toLowerCase();
    sets = sets.filter(set =>
      set.title.toLowerCase().includes(search) ||
      set.courseName.toLowerCase().includes(search) ||
      set.schoolName.toLowerCase().includes(search)
    );
  }

  if (filters?.schoolName) {
    sets = sets.filter(set =>
      set.schoolName.toLowerCase() === filters.schoolName!.toLowerCase()
    );
  }

  return sets;
};

/**
 * Copy/Fork a shared set to user's own sets
 * Creates a new set with all flashcards from the shared set
 * @returns The newly created set
 */
export const copySharedSetToMySets = async (
  userId: string,
  shareCode: string
): Promise<FlashcardSet> => {
  if (!userId) throw new Error('User not authenticated');

  // Get the shared set metadata
  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  const sharedSnap = await getDoc(sharedRef);

  if (!sharedSnap.exists()) {
    throw new Error('Shared set not found');
  }

  const sharedData = sharedSnap.data() as SharedFlashcardSet & { flashcards?: any[] };

  // Get the flashcards from the shared set document
  const flashcards = sharedData.flashcards || [];

  // Create a new set for the user
  const setsRef = collection(db, 'users', userId, 'flashcard-sets');
  const newSet = {
    title: sharedData.title,
    courseId: sharedData.courseId,
    courseName: sharedData.courseName,
    cardCount: flashcards.length,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    copiedFrom: shareCode, // Track where it was copied from
    originalOwner: sharedData.ownerName
  };

  const docRef = await addDoc(setsRef, newSet);

  // Copy all flashcards to the new set
  if (flashcards.length > 0) {
    const batch = writeBatch(db);
    const flashcardsRef = collection(db, 'users', userId, 'flashcard-sets', docRef.id, 'flashcards');

    for (const card of flashcards) {
      const cardRef = doc(flashcardsRef);
      batch.set(cardRef, {
        front: card.front,
        back: card.back,
        starred: false,
        createdAt: Timestamp.now(),
        correctCount: 0,
        incorrectCount: 0,
        mastered: false,
        streak: 0
      });
    }

    await batch.commit();
  }


  return {
    id: docRef.id,
    ...newSet
  } as FlashcardSet;
};

/**
 * Like a flashcard set
 * @returns true if the like was added, false if user already liked it
 */
export const likeFlashcardSet = async (
  shareCode: string,
  userId: string
): Promise<boolean> => {
  if (!userId) throw new Error('User not authenticated');

  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  const sharedSnap = await getDoc(sharedRef);

  if (!sharedSnap.exists()) {
    throw new Error('Shared set not found');
  }

  const data = sharedSnap.data();
  const likedBy = data.likedBy || [];

  // Check if user already liked this set
  if (likedBy.includes(userId)) {
    return false;
  }

  // Add like
  await updateDoc(sharedRef, {
    likedBy: arrayUnion(userId),
    likeCount: increment(1)
  });

  return true;
};

/**
 * Unlike a flashcard set
 * @returns true if the like was removed, false if user hadn't liked it
 */
export const unlikeFlashcardSet = async (
  shareCode: string,
  userId: string
): Promise<boolean> => {
  if (!userId) throw new Error('User not authenticated');

  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  const sharedSnap = await getDoc(sharedRef);

  if (!sharedSnap.exists()) {
    throw new Error('Shared set not found');
  }

  const data = sharedSnap.data();
  const likedBy = data.likedBy || [];

  // Check if user has liked this set
  if (!likedBy.includes(userId)) {
    return false;
  }

  // Remove like
  await updateDoc(sharedRef, {
    likedBy: arrayRemove(userId),
    likeCount: increment(-1)
  });

  return true;
};

/**
 * Toggle like on a flashcard set
 * @returns true if now liked, false if now unliked
 */
export const toggleLikeFlashcardSet = async (
  shareCode: string,
  userId: string
): Promise<boolean> => {
  if (!userId) throw new Error('User not authenticated');

  const sharedRef = doc(db, 'sharedFlashcardSets', shareCode);
  const sharedSnap = await getDoc(sharedRef);

  if (!sharedSnap.exists()) {
    throw new Error('Shared set not found');
  }

  const data = sharedSnap.data();
  const likedBy = data.likedBy || [];
  const isLiked = likedBy.includes(userId);

  if (isLiked) {
    await updateDoc(sharedRef, {
      likedBy: arrayRemove(userId),
      likeCount: increment(-1)
    });
    return false;
  } else {
    await updateDoc(sharedRef, {
      likedBy: arrayUnion(userId),
      likeCount: increment(1)
    });
    return true;
  }
};
