export interface PatchNote {
  text: string;
  category: 'feature' | 'improvement' | 'bugFix';
}

export interface VersionPatchNotes {
  version: string;
  releaseDate: string;
  features: string[];
  improvements: string[];
  bugFixes: string[];
}

export const CURRENT_VERSION = '2025-01';

export const PATCH_NOTES_HISTORY: VersionPatchNotes[] = [
  {
    version: '2025-01',
    releaseDate: '2025-01-01',
    features: [
      'Dark Mode - Complete dark theme support across the entire platform',
      'Stripe Integration - Subscription plans (Free, Starter, Plus) with secure payment processing',
      'Token System - AI tool usage now powered by monthly token allocations',
      'Lecture Notetaker - Upload audio files (m4a, mp3, wav) and get AI-generated notes via Whisper transcription',
      'Referral Program - Invite friends and earn rewards',
      'Mobile Apps - Native iOS and Android apps with full feature parity',
      'LaTeX Editor - Write and preview LaTeX documents with AI assistance',
      'Google Calendar Sync - Automatic event syncing with your Google Calendar',
    ],
    improvements: [
      'Enhanced Security - Improved authentication middleware and security protocols',
      'Performance Optimizations - Implemented caching system reducing database calls by 70%',
      'Learning Assistant - Better context awareness with Canvas integration',
      'Analytics Dashboard - Track your usage and study patterns',
      'Mobile UI - Redesigned interface for better mobile experience',
      'Weekly Planner - Improved AI-powered task scheduling',
      'Study Center - Redesigned all AI study tools with better UX',
    ],
    bugFixes: [
      'Fixed CORS issues affecting lecture notes and file uploads',
      'Resolved Firebase initialization errors in OCR controller',
      'Fixed assignment loading and display bugs',
      'Corrected timezone handling in calendar integration',
      'Fixed study guide and citation generator saving issues',
    ],
  },
];

export const getLatestPatchNotes = (): VersionPatchNotes => {
  return PATCH_NOTES_HISTORY[0];
};
