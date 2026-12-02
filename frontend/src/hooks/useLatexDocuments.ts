import { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import { LatexDocument } from '../types/latex';

/**
 * Custom hook to subscribe to LaTeX documents in real-time
 * @param userId - The user ID to fetch documents for
 * @param courseId - Optional course ID to filter documents by
 * @returns Object containing documents array, loading state, and error state
 */
export function useLatexDocuments(userId: string, courseId?: string) {
  const [documents, setDocuments] = useState<LatexDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!userId) {
      setDocuments([]);
      setLoading(false);
      return;
    }

    const docsRef = collection(db, 'users', userId, 'latex-documents');

    // Build query based on whether courseId is provided
    let q;
    if (courseId) {
      q = query(
        docsRef,
        where('courseId', '==', courseId),
        orderBy('updatedAt', 'desc')
      );
    } else {
      q = query(docsRef, orderBy('updatedAt', 'desc'));
    }

    // Subscribe to real-time updates
    const unsubscribe = onSnapshot(
      q,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const docs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as LatexDocument[];

        setDocuments(docs);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Error fetching LaTeX documents:', err);
        setError(err as Error);
        setLoading(false);
      }
    );

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [userId, courseId]);

  return { documents, loading, error };
}
