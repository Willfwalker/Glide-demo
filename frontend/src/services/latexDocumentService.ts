import { db } from '../config/firebase';
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import {
  LatexDocument,
  CreateLatexDocumentData,
  UpdateLatexDocumentData,
} from '../types/latex';

/**
 * LaTeX Document Service
 * Handles CRUD operations for LaTeX documents in Firestore
 *
 * Data Structure:
 * /users/{userId}/latex-documents/{documentId}
 *   - title: string
 *   - courseId?: string
 *   - courseName?: string
 *   - content: string (pure LaTeX)
 *   - createdAt: Timestamp
 *   - updatedAt: Timestamp
 *   - lastEditedAt: Timestamp
 *   - googleDriveDocId?: string
 *   - googleDriveUrl?: string
 */

/**
 * Create a new LaTeX document
 */
export const createLatexDocument = async (
  userId: string,
  data: CreateLatexDocumentData
): Promise<LatexDocument> => {
  if (!userId) throw new Error('User not authenticated');

  const docsRef = collection(db, 'users', userId, 'latex-documents');

  const now = Timestamp.now();
  const newDoc = {
    title: data.title,
    courseId: data.courseId || '',
    courseName: data.courseName || '',
    content: data.content || '',
    createdAt: now,
    updatedAt: now,
    lastEditedAt: now,
  };

  const docRef = await addDoc(docsRef, newDoc);


  return {
    id: docRef.id,
    ...newDoc,
  };
};

/**
 * Get a single LaTeX document
 */
export const getLatexDocument = async (
  userId: string,
  documentId: string
): Promise<LatexDocument | null> => {
  if (!userId) throw new Error('User not authenticated');

  const docRef = doc(db, 'users', userId, 'latex-documents', documentId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    return null;
  }

  return {
    id: docSnap.id,
    ...docSnap.data(),
  } as LatexDocument;
};

/**
 * List all LaTeX documents for a user (optionally filtered by course)
 */
export const listLatexDocuments = async (
  userId: string,
  courseId?: string
): Promise<LatexDocument[]> => {
  if (!userId) throw new Error('User not authenticated');

  const docsRef = collection(db, 'users', userId, 'latex-documents');

  let q;
  if (courseId) {
    q = query(docsRef, where('courseId', '==', courseId), orderBy('updatedAt', 'desc'));
  } else {
    q = query(docsRef, orderBy('updatedAt', 'desc'));
  }

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as LatexDocument[];
};

/**
 * Update a LaTeX document
 */
export const updateLatexDocument = async (
  userId: string,
  documentId: string,
  updates: UpdateLatexDocumentData
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const docRef = doc(db, 'users', userId, 'latex-documents', documentId);

  const updateData = {
    ...updates,
    updatedAt: Timestamp.now(),
  };

  await updateDoc(docRef, updateData);

};

/**
 * Delete a LaTeX document
 */
export const deleteLatexDocument = async (
  userId: string,
  documentId: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const docRef = doc(db, 'users', userId, 'latex-documents', documentId);
  await deleteDoc(docRef);

};

/**
 * Duplicate a LaTeX document
 */
export const duplicateLatexDocument = async (
  userId: string,
  documentId: string
): Promise<LatexDocument> => {
  if (!userId) throw new Error('User not authenticated');

  // Get the original document
  const originalDoc = await getLatexDocument(userId, documentId);
  if (!originalDoc) {
    throw new Error('Document not found');
  }

  // Create a new document with the same content
  const newDoc = await createLatexDocument(userId, {
    title: `${originalDoc.title} (Copy)`,
    courseId: originalDoc.courseId,
    courseName: originalDoc.courseName,
    content: originalDoc.content,
  });


  return newDoc;
};

/**
 * Auto-save a LaTeX document (used for debounced saving)
 */
export const autoSaveLatexDocument = async (
  userId: string,
  documentId: string,
  content: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const docRef = doc(db, 'users', userId, 'latex-documents', documentId);

  await updateDoc(docRef, {
    content,
    lastEditedAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });

  // Silent save - no console log to avoid spam
};

/**
 * Update Google Drive metadata after export
 */
export const updateGoogleDriveMetadata = async (
  userId: string,
  documentId: string,
  googleDriveDocId: string,
  googleDriveUrl: string
): Promise<void> => {
  if (!userId) throw new Error('User not authenticated');

  const docRef = doc(db, 'users', userId, 'latex-documents', documentId);

  await updateDoc(docRef, {
    googleDriveDocId,
    googleDriveUrl,
    updatedAt: Timestamp.now(),
  });

};
