import { Timestamp } from 'firebase/firestore';

/**
 * LaTeX Document Types
 * Defines the structure for LaTeX documents stored in Firestore
 */

export interface LatexDocument {
  id: string;
  title: string;
  courseId?: string;
  courseName?: string;
  content: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastEditedAt: Timestamp;
  googleDriveDocId?: string;
  googleDriveUrl?: string;
}

export interface CreateLatexDocumentData {
  title: string;
  courseId?: string;
  courseName?: string;
  content?: string;
}

export interface UpdateLatexDocumentData {
  title?: string;
  courseId?: string;
  courseName?: string;
  content?: string;
  lastEditedAt?: Timestamp;
}

export interface LatexExportResult {
  success: boolean;
  documentId?: string;
  documentUrl?: string;
  title?: string;
  error?: string;
  message?: string;
}
